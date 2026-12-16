import {readFile, realpath} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../web/', import.meta.url));
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.webp':'image/webp'
};
export async function serveWeb(req, res) {
  if (req.method !== 'GET') return res.writeHead(405).end();
  try {
    let path = decodeURIComponent(req.url.split('?')[0]);
    if (path.endsWith('/')) path += 'index.html';
    const target = await realpath(resolve(root, '.' + path));
    const type = types[extname(target)];
    if (!target.startsWith(resolve(root) + sep) || !type) return res.writeHead(404).end();
    const data = await readFile(target);
    res.writeHead(200, {'Content-Type':type, 'Cache-Control':'no-store'}).end(data);
  } catch {
    res.writeHead(404).end();
  }
}
