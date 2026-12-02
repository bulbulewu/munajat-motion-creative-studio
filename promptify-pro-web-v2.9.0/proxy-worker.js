// Promptify Pro v2.9.0 — Cloudflare Worker proxy (for static hosting)
// Use this when the app is hosted somewhere static (GitHub Pages / Netlify)
// that has no server.js /proxy. Deploy (free, 100,000 requests/day):
//   1) workers.cloudflare.com -> Create Worker -> paste this whole file -> Deploy
//   2) Copy your Worker URL, e.g. https://promptify-proxy.yourname.workers.dev
//   3) In the app: Proxy settings -> "My own proxy" -> paste that URL -> it saves.
// Optional lock: in the Worker dashboard set a secret variable PROXY_SECRET.
// Then the app must use  https://<worker>/?url=<link>&key=<secret>  as its proxy URL
// (paste the full URL with ?key= into the app's proxy box, or add &key= there).
// Safety: only http/https, private/localhost hosts blocked, image/video/HTML only.
export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }
    const u = new URL(request.url);
    const target = u.searchParams.get('url');
    if (!target) return new Response('Missing ?url=', { status: 400, headers: cors() });
    if (env.PROXY_SECRET && u.searchParams.get('key') !== env.PROXY_SECRET) {
      return new Response('Wrong or missing key', { status: 403, headers: cors() });
    }
    let targetUrl;
    try { targetUrl = new URL(target); } catch { return new Response('Bad url', { status: 400, headers: cors() }); }
    if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
      return new Response('Only http/https URLs', { status: 400, headers: cors() });
    }
    const h = targetUrl.hostname.toLowerCase();
    const blocked = h === 'localhost' || h.endsWith('.localhost') || h === '::1'
      || /^(10|127)\./.test(h) || /^192\.168\./.test(h)
      || /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(h) || h.startsWith('169.254.');
    if (blocked) return new Response('Blocked host', { status: 403, headers: cors() });
    try {
      const upstream = await fetch(targetUrl.href, {
        headers: { Accept: 'video/*,image/*,text/html,*/*', 'User-Agent': 'PromptifyPro-Web/2.9.0' },
        redirect: 'follow',
      });
      if (!upstream.ok) return new Response(`Upstream HTTP ${upstream.status}`, { status: upstream.status, headers: cors() });
      const type = upstream.headers.get('content-type') || '';
      const ok = type.toLowerCase().startsWith('image/') || type.toLowerCase().startsWith('video/') || type.toLowerCase().startsWith('text/html');
      if (!ok) return new Response('Not an image, video or web page: ' + type, { status: 415, headers: cors() });
      const headers = cors();
      headers.set('Content-Type', type);
      headers.set('Cache-Control', 'no-store');
      return new Response(upstream.body, { status: 200, headers });
    } catch (e) {
      return new Response('Proxy fetch failed: ' + (e && e.message ? e.message : e), { status: 502, headers: cors() });
    }
    function cors() {
      return new Headers({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      });
    }
  },
};
