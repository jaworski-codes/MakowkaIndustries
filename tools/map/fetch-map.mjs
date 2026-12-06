// Downloads an offline vector map (Protomaps basemap, OpenStreetMap data, ODbL)
// plus fonts and sprites into apps/encoder/resources/map.
// Usage: node tools/map/fetch-map.mjs <warsaw|poland>   (env FALA_MAP_BUILD=YYYYMMDD to pin a build)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, renameSync, writeFileSync, cpSync, readdirSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Same Warsaw bbox as tools/map/extract.sh (decoder), so every point picked on the console has tiles on the phone.
const REGIONS = {
  warsaw: { bbox: '20.85,52.10,21.15,52.35', maxzoom: 15 },
  poland: { bbox: '14.07,49.00,24.15,54.84', maxzoom: 12 },
};
const PMTILES_VERSION = '1.31.2';
const ASSETS_REF = '028c18f713baecad011301ff7a69acc39bcc2ae7';
const FONTS = ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'];

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const outDir = join(root, 'apps/encoder/resources/map');
const cacheDir = join(here, '.cache');

const regionName = process.argv[2] ?? 'warsaw';
const region = REGIONS[regionName];
if (!region) {
  console.error(`Unknown region "${regionName}". Use: ${Object.keys(REGIONS).join(', ')}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
mkdirSync(cacheDir, { recursive: true });

async function download(url, dest) {
  console.log(`↓ ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

// GNU tar (e.g. from Git Bash on PATH) cannot read zip files and treats "C:" as a remote host,
// so use the bsdtar that ships with Windows and macOS.
// The assets zip has font folders whose names Windows cannot create, so we never extract all of it.
function unzip(archive, dest, only) {
  mkdirSync(dest, { recursive: true });
  if (process.platform === 'linux' && archive.endsWith('.zip')) {
    const patterns = only ? only.map((p) => `*${p}*`) : [];
    execFileSync('unzip', ['-q', '-o', archive, ...patterns, '-d', dest], { stdio: 'inherit' });
    return;
  }
  const tar =
    process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : '/usr/bin/tar';
  if (!only) {
    execFileSync(tar, ['-xf', archive, '-C', dest], { stdio: 'inherit' });
    return;
  }
  const entries = execFileSync(tar, ['-tf', archive], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split(/\r?\n/)
    .filter((e) => e && !e.endsWith('/') && only.some((p) => e.includes(p)));
  const list = join(cacheDir, 'extract-list.txt');
  writeFileSync(list, entries.join('\n'));
  execFileSync(tar, ['-xf', archive, '-C', dest, '-T', list], { stdio: 'inherit' });
  rmSync(list, { force: true });
}

async function pmtilesBinary() {
  const os = { win32: 'Windows', darwin: 'Darwin', linux: 'Linux' }[process.platform];
  const arch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
  const exe = join(cacheDir, process.platform === 'win32' ? 'pmtiles.exe' : 'pmtiles');
  if (existsSync(exe)) return exe;
  const sep = os === 'Darwin' ? '-' : '_';
  const ext = os === 'Linux' ? 'tar.gz' : 'zip';
  const name = `go-pmtiles${sep}${PMTILES_VERSION}_${os}_${arch}.${ext}`;
  const archive = join(cacheDir, name);
  await download(`https://github.com/protomaps/go-pmtiles/releases/download/v${PMTILES_VERSION}/${name}`, archive);
  unzip(archive, cacheDir);
  if (process.platform !== 'win32') chmodSync(exe, 0o755);
  return exe;
}

async function latestBuild() {
  if (process.env.FALA_MAP_BUILD) return process.env.FALA_MAP_BUILD;
  const day = new Date();
  for (let i = 0; i < 10; i++) {
    const stamp = day.toISOString().slice(0, 10).replaceAll('-', '');
    const res = await fetch(`https://build.protomaps.com/${stamp}.pmtiles`, { method: 'HEAD' });
    if (res.ok) return stamp;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  throw new Error('No Protomaps build found in the last 10 days; set FALA_MAP_BUILD=YYYYMMDD');
}

async function extractTiles() {
  const exe = await pmtilesBinary();
  const build = await latestBuild();
  const target = join(outDir, 'region.pmtiles');
  const partial = `${target}.tmp`;
  rmSync(partial, { force: true });
  console.log(`✂ ${regionName} from build ${build} (bbox ${region.bbox}, z≤${region.maxzoom})`);
  execFileSync(
    exe,
    ['extract', `https://build.protomaps.com/${build}.pmtiles`, partial, `--bbox=${region.bbox}`, `--maxzoom=${region.maxzoom}`],
    { stdio: 'inherit' },
  );
  renameSync(partial, target);
  writeFileSync(join(outDir, 'region.json'), JSON.stringify({ region: regionName, build, ...region }, null, 2));
}

async function fetchAssets() {
  if (existsSync(join(outDir, 'fonts')) && existsSync(join(outDir, 'sprites'))) return;
  const archive = join(cacheDir, 'basemaps-assets.zip');
  if (!existsSync(archive)) {
    await download(`https://github.com/protomaps/basemaps-assets/archive/${ASSETS_REF}.zip`, archive);
  }
  const tmp = join(cacheDir, 'assets');
  rmSync(tmp, { recursive: true, force: true });
  unzip(archive, tmp, [...FONTS.map((f) => `/fonts/${f}/`), '/sprites/v4/']);
  const base = join(tmp, readdirSync(tmp)[0]);
  for (const font of FONTS) {
    cpSync(join(base, 'fonts', font), join(outDir, 'fonts', font), { recursive: true });
  }
  cpSync(join(base, 'sprites', 'v4'), join(outDir, 'sprites', 'v4'), { recursive: true });
  rmSync(tmp, { recursive: true, force: true });
}

await fetchAssets();
await extractTiles();
console.log(`✔ Map ready in ${outDir}`);
