# Bangladesh Geo — shared hosting (cPanel Node.js + LiteSpeed)

Text-only site: tables only structure the text. The setup below keeps
Node work near zero — LiteSpeed Cache serves repeat hits, Node only
renders a URL the first time after a deploy.

## What runs

- `server.js` — Passenger startup file, zero dependencies.
- `lib/page.js` + `lib/handler.js` — page + API in one process.
- `lib/data-store.js` — read-only SQLite data layer (plain256):
  `data/geo.sqlite` holds all 79 tables + normalized precomputes;
  Node reads only the pages a query touches (built-in
  `node:sqlite`, Node >= 22.13). Search keeps its precomputed
  `data/search_index.json.gz`. If `geo.sqlite` is absent (code
  pulled before the deploy zip), the legacy `.json.gz` bundle
  layer (`lib/shared-cache.js`) serves instead, so a pull can
  never break the live site mid-deploy.
- `public/` — static + sitemaps.
- `styles.css`, `app.js`, `favicon.svg`, `robots.txt`, `sitemap.xml`
  at the app root — physical copies of the `public/` files (the
  runtime zip and `.cpanel.yml` create them; they are not separate
  source files). Pages reference `/styles.css` and `/app.js`;
  LiteSpeed serves a physical file directly, so CSS/JS never wake
  Node. `server.js` still serves the `public/` copies as fallback.
- No `data/json`, `data/csv` or SQL on the hosting account.

## cPanel setup (test subdomain first)

1. Subdomain, e.g. `geo-test.jummania.com`.
2. **Setup Node.js App** → Create Application:
   - Node.js version: newest LTS available (>= 22.13; hosting runs 22.23.5)
   - Application mode: **Production**
   - Application root: e.g. `geo-app`
   - Application URL: the test subdomain
   - Application startup file: `server.js`
3. Upload the runtime zip contents into the application root
   (server.js at the root of that folder), or use Git deploy below.
   The repo has NO `api/` folder and no `vercel.json` (removed
   plain231; own server only). If an earlier deploy left an `api/` folder in the
   app root, delete it in File Manager: LiteSpeed 301s `/api` to
   `/api/` for a physical folder before Node runs, and extracting
   a zip never deletes removed files.
4. Environment variables (Node.js App screen):
   - `GEO_PURGE_TOKEN` = a long random string (enables cache purge)
   - `NODE_OPTIONS` = `--max-old-space-size=768`
5. Merge `.htaccess.example` into the **domain docroot** `.htaccess`.
   Do not replace the Passenger block cPanel generated there.
6. Restart the app, then check:
   - `/`, a list, a detail, `/search?q=তালশহর`, `/api`, `/api/`,
     `/api/divisions`, `/sitemap.xml`, EN (`?lang=en`).
     `/api` and `/api/` both answer 200, neither redirects. Only
     200s enter LiteSpeed Cache; redirects/errors send no-cache
     (a cached 301 once kept an `/api` loop alive after the fix).
   - Second hit of the same URL: response header
     `x-litespeed-cache: hit`
   - `/__health` — RSS + data-cache size (no table is loaded)
   - cPanel **Resource Usage** — memory/CPU, and that Passenger runs
     **one** instance (two instances = double memory).

## Deploy updates

Option A — zip: replace the application-root files, Restart app,
then purge LiteSpeed cache (below). The runtime zip contains the
root static copies above, so replacing every file keeps the design.
Every file in the zip is stored `0644` and every folder `0755`:
an earlier zip stored `0660` (the build workspace umask), cPanel
extracted it as `0660`, and LiteSpeed — which does not run as the
account user for static files — answered `403` for `/styles.css`
and `/app.js`, so the page rendered with no design (2026-12-28).
If design ever disappears after an extract, check the permission
of `styles.css` in File Manager first; it must be `0644`. Delete
the uploaded zip from the app root after extracting: the app root
is the docroot, so a zip left there is downloadable by anyone.

**Never delete `.htaccess` and `tmp/` in the app root.** cPanel
generates `.htaccess` there with the Passenger directives that route
requests to Node; it is not in any zip (it holds account paths).
Deleting every file before extracting removes it: LiteSpeed then
serves only physical files and cached HTML — `/styles.css` used to
404 and the page rendered with no design (2026-12-28), and once the
cache expires pages/API stop too. If it already happened: cPanel →
Setup Node.js App → Edit → Save (regenerates the Passenger
`.htaccess`; if it does not reappear, destroy and recreate the app —
same root, Production, startup file `server.js`), then Restart,
LiteSpeed Purge All, hard reload, and check `/`, `/styles.css`,
`/api/`.

Option B — Git: cPanel **Git Version Control** clones the GitHub repo;
edit `DEPLOYPATH` in `.cpanel.yml` to the application root, then
**Pull or Deploy** copies `api-server/` in and touches
`tmp/restart.txt`. The SQLite DB is binary and travels in the
deploy zip, not git: extract the zip first (or the legacy bundle
fallback serves until you do), then pull.

After every deploy, purge the LiteSpeed cache (old pages are cached
for 30 days):

```bash
curl -X POST -H "X-Purge-Token: YOUR_TOKEN" https://geo.jummania.com/__purge
```

or cPanel LiteSpeed plugin → Purge All.

## Cutover

1. Day before: DNS TTL 300s.
2. Point `geo.jummania.com` to the hosting account, AutoSSL on.
3. Own server only (plain231): no Vercel/Cloudflare rollback.
   A second Node app would split the 1.5GB, so none is run.

## Limits, honestly

- First hit of a URL after deploy/idle is a Node render (village
  detail/search can take seconds cold); LiteSpeed serves every
  repeat. Crawlers fill the cache once.
- Entry Processes 20: a burst of >20 simultaneous cache-miss
  requests can queue. Cache fill makes this rare.
- The account's other sites share the same 1.5GB. If PMem faults
  appear, check Passenger is running one instance first;
  the search index (~70MB RSS once loaded) is the largest item.
