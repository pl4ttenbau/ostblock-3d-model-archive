import http from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const directory = option('--dir', 'dist');
const port = Number(option('--port', '4173'));
const base = option('--base', '').replace(/\/$/, '');
if (!['dist', '.preview'].includes(directory) || !Number.isInteger(port) || port < 1024 || port > 65535
    || (base && !/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(base))) {
  console.error('Usage: node scripts/serve.mjs [--dir dist|.preview] [--port 4173] [--base /repository-name]');
  process.exit(1);
}
let servedRoot;
try { servedRoot = await realpath(path.join(root, directory)); }
catch { console.error(`Build ${directory}/ first.`); process.exit(1); }
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.zip': 'application/zip' };
const server = http.createServer(async (request, response) => {
  const send = (code, content, type = 'text/plain; charset=utf-8') => {
    response.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : content);
  };
  if (!['GET', 'HEAD'].includes(request.method)) return send(405, 'Method not allowed');
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { return send(400, 'Invalid path'); }
  if (base && pathname !== base && !pathname.startsWith(base + '/')) return send(404, 'Not found');
  pathname = pathname.slice(base.length) || '/';
  let requested = path.resolve(servedRoot, '.' + pathname);
  if (!requested.startsWith(servedRoot + path.sep) && requested !== servedRoot) return send(403, 'Forbidden');
  try {
    let info = await stat(requested);
    if (info.isDirectory()) {
      if (!pathname.endsWith('/')) {
        response.writeHead(302, { Location: base + pathname + '/' }); return response.end();
      }
      requested = path.join(requested, 'index.html');
    }
    requested = await realpath(requested);
    if (!requested.startsWith(servedRoot + path.sep)) return send(403, 'Forbidden');
    send(200, await readFile(requested), types[path.extname(requested)] || 'application/octet-stream');
  } catch {
    send(404, 'Page not found.');
  }
});
server.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${port}${base}/`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
