'use strict';
// Shared-hosting entry point (cPanel Setup Node.js App / Passenger).
//
// The same lib/page.js + lib/handler.js that run as two Vercel
// functions run here in ONE Node process. Maximum lightweight rules
// (Jumman, 2026-12-28: text-only site, tables only structure text):
//   - one shared parsed-data cache (lib/shared-cache.js), LRU-capped
//     so the app stays well inside the account's 1.5GB memory;
//   - LiteSpeed Cache does the heavy lifting: every deterministic
//     GET/HEAD response carries X-LiteSpeed-Cache-Control, so repeat
//     hits never reach Node at all (zero CPU/memory);
//   - static files streamed from disk, never buffered whole;
//   - no gzip in Node (CPU is the scarce resource; LiteSpeed
//     compression, if enabled on the host, handles it);
//   - zero dependencies, nothing to npm install.
//
// cPanel: Application root = this folder, startup file = server.js,
// mode = Production, Node >= 18. Optional env vars:
//   GEO_DATA_CACHE_MB  parsed-data cache cap (default 192; measured
//                     working set is ~120MB uncompressed — a cap below
//                     it thrashes: reloads cost more CPU and RSS)
//   GEO_PURGE_TOKEN    enables POST /__purge (X-LiteSpeed-Purge: *)
//   PORT / HOST        Passenger sets PORT; local default 3000.
process.env.GEO_DATA_CACHE_MB = process.env.GEO_DATA_CACHE_MB || '192';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const page = require('./lib/page');
const api = require('./lib/handler');
const sharedCache = require('./lib/shared-cache');

const PUBLIC_DIR = path.join(__dirname, 'public');
const DAY = 86400, MONTH = 2592000;

// Security headers for every response.
const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://www.openstreetmap.org; frame-src https://www.openstreetmap.org; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'",
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'X-Frame-Options': 'SAMEORIGIN',
};

// Only these public files are served directly; shell.html is a
// template, never a public URL. Everything else is a page/API route.
const STATIC = new Map([
  ['/styles.css', 'text/css; charset=utf-8'],
  ['/app.js', 'text/javascript; charset=utf-8'],
  ['/favicon.svg', 'image/svg+xml'],
  ['/robots.txt', 'text/plain; charset=utf-8'],
  ['/sitemap.xml', 'application/xml; charset=utf-8'],
]);
const SITEMAP_RE = /^\/sitemaps\/[a-z]+-\d+\.xml$/;

function liteSpeedTtl(req, status) {
  // Cache ONLY 200. Redirects/errors must never enter LiteSpeed
  // Cache: a cached 301 /api/ -> /api (30 days) kept the /api
  // redirect loop alive on geo.jummania.com even after the code
  // fix, restart and purge (2026-12-28). no-store (exception
  // fallback, health, purge) and 5xx/304/OPTIONS likewise.
  if (req.method !== 'GET' && req.method !== 'HEAD') return 0;
  if (status !== 200) return 0;
  const pathname = req.url.split('?')[0];
  // Search results: 1 day is plenty (data changes only on deploy,
  // and deploy purges); detail/list/API keep the full 30 days.
  if (pathname === '/search' || pathname === '/api/search') return DAY;
  // API index lists endpoints+counts and changes on every data
  // deploy; a 30-day LiteSpeed copy hid /api/hatbazars after the
  // plain203 deploy (2026-12-29). It loads no table, so 5 minutes
  // is cheap and a new table shows up without a manual purge.
  if (pathname === '/api' || pathname === '/api/') return 300;
  return MONTH;
}

// Add security + LiteSpeed headers just before the handler ends the
// response, whatever status/headers it chose. Handlers only use
// setHeader/statusCode/end, so wrapping end() covers every route.
function decorate(req, res) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  const end = res.end.bind(res);
  res.end = function (...args) {
    if (!res.headersSent) {
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
        if (!res.hasHeader(k)) res.setHeader(k, v);
      }
      const cc = String(res.getHeader('Cache-Control') || '');
      const ttl = cc.includes('no-store') ? 0 : liteSpeedTtl(req, res.statusCode);
      if (!res.hasHeader('X-LiteSpeed-Cache-Control')) {
        if (ttl > 0) {
          // no-vary: no cookies, no per-visitor content; the query
          // string is part of the cache key, so ?lang=en / ?page=2 /
          // ?q= each cache separately, exactly as needed.
          res.setHeader('X-LiteSpeed-Cache-Control', `public, max-age=${ttl}, no-vary`);
        } else {
          // Explicit no-cache: the account .htaccess enables
          // LiteSpeed cache for / by default, so silence would
          // still cache redirects/errors. Never again.
          res.setHeader('X-LiteSpeed-Cache-Control', 'no-cache');
        }
      }
    }
    return end(...args);
  };
}

function sendText(req, res, status, body, cacheControl) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(req.method === 'HEAD' ? '' : body);
}

function serveStatic(req, res, pathname) {
  const type = STATIC.get(pathname) ||
    (SITEMAP_RE.test(pathname) ? 'application/xml; charset=utf-8' : null);
  if (!type) return false;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(req, res, 405, 'Method not allowed', 'no-store');
    return true;
  }
  const file = path.join(PUBLIC_DIR, pathname);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) {
    sendText(req, res, 404, 'Not found', 'no-store');
    return true;
  }
  let stat;
  try { stat = fs.statSync(file); } catch { return false; } // page handler 404s
  if (!stat.isFile()) return false;
  const etag = `"${stat.size.toString(36)}-${Math.floor(stat.mtimeMs).toString(36)}"`;
  // app.js/styles.css URLs carry ?v= cache-busts: immutable for a year.
  const versioned = pathname === '/app.js' || pathname === '/styles.css';
  res.setHeader('Content-Type', type);
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', versioned
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=3600, s-maxage=2592000, stale-while-revalidate=604800');
  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304;
    res.end();
    return true;
  }
  // Set before streaming starts (headers are sent with the first chunk).
  res.setHeader('X-LiteSpeed-Cache-Control', `public, max-age=${MONTH}, no-vary`);
  res.statusCode = 200;
  res.setHeader('Content-Length', stat.size);
  if (req.method === 'HEAD') { res.end(); return true; }
  const stream = fs.createReadStream(file);
  stream.on('error', () => { if (!res.headersSent) sendText(req, res, 500, 'Error', 'no-store'); else res.destroy(); });
  stream.pipe(res);
  return true;
}

function purge(req, res) {
  const token = process.env.GEO_PURGE_TOKEN || '';
  const given = String(req.headers['x-purge-token'] || '');
  const ok = token.length >= 16 && given.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token));
  if (!ok) { sendText(req, res, 404, 'Not found', 'no-store'); return; }
  // LiteSpeed purges its whole cache for this vhost on this header.
  res.setHeader('X-LiteSpeed-Purge', '*');
  sendText(req, res, 200, 'purged', 'no-store');
}

const server = http.createServer((req, res) => {
  decorate(req, res);
  try {
    if (!req.url || req.url.length > 8192) {
      sendText(req, res, 414, 'URI too long', 'no-store');
      return;
    }
    const pathname = req.url.split('?')[0];
    if (pathname === '/__health') {
      // Lightweight: loads no table. For uptime checks / warm ping.
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.statusCode = 200;
      res.end(req.method === 'HEAD' ? '' : JSON.stringify({
        ok: true,
        rssMegabytes: Math.round(process.memoryUsage().rss / 104857.6) / 10,
        dataCache: sharedCache.stats(),
      }));
      return;
    }
    if (pathname === '/__purge') {
      if (req.method !== 'POST') { sendText(req, res, 405, 'Method not allowed', 'no-store'); return; }
      purge(req, res);
      return;
    }
    if (pathname === '/og.png') {
      if (req.method !== 'GET' && req.method !== 'HEAD') { sendText(req, res, 405, 'Method not allowed', 'no-store'); return; }
      const img = require('./lib/og-image');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Length', img.length);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(req.method === 'HEAD' ? '' : img);
      return;
    }
    if (serveStatic(req, res, pathname)) return;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      Promise.resolve(api(req, res)).catch(err => fail(req, res, err));
    } else {
      Promise.resolve(page(req, res)).catch(err => fail(req, res, err));
    }
  } catch (err) {
    fail(req, res, err);
  }
});

function fail(req, res, err) {
  console.error(err);
  if (!res.headersSent) sendText(req, res, 500, 'Internal server error', 'no-store');
  else res.destroy();
}

server.headersTimeout = 15000;
server.requestTimeout = 60000;
server.keepAliveTimeout = 5000;

const port = process.env.PORT || 3000;
server.listen(port, process.env.HOST || undefined, () => {
  console.log(`Bangladesh Geo listening on ${port} (data cache cap ${process.env.GEO_DATA_CACHE_MB}MB)`);
  // Lightweight cold start (plain231): villages+mouzas are the two
  // big parses (~1.8s together local) behind village/mouza detail
  // and their breadcrumbs. Parse them once at idle, one per tick,
  // so the first real visitor after a restart+purge does not pay
  // it. Same RAM/CPU as the first detail request would use anyway;
  // GEO_WARMUP=0 disables.
  // The search index joins first (2026-12-31): a cold first search
  // parses it plus every candidate table (~9s local, more on this
  // host) and timed out into the error toast, while the same query
  // again was fast. Warming the index at idle removes its share;
  // app.js also retries a cold 5xx/timeout automatically.
  if (process.env.GEO_WARMUP !== '0') {
    const warm = ['searchIndex', 'villages', 'mouzas'];
    const next = () => {
      const name = warm.shift();
      if (!name) return;
      try {
        if (name === 'searchIndex') page._warmSearch();
        else page._load(name);
      } catch (e) { console.error('warmup', name, e.message); }
      setImmediate(next);
    };
    setTimeout(next, 1000).unref();
  }
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
