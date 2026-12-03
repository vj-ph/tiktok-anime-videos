import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const root = path.dirname(fileURLToPath(import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

export async function startServer(port = 0) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url, 'http://127.0.0.1');
    const pathname = reqUrl.pathname === '/' ? '/index.html' : reqUrl.pathname;
    const resolved = path.resolve(root, `.${pathname}`);
    if (!resolved.startsWith(`${root}${path.sep}`) && resolved !== path.join(root, 'index.html')) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const ext = path.extname(resolved);
    if (!MIME[ext] || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {'Content-Type': MIME[ext], 'Cache-Control': 'no-store'});
    fs.createReadStream(resolved).pipe(res);
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  const addr = server.address();
  return {server, url: `http://127.0.0.1:${addr.port}`};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const {url} = await startServer(4179);
  console.log(`stories_3d preview server listening at ${url}`);
}
