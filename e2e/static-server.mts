import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

/**
 * Serves a static build the way a static host does: `/a/b` is `a/b`, `a/b.html` or `a/b/index.html`, and anything else
 * the build's `404.html` with status `404`, when it has one. With `fallback`, the way an SPA host does: anything else is
 * that file, with status `200`, for the app's router to render in the browser.
 */
export function startStaticServer(dir: string, port: number, { fallback }: { fallback?: string } = {}): Promise<Server> {
  const base = resolve(dir);
  const fallbackFile = fallback ? join(base, fallback) : undefined;
  if (fallbackFile && !isFile(fallbackFile)) throw new Error(`The fallback ${fallback} is not in ${dir}`);
  const server = createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://static').pathname);
    const target = resolve(base, `.${pathname}`);
    const inside = target === base || target.startsWith(base + sep);
    const file = inside ? [target, `${target}.html`, join(target, 'index.html')].find(isFile) : undefined;
    const notFound = join(base, '404.html');
    const served = file ?? fallbackFile ?? (isFile(notFound) ? notFound : undefined);
    if (!served) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found');
      return;
    }
    response.writeHead(file || fallbackFile ? 200 : 404, { 'Content-Type': TYPES[extname(served)] ?? 'application/octet-stream' });
    createReadStream(served).pipe(response);
  });
  return new Promise((resolveServer, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolveServer(server));
  });
}

if (import.meta.main) {
  const [dir, port, fallback] = process.argv.slice(2);
  if (!dir || !port) {
    console.error('Usage: node e2e/static-server.mts <dir> <port> [fallback]');
    process.exit(2);
  }
  await startStaticServer(dir, Number(port), { fallback });
  console.log(`Serving ${dir} on http://127.0.0.1:${port}${fallback ? `, ${fallback} for any other path` : ''}`);
}
