// Promptify Pro v2.9.0 — own server + proxy (Node.js, no dependencies)
// Run:  node server.js        ->  http://localhost:8000
// This does two jobs:
//   1) serves the web app (index.html, app.js, styles.css, images)
//   2) GET /proxy?url=<encoded link>  — fetches any image/video/page URL
//      SERVER-side, so the browser's CORS rule does not apply. The app calls
//      this automatically when a direct fetch is blocked, so blocked links
//      load like the extension's <all_urls> did — through YOUR server, not a
//      stranger's. Deploy it on Render free (render.yaml included) and the
//      same /proxy works online with zero setup in the app.
// Safety: only http/https, private/localhost/metadata hosts blocked,
// only image / video / HTML responses, 250 MB max, 60s timeout.
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8000;
const MAX_BYTES = 250 * 1024 * 1024;
const ALLOWED_TYPES = ['image/', 'video/', 'text/html'];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8',
};

function isBlockedHost(hostname) {
  const h = (hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  if (h === '::1' || h === '0.0.0.0') return true;
  if (/^(10|127)\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(h)) return true;
  if (h.startsWith('169.254.')) return true; // link-local / cloud metadata
  if (h.startsWith('0.')) return true;
  return false;
}

async function handleProxy(req, res, target) {
  let targetUrl;
  try { targetUrl = new URL(target); } catch { res.writeHead(400); return res.end('Bad url'); }
  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    res.writeHead(400); return res.end('Only http/https URLs');
  }
  if (isBlockedHost(targetUrl.hostname)) { res.writeHead(403); return res.end('Blocked host'); }
  try {
    const upstream = await fetch(targetUrl.href, {
      headers: { Accept: 'video/*,image/*,text/html,*/*', 'User-Agent': 'PromptifyPro-Web/2.9.0' },
      redirect: 'follow', signal: AbortSignal.timeout(60000),
    });
    if (!upstream.ok) { res.writeHead(upstream.status); return res.end(`Upstream HTTP ${upstream.status}`); }
    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!ALLOWED_TYPES.some(t => type.toLowerCase().startsWith(t))) {
      res.writeHead(415); return res.end('Not an image, video or web page: ' + type);
    }
    const len = Number(upstream.headers.get('content-length') || 0);
    if (len > MAX_BYTES) { res.writeHead(413); return res.end('File too large'); }
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length > MAX_BYTES) { res.writeHead(413); return res.end('File too large'); }
    res.writeHead(200, {
      'Content-Type': type, 'Content-Length': buf.length,
      'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store',
    });
    res.end(buf);
  } catch (e) {
    res.writeHead(502); res.end('Proxy fetch failed: ' + (e && e.message ? e.message : e));
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname === '/proxy' && req.method === 'GET') {
      const target = u.searchParams.get('url');
      if (!target) { res.writeHead(400); return res.end('Missing ?url='); }
      return handleProxy(req, res, target);
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' });
      return res.end();
    }
    let rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
    const file = path.normalize(path.join(__dirname, rel));
    if (!file.startsWith(__dirname)) { res.writeHead(403); return res.end('Forbidden'); }
    const stat = await fs.promises.stat(file).catch(() => null);
    if (!stat || !stat.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    res.writeHead(500); res.end('Server error');
  }
});

server.listen(PORT, () => console.log(`Promptify Pro v2.9.0 at http://localhost:${PORT}  (proxy: /proxy?url=...)`));
