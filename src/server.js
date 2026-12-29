const http = require('http');
const fs = require('fs');
const path = require('path');

function resolveModule(candidates) {
  for (const candidate of candidates) {
    if (fs.existsSync(`${candidate}.js`) || fs.existsSync(candidate)) {
      return require(candidate);
    }
  }
  throw new Error(`Missing module. Checked: ${candidates.join(', ')}`);
}

const { verifyToken, parseCookies } = resolveModule([
  path.join(__dirname, 'auth'),
  path.join(__dirname, '..', 'auth')
]);

const { readStore, writeStore } = resolveModule([
  path.join(__dirname, 'db'),
  path.join(__dirname, '..', 'db')
]);

const PORT = Number(process.env.PORT) || 8080;
const ROOT_DIR = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function serveStaticFile(res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) return false;
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) return false;
  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
  return true;
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#071813"/>
  <path d="M256 76 C165 130 124 202 124 316 L124 416 L388 416 L388 316 C388 202 347 130 256 76 Z" fill="#0E2F26" stroke="#C9A24B" stroke-width="14"/>
  <path d="M286 154 A42 42 0 1 0 286 226 A34 34 0 1 1 286 154 Z" fill="#C9A24B"/>
  <path d="M256 264 C216 242 178 244 152 262 L152 368 C184 352 222 354 256 376 C290 354 328 352 360 368 L360 262 C334 244 296 242 256 264 Z" fill="#F3EDE0" stroke="#C9A24B" stroke-width="10"/>
</svg>`;

const routes = {
  auth: resolveModule([
    path.join(__dirname, 'routes', 'auth'),
    path.join(ROOT_DIR, 'routes', 'auth')
  ]),
  products: resolveModule([
    path.join(__dirname, 'routes', 'products'),
    path.join(ROOT_DIR, 'routes', 'products')
  ]),
  orders: resolveModule([
    path.join(__dirname, 'routes', 'orders'),
    path.join(ROOT_DIR, 'routes', 'orders')
  ]),
  announcements: resolveModule([
    path.join(__dirname, 'routes', 'announcements'),
    path.join(ROOT_DIR, 'routes', 'announcements')
  ]),
  uploads: resolveModule([
    path.join(__dirname, 'routes', 'uploads'),
    path.join(ROOT_DIR, 'routes', 'uploads')
  ])
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && pathname === '/health') {
    return sendJson(res, 200, { status: 'ok', port: PORT });
  }

  if (req.method === 'GET' && pathname === '/icon.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    return res.end(ICON_SVG);
  }

  const cookies = parseCookies(req);
  const session = verifyToken(cookies.mishkat_session);
  const ctx = { req, res, url, pathname, session, readBody, sendJson, readStore, writeStore, UPLOADS_DIR };

  if (pathname.startsWith('/api/auth')) return routes.auth(ctx);
  if (pathname.startsWith('/api/products')) return routes.products(ctx);
  if (pathname.startsWith('/api/orders')) return routes.orders(ctx);
  if (pathname.startsWith('/api/announcements')) return routes.announcements(ctx);
  if (pathname.startsWith('/api/uploads')) return routes.uploads(ctx);

  if (pathname === '/' || pathname === '/index.html') {
    if (serveStaticFile(res, path.join(PUBLIC_DIR, 'index.html'))) return;
  }
  if (serveStaticFile(res, path.join(PUBLIC_DIR, pathname))) return;

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('الصفحة غير موجودة');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Mishkat Al-Noor running on port ${PORT}`);
});
