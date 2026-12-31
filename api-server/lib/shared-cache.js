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
const rawTexts = new Map(); // name -> {text, bytes}; LRU, same cap
let rawBytes = 0;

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
  const cachedRaw = rawTexts.get(name);
  let text, bytes;
  if (cachedRaw) {
    // A search already gunzipped this table to extract candidate
    // rows; reuse that text instead of gunzipping again, then drop
    // it — the parsed rows replace it.
    text = cachedRaw.text; bytes = cachedRaw.bytes;
    rawTexts.delete(name); rawBytes -= cachedRaw.bytes;
  } else {
    const raw = readRaw(name);
    bytes = raw.length;
    text = raw.toString('utf8');
  }
  const data = JSON.parse(text);
  const entry = { data, bytes, pins: 1 };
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


// Stored .gz bundle is the runtime source (Jumman, 2026-12-30):
// ~83% smaller on disk, so a cold load reads far less from the
// shared-hosting disk. Regenerate the bundle + search index after
// any data change, or the site serves the old bundle.
function readRaw(name) {
  if (!fileList) fileList = fs.readdirSync(DATA_DIR);
  const parts = fileList.filter(f => f.startsWith(name + '.json.gz.part')).sort();
  if (parts.length) {
    return zlib.gunzipSync(Buffer.concat(parts.map(f => fs.readFileSync(path.join(DATA_DIR, f)))));
  }
  if (fileList.includes(name + '.json.gz')) {
    return zlib.gunzipSync(fs.readFileSync(path.join(DATA_DIR, name + '.json.gz')));
  }
  // Plain-JSON fallback: a table whose .json.gz bundle has not been
  // deployed yet still loads from its text JSON copy.
  return fs.readFileSync(path.join(DATA_DIR, name + '.json'));
}

function rawText(name) {
  const hit = rawTexts.get(name);
  if (hit) { rawTexts.delete(name); rawTexts.set(name, hit); return hit.text; }
  const raw = readRaw(name);
  const entry = { text: raw.toString('utf8'), bytes: raw.length };
  rawTexts.set(name, entry);
  rawBytes += entry.bytes;
  const cap = capBytes();
  for (const [n, e] of rawTexts) {
    if (rawBytes <= cap) break;
    if (n === name) continue;
    rawTexts.delete(n); rawBytes -= e.bytes;
  }
  return entry.text;
}

// Candidate rows only (root cold-start fix, 2026-12-31). A cold
// search used to gunzip + JSON.parse EVERY candidate table whole
// (villages 90,049 rows, primary schools 65,569, mouzas 63,238,
// health 39,458 — ~6s local, more on shared hosting) just to score
// a handful of candidate rows; the first query timed out into the
// error toast and the identical second query was fast. Stored JSON
// is pretty-printed with "id" as each row's first field, so extract
// each wanted row object from the raw
// text and parse only those. The raw text is cached (LRU, same cap)
// so repeat searches skip gunzip too, and a later full load() reuses
// it. Returns Map id -> hydrated row, or null if extraction is not
// possible (caller falls back to a full load).
function loadRows(name, ids, hydrate) {
  const hit = entries.get(name);
  if (hit) {
    const want = new Set(ids), map = new Map();
    for (const row of hit.data) if (want.has(row.id)) map.set(row.id, row);
    return map;
  }
  let text;
  try { text = rawText(name); } catch { return null; }
  if (!text.startsWith('[')) return null;
  const rows = [];
  let from = 0;
  for (const id of [...ids].sort((a, b) => a - b)) {
    const needle = '"id": ' + id + ',';
    let idAt = text.indexOf(needle, from);
    if (idAt === -1 && from > 0) idAt = text.indexOf(needle);
    if (idAt === -1) continue; // stale index id
    const at = text.lastIndexOf('{', idAt);
    if (at === -1 || !/^\{\s*$/.test(text.slice(at, idAt))) return null;
    let depth = 0, inStr = false, esc = false, end = -1;
    for (let i = at; i < text.length; i++) {
      const c = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') { if (--depth === 0) { end = i + 1; break; } }
    }
    if (end === -1) return null;
    try { const row = JSON.parse(text.slice(at, end)); if (row.id !== id) return null; rows.push(row); } catch { return null; }
    from = end;
  }
  if (hydrate) hydrate(name, rows);
  return new Map(rows.map(r => [r.id, r]));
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

module.exports = { load, loadRows, singleton, stats };
