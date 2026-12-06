import { open, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, normalize, relative } from 'node:path';
import { app } from 'electron';

export const MAP_SCHEME = 'fala';

export function mapDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'map')
    : join(__dirname, '..', '..', 'resources', 'map');
}

const MIME: Record<string, string> = {
  '.pmtiles': 'application/octet-stream',
  '.pbf': 'application/x-protobuf',
  '.json': 'application/json',
  '.png': 'image/png',
};

// pmtiles reads the archive with HTTP Range requests, so the scheme must answer 206 with partial bodies.
export async function serveMapFile(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const root = mapDir();
  const path = normalize(join(root, decodeURIComponent(url.pathname).replace(/^\/+/, '')));
  const inside = relative(root, path);
  if (inside.startsWith('..') || isAbsolute(inside)) return new Response('Forbidden', { status: 403 });

  let size: number;
  try {
    size = (await stat(path)).size;
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const headers = new Headers({
    'Content-Type': MIME[extname(path)] ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
  });

  const range = request.headers.get('range')?.match(/bytes=(\d*)-(\d*)/);
  let start = 0;
  let end = size - 1;
  if (range) {
    if (range[1] === '') {
      start = Math.max(0, size - Number(range[2]));
    } else {
      start = Number(range[1]);
      if (range[2] !== '') end = Math.min(Number(range[2]), size - 1);
    }
    if (start > end || start >= size) {
      headers.set('Content-Range', `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
  }

  const length = end - start + 1;
  const buffer = Buffer.alloc(length);
  const handle = await open(path, 'r');
  try {
    await handle.read(buffer, 0, length, start);
  } finally {
    await handle.close();
  }

  headers.set('Content-Length', String(length));
  if (range) headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  return new Response(buffer, { status: range ? 206 : 200, headers });
}
