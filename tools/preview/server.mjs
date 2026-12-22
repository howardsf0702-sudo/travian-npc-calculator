import http from 'node:http';
import { realpath, stat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const basePath = (process.env.TT_PREVIEW_BASE_PATH || '/travian-toolkit/').replace(/^\/*/, '/').replace(/\/*$/, '/');
const port = Number(process.env.TT_PREVIEW_PORT || 4173);
const allowedTopLevel = new Set(['index.html', 'version.json', 'manifest.webmanifest', 'css', 'js', 'assets', 'data', 'personal-war-planner']);
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'], ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'], ['.gif', 'image/gif'], ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'], ['.woff2', 'font/woff2'], ['.ttf', 'font/ttf'],
]);

function withinRoot(candidate) {
  const relative = path.relative(projectRoot, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function reply(res, status, body = '') {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, 'Method Not Allowed');
  try {
    const rawPath = String(req.url || '').split('?')[0];
    if (rawPath.includes('\\') || /%(?:2f|5c)/i.test(rawPath)) return reply(res, 400, 'Bad Request');
    const routePath = rawPath.startsWith(basePath) ? rawPath.slice(basePath.length) : null;
    if (routePath === null) return reply(res, 404, 'Not Found');
    let decoded;
    try { decoded = decodeURIComponent(routePath); } catch { return reply(res, 400, 'Bad Request'); }
    const segments = (decoded === '' ? 'index.html' : decoded).split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.startsWith('.'))) return reply(res, 403, 'Forbidden');
    if (!segments.length || !allowedTopLevel.has(segments[0])) return reply(res, 403, 'Forbidden');
    const candidate = path.resolve(projectRoot, ...segments);
    if (!withinRoot(candidate)) return reply(res, 403, 'Forbidden');
    const canonical = await realpath(candidate);
    if (!withinRoot(canonical)) return reply(res, 403, 'Forbidden');
    const metadata = await stat(canonical);
    if (!metadata.isFile()) return reply(res, 404, 'Not Found');
    const body = req.method === 'HEAD' ? '' : await readFile(canonical);
    res.writeHead(200, {
      'Content-Type': mimeTypes.get(path.extname(canonical).toLowerCase()) || 'application/octet-stream',
      'Content-Length': metadata.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(body);
  } catch (error) {
    reply(res, error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500, 'Not Found');
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Read-only preview: http://127.0.0.1:${port}${basePath}`));
