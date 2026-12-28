# Bangladesh Geo — shared hosting (cPanel Node.js + LiteSpeed)

Text-only site: tables only structure the text. The setup below keeps
Node work near zero — LiteSpeed Cache serves repeat hits, Node only
renders a URL the first time after a deploy.

## What runs

- `server.js` — Passenger startup file, zero dependencies.
- `lib/page.js` + `lib/handler.js` — same code as Vercel, one process.
- `lib/shared-cache.js` — one parsed copy of each table for page+API,
  LRU-capped (`GEO_DATA_CACHE_MB`, default 192MB of uncompressed JSON;
  measured working set ~120MB — do not set the cap below that,
  reload thrash costs more CPU and memory than it saves).
- `data/*.json.gz` — runtime bundle. `public/` — static + sitemaps.
- No `data/json`, `data/csv` or SQL on the hosting account.

## cPanel setup (test subdomain first)

1. Subdomain, e.g. `geo-test.jummania.com`.
2. **Setup Node.js App** → Create Application:
   - Node.js version: newest LTS available (>= 18)
   - Application mode: **Production**
   - Application root: e.g. `geo-app`
   - Application URL: the test subdomain
   - Application startup file: `server.js`
3. Upload the runtime zip contents into the application root
   (server.js at the root of that folder), or use Git deploy below.
4. Environment variables (Node.js App screen):
   - `GEO_DATA_CACHE_MB` = `192`
   - `GEO_PURGE_TOKEN` = a long random string (enables cache purge)
   - `NODE_OPTIONS` = `--max-old-space-size=768`
5. Merge `.htaccess.example` into the **domain docroot** `.htaccess`.
   Do not replace the Passenger block cPanel generated there.
6. Restart the app, then check:
   - `/`, a list, a detail, `/search?q=তালশহর`, `/api/divisions`,
     `/sitemap.xml`, EN (`?lang=en`)
   - Second hit of the same URL: response header
     `x-litespeed-cache: hit`
   - `/__health` — RSS + data-cache size (no table is loaded)
   - cPanel **Resource Usage** — memory/CPU, and that Passenger runs
     **one** instance (two instances = double memory).

## Deploy updates

Option A — zip: replace the application-root files, Restart app,
then purge LiteSpeed cache (below).

Option B — Git: cPanel **Git Version Control** clones the GitHub repo;
edit `DEPLOYPATH` in `.cpanel.yml` to the application root, then
**Pull or Deploy** copies `api-server/` in and touches
`tmp/restart.txt`. Binary bundle travels through git; no zip needed.

After every deploy, purge the LiteSpeed cache (old pages are cached
for 30 days):

```bash
curl -X POST -H "X-Purge-Token: YOUR_TOKEN" https://geo.jummania.com/__purge
```

or cPanel LiteSpeed plugin → Purge All.

## Cutover

1. Day before: DNS TTL 300s.
2. Point `geo.jummania.com` to the hosting account, AutoSSL on.
3. Keep the Vercel deployment untouched as rollback (DNS back = back).
4. Preview stays on Vercel — a second Node app would split the 1.5GB.

## Limits, honestly

- First hit of a URL after deploy/idle is a Node render (village
  detail/search can take seconds cold); LiteSpeed serves every
  repeat. Crawlers fill the cache once.
- Entry Processes 20: a burst of >20 simultaneous cache-miss
  requests can queue. Cache fill makes this rare.
- The account's other sites share the same 1.5GB. If PMem faults
  appear, check Passenger is running one instance first;
  lowering `GEO_DATA_CACHE_MB` below ~128 makes it worse (thrash).
