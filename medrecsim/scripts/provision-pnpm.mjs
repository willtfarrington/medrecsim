// SPDX-License-Identifier: MIT
// Provisions the pnpm that package.json#packageManager pins, without Corepack (EP-11b; reworked
// for pnpm 12 at EP-11c; docs/DEPENDENCY-POLICY.md §5.4 and §8; ADR-4 addenda). pnpm 12 is a
// native binary: the `pnpm` npm package is a wrapper whose four commands are placeholders, and
// the binary comes from one per-platform package, `@pnpm/exe.<os>-<arch>`. Node 25 and later ship
// no Corepack, and pnpm's own version switch runs whatever pnpm is installed when its check
// fails, so this script is the one path by which pnpm reaches CI or a contributor's machine:
//   1. read `pnpm@<version>+sha512.<hex>` from package.json#packageManager, the version and the
//      wrapper's hash; read the SHA-512 of the wrapper and of this host's binary package from
//      the first document of pnpm-lock.yaml (`packageManagerDependencies`, which pnpm 12 writes),
//      and refuse unless the lockfile pins the same version and the same wrapper hash;
//   2. download both tarballs from the public npm registry (policy §5.3);
//   3. refuse, installing nothing, unless each SHA-512 equals its pinned hash;
//   4. install the verified wrapper with the npm that ships with this Node, lifecycle scripts
//      ignored and offline against an empty cache, so npm can install that one file and cannot
//      fetch the wrapper's optional platform packages (it would otherwise, unchecked here);
//   5. place the verified binary over the wrapper's four commands (pnpm, pn, pnpx, pnx), as the
//      wrapper's own install script would, and on Windows have npm regenerate its shims;
//   6. check that the `pnpm` found on PATH reports the pinned version.
// Usage (from medrecsim/): node scripts/provision-pnpm.mjs [--beside-node | --prefix <dir>]
//   (no flag)       npm's global folder; on Windows, by default, %APPDATA%\npm.
//   --beside-node   the folder of the running node binary, which actions/setup-node puts first
//                   on PATH (CI uses this).
//   --prefix <dir>  under <dir>, without the PATH check (trials in a scratch folder).
import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

const REGISTRY = 'https://registry.npmjs.org';
const BINS = ['pnpm', 'pn', 'pnpx', 'pnx'];
const WINDOWS = process.platform === 'win32';

function fail(message) {
  console.error(`provision-pnpm: ${message}`);
  process.exit(1);
}

const USAGE = 'usage: provision-pnpm.mjs [--beside-node | --prefix <dir>]';
const args = process.argv.slice(2);
let prefix; // undefined: npm's own global prefix
let checkPath = true;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--prefix' && args[i + 1] && prefix === undefined) {
    prefix = resolve(args[++i]);
    checkPath = false;
  } else if (args[i] === '--beside-node' && prefix === undefined) {
    // npm puts global bins in <prefix> on Windows and in <prefix>/bin elsewhere.
    const nodeDir = dirname(process.execPath);
    prefix = WINDOWS ? nodeDir : dirname(nodeDir);
  } else {
    fail(`unexpected argument "${args[i]}" (${USAGE})`);
  }
}

// 1. The pins: the version and the wrapper's hash from packageManager, every hash from the
// lockfile's packageManagerDependencies document.
const root = join(import.meta.dirname, '..');
const { packageManager } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const pin = /^pnpm@(\d+\.\d+\.\d+)\+sha512\.([0-9a-f]{128})$/.exec(packageManager ?? '');
if (!pin) {
  fail(
    `package.json#packageManager must read pnpm@<x.y.z>+sha512.<128 hex digits>, not "${packageManager}"`,
  );
}
const [, version, wrapperHash] = pin;

// The host's package, named as pnpm's wrapper names it (native-binary.mjs): <platform>-<arch>,
// with -musl on a Linux without glibc.
const glibc =
  process.platform === 'linux' && process.report?.getReport().header.glibcVersionRuntime;
const target = `${process.platform}-${process.arch}${process.platform === 'linux' && !glibc ? '-musl' : ''}`;
const binaryPackage = `@pnpm/exe.${target}`;

const lockfile = readFileSync(join(root, 'pnpm-lock.yaml'), 'utf8').replace(/\r\n/g, '\n');
const pinDocument = /^---\n([\s\S]*?)\n---\n/.exec(lockfile)?.[1] ?? '';
const regexEscape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const lockfilePinsVersion = new RegExp(
  `\\n {4}packageManagerDependencies:\\n {6}pnpm:\\n {8}specifier: ${regexEscape(version)}\\n {8}version: ${regexEscape(version)}\\n`,
).test(pinDocument);
if (!lockfilePinsVersion) {
  fail(
    `pnpm-lock.yaml does not pin pnpm ${version} under packageManagerDependencies. Run any pnpm ` +
      `command with pnpm ${version} in this folder to record it, then review the lockfile diff.`,
  );
}
function lockedHash(name) {
  const key = name.startsWith('@') ? `'${name}@${version}'` : `${name}@${version}`;
  const integrity = new RegExp(
    `\\n {2}${regexEscape(key)}:\\n {4}resolution: \\{integrity: sha512-([A-Za-z0-9+/]{86}==)\\}`,
  ).exec(pinDocument)?.[1];
  return integrity && Buffer.from(integrity, 'base64').toString('hex');
}
if (lockedHash('pnpm') !== wrapperHash) {
  fail(
    `pnpm-lock.yaml and package.json#packageManager pin different pnpm ${version} wrappers; ` +
      'nothing was installed.',
  );
}
const binaryHash = lockedHash(binaryPackage);
if (!binaryHash) {
  fail(`pnpm-lock.yaml pins no ${binaryPackage}@${version} for this host; nothing was installed.`);
}

// 2–3. Download and verify both tarballs before anything is written.
async function download(url, pinnedHash) {
  const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) fail(`GET ${url} returned HTTP ${response.status}; nothing was installed.`);
  const tarball = Buffer.from(await response.arrayBuffer());
  const downloadedHash = createHash('sha512').update(tarball).digest('hex');
  if (downloadedHash !== pinnedHash) {
    fail(
      `SHA-512 mismatch for ${url}\n  pinned:     ${pinnedHash}\n  downloaded: ${downloadedHash}\nNothing was installed.`,
    );
  }
  return tarball;
}
const binaryName = binaryPackage.split('/')[1];
const wrapper = await download(`${REGISTRY}/pnpm/-/pnpm-${version}.tgz`, wrapperHash);
const binaryTarball = await download(
  `${REGISTRY}/${binaryPackage}/-/${binaryName}-${version}.tgz`,
  binaryHash,
);
console.log(
  `provision-pnpm: pnpm ${version} and ${binaryPackage} downloaded; each SHA-512 matches its pin ` +
    '(packageManager, pnpm-lock.yaml).',
);

// One regular file out of a verified npm tarball (ustar, with pax path records).
function tarEntry(tgz, wanted) {
  const tar = gunzipSync(tgz);
  let paxPath;
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;
    const field = (start, end) => header.subarray(start, end).toString('utf8').split('\0')[0];
    const size = parseInt(field(124, 136).trim() || '0', 8);
    const type = header[156] === 0 ? '0' : String.fromCharCode(header[156]);
    const name = field(345, 500) ? `${field(345, 500)}/${field(0, 100)}` : field(0, 100);
    const body = tar.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') {
      paxPath = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(body.toString('utf8'))?.[1];
      continue;
    }
    const entryName = paxPath ?? name;
    paxPath = undefined;
    if (type === '0' && entryName === wanted) return Buffer.from(body);
  }
  return null;
}
const binary = tarEntry(binaryTarball, WINDOWS ? 'package/pnpm.exe' : 'package/pnpm');
if (!binary?.length) {
  fail(`${binaryPackage}@${version} holds no pnpm binary; nothing was installed.`);
}

// 4. Install the wrapper with the npm bundled beside this Node: no shell, so no PATH lookup for
// npm itself; offline against an empty cache, so the verified file is all npm can install.
const npmCli = [
  join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'), // Windows layout
  join(dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'), // POSIX
].find((candidate) => existsSync(candidate));
if (!npmCli) fail(`no npm found beside ${process.execPath}; nothing was installed.`);
const npm = (npmArgs, options = {}) =>
  execFileSync(process.execPath, [npmCli, ...npmArgs], { encoding: 'utf8', ...options });

if (prefix === undefined) {
  prefix = npm(['prefix', '--global']).trim();
  // npm masks anything shaped like a UUID in its output, a legacy token's form.
  if (prefix.includes('***')) {
    fail(`npm reports its global folder as "${prefix}"; run with --prefix <dir> instead.`);
  }
}
const workDir = mkdtempSync(join(tmpdir(), 'provision-pnpm-'));
const npmOffline = [
  '--offline',
  '--cache',
  join(workDir, 'cache'),
  '--no-audit',
  '--no-fund',
  '--no-update-notifier',
  '--prefix',
  prefix,
];
let installed = false;
try {
  const file = join(workDir, `pnpm-${version}.tgz`);
  writeFileSync(file, wrapper);
  npm(['install', '--global', '--ignore-scripts', ...npmOffline, file], { stdio: 'inherit' });
  installed = true;
} catch {
  // npm has printed its own error above.
}
if (!installed) {
  rmSync(workDir, { recursive: true, force: true });
  fail(
    'npm could not install the verified wrapper (its error is above). If it reports EEXIST for ' +
      "pnpm, pn, pnpx or pnx files in npm's global folder that npm did not create (Corepack's, " +
      'for one), remove those files and run this script again.',
  );
}

// 5. The binary over the four commands; the extensionless names too on Windows, where npm's
// shims point until they are regenerated against the `.exe` names.
const wrapperDir = join(prefix, ...(WINDOWS ? [] : ['lib']), 'node_modules', 'pnpm');
let placeError;
try {
  const placed = JSON.parse(readFileSync(join(wrapperDir, 'package.json'), 'utf8'));
  if (placed.version !== version) throw new Error(`found pnpm ${placed.version} there`);
  if (existsSync(join(wrapperDir, 'node_modules'))) {
    throw new Error('npm installed packages beside the verified wrapper, which it must not fetch');
  }
  const first = join(wrapperDir, WINDOWS ? 'pnpm.exe' : 'pnpm');
  writeFileSync(`${first}.provision-tmp`, binary, { mode: 0o755 });
  renameSync(`${first}.provision-tmp`, first);
  for (const name of BINS) {
    for (const file of WINDOWS ? [`${name}.exe`, name] : [name]) {
      const dest = join(wrapperDir, file);
      if (dest === first) continue;
      rmSync(`${dest}.provision-tmp`, { force: true });
      try {
        linkSync(first, `${dest}.provision-tmp`);
      } catch {
        copyFileSync(first, `${dest}.provision-tmp`);
      }
      renameSync(`${dest}.provision-tmp`, dest);
    }
  }
  if (WINDOWS) {
    placed.bin = Object.fromEntries(BINS.map((name) => [name, `${name}.exe`]));
    writeFileSync(join(wrapperDir, 'package.json'), `${JSON.stringify(placed, null, 2)}\n`);
    npm(['rebuild', '--global', '--ignore-scripts', ...npmOffline, 'pnpm'], { stdio: 'inherit' });
  }
} catch (error) {
  placeError = error;
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
if (placeError) {
  fail(
    `the wrapper is installed in ${wrapperDir} but its binary could not be placed ` +
      `(${placeError.message}); pnpm will not run until this script succeeds.`,
  );
}

// 6. The pnpm a user or a CI step will run.
if (!checkPath) {
  console.log(`provision-pnpm: pnpm ${version} installed under ${prefix} (PATH not checked).`);
} else {
  let onPath = '';
  try {
    // A constant command through the shell: `pnpm` resolves the way a user's or a CI step's
    // would (pnpm.cmd on Windows needs a shell). It runs outside the workspace, so the
    // project's own pnpm settings play no part in the answer.
    onPath = execSync('pnpm --version', { cwd: tmpdir(), encoding: 'utf8' }).trim();
  } catch {
    fail('the installed pnpm does not run from PATH; is its folder on PATH?');
  }
  if (onPath !== version) {
    fail(`the pnpm first on PATH reports ${onPath}, not ${version}; another pnpm comes first.`);
  }
  console.log(`provision-pnpm: pnpm ${version} installed and first on PATH.`);
}
