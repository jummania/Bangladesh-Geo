'use strict';
// One parsed-data cache for the whole process.
//
// On Vercel lib/page.js and lib/handler.js run as separate functions,
// so each keeps its own copy and this module changes nothing there.
// On shared hosting (cPanel Node.js Selector + Passenger) both run in
// ONE process: without sharing, villages/primary-schools/mouzas and
// the search index are parsed twice and held twice in the account's
// 1.5GB memory. Here the first loader parses + hydrates, the other
// module gets the same rows. Hydration is identical in both modules
// and rows are treated as immutable (enrich/sort copy), so sharing is
// safe; the local equivalence test compares page+API output byte for
// byte before/after.
//
// GEO_DATA_CACHE_MB caps the cache by uncompressed JSON size (LRU).
// Unset/0 = no cap (Vercel behaviour). server.js sets a cap for
// shared hosting. Eviction only drops the cache reference: a request
// already holding the rows finishes normally, the next one re-reads
// the .json.gz from disk. Tables being hydrated are pinned so a
// recursive junction load cannot evict its own parent mid-hydration.
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const entries = new Map(); // name -> {data, bytes, pins}; Map order = LRU
let totalBytes = 0;
let fileList = null;
const singletons = new Map();

function capBytes() {
  const mb = Number(process.env.GEO_DATA_CACHE_MB);
  return Number.isFinite(mb) && mb > 0 ? mb * 1024 * 1024 : Infinity;
}

function evict(keepName) {
  const cap = capBytes();
  if (totalBytes <= cap) return;
  for (const [name, entry] of entries) {
    if (totalBytes <= cap) break;
    if (name === keepName || entry.pins > 0) continue;
    entries.delete(name);
    totalBytes -= entry.bytes;
  }
}

function load(name, hydrate) {
  const hit = entries.get(name);
  if (hit) {
    entries.delete(name); // refresh LRU position
    entries.set(name, hit);
    return hit.data;
  }
  if (!fileList) fileList = fs.readdirSync(DATA_DIR);
  const parts = fileList.filter(f => f.startsWith(name + '.json.gz.part')).sort();
  let raw;
  const canonical = path.join(DATA_DIR, '..', '..', 'data', 'json', name + '.json');
  if (fs.existsSync(canonical)) {
    // Canonical plain JSON (repo data/json) wins over any stored .gz:
    // a text-only data push can never be shadowed by a stale binary
    // bundle. No .gz is generated: measured villages plain read+parse
    // ~0.46s vs +0.91s to gzip it, and JSON.parse dominates either
    // way, so a generated .gz would cost CPU/disk for no RAM saving.
    // The parsed rows are cached in RAM (LRU above); LiteSpeed caches
    // the rendered pages. Stored .gz remains only as a fallback for
    // deploys that ship api-server without data/.
    raw = fs.readFileSync(canonical);
  } else if (!parts.length && fileList.includes(name + '.json')) {
    // Plain-JSON copy is canonical when present (fire/bus/hatbazars):
    // a data change pushed as text must not be shadowed by an older
    // .json.gz bundle that binary push limits left behind. Keep the
    // plain copy updated (or remove it) whenever the bundle changes.
    raw = fs.readFileSync(path.join(DATA_DIR, name + '.json'));
  } else if (parts.length) {
    raw = zlib.gunzipSync(Buffer.concat(parts.map(f => fs.readFileSync(path.join(DATA_DIR, f)))));
  } else if (fileList.includes(name + '.json.gz')) {
    raw = zlib.gunzipSync(fs.readFileSync(path.join(DATA_DIR, name + '.json.gz')));
  } else {
    // Plain-JSON fallback: a table whose .json.gz bundle has not been
    // deployed yet (e.g. preview branch, where binary files cannot be
    // pushed) still loads from its text JSON copy.
    raw = fs.readFileSync(path.join(DATA_DIR, name + '.json'));
  }
  const data = JSON.parse(raw.toString('utf8'));
  const entry = { data, bytes: raw.length, pins: 1 };
  entries.set(name, entry);
  totalBytes += entry.bytes;
  try {
    if (hydrate) hydrate(name, data);
  } finally {
    entry.pins--;
  }
  evict(name);
  return data;
}

// For parsed structures that are not a data file (the search index):
// first non-null result wins, later callers share it.
function singleton(key, build) {
  if (singletons.has(key)) return singletons.get(key);
  const value = build();
  if (value != null) singletons.set(key, value);
  return value;
}

function stats() {
  return {
    tables: entries.size,
    megabytes: Math.round(totalBytes / 104857.6) / 10,
    capMegabytes: capBytes() === Infinity ? null : capBytes() / 1048576,
  };
}

module.exports = { load, singleton, stats };
