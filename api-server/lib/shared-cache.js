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
// Precomputed row counts per data file (plain250 perf): /sources and
// plain list pages need counts only — loading all 79 tables (151.9MB
// parsed) just to count them took ~4s cold. Regenerate with the data
// bundle + search index after any data change; verified against the
// .json.gz bundle when plain250 landed.
const COUNTS = {"airport_districts": 15, "airport_divisions": 15, "airport_upazilas": 11, "airports": 15, "bank_branches": 11533, "bil_districts": 2917, "bil_divisions": 2865, "bil_upazilas": 3137, "bils": 2844, "bus_terminals": 86, "cantonments": 34, "char_districts": 84, "char_divisions": 81, "char_upazilas": 82, "chars": 81, "city_areas": 4517, "city_corporations": 13, "districts": 64, "divisions": 8, "education_institutions": 36534, "export_processing_zones": 14, "fire_stations": 543, "forest_districts": 57, "forest_divisions": 53, "forest_upazilas": 63, "forests": 53, "gas_fields": 29, "gi_products": 67, "haor_districts": 314, "haor_divisions": 313, "haor_upazilas": 331, "haors": 313, "hatbazars": 8500, "health_facilities": 39458, "hill_districts": 36, "hill_divisions": 35, "hill_upazilas": 36, "hills": 35, "island_districts": 113, "island_divisions": 108, "island_upazilas": 100, "islands": 108, "mass_graves": 3058, "medical_colleges": 115, "mouzas": 63238, "municipalities": 325, "municipality_areas": 10636, "port_districts": 90, "port_divisions": 87, "port_rivers": 63, "port_upazilas": 87, "ports": 84, "post_offices": 9788, "postcodes": 1404, "power_plants": 136, "primary_schools": 65569, "railway_station_districts": 571, "railway_station_divisions": 571, "railway_station_upazilas": 342, "railway_stations": 571, "river_districts": 1736, "river_divisions": 1481, "river_upazilas": 2340, "rivers": 1415, "special_units": 12, "thanas": 639, "tourist_places": 2248, "unions": 4582, "universities": 181, "university_districts": 180, "university_divisions": 180, "university_upazilas": 94, "upazilas": 503, "villages": 90049, "waterfall_districts": 40, "waterfall_divisions": 40, "waterfall_upazilas": 40, "waterfalls": 40, "weather_stations": 51};
const parentIndexes = new Map(); // name -> Map id -> parent fields (bounded below)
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
    // it — the parsed rows replace it. Raw cache holds latin1
    // (plain250: ASCII parent fields scan without a 44MB UTF-8
    // decode); convert only here, where JSON.parse needs UTF-8.
    text = Buffer.from(cachedRaw.text, 'latin1').toString('utf8');
    bytes = cachedRaw.bytes;
    rawTexts.delete(name); rawBytes -= cachedRaw.bytes;
    if (offsetIndexes.has(name)) offsetIndexes.delete(name);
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
  const buf = readCompressed(name);
  if (buf) return zlib.gunzipSync(buf);
  // Plain-JSON fallback: a table whose .json.gz bundle has not been
  // deployed yet still loads from its text JSON copy.
  return fs.readFileSync(path.join(DATA_DIR, name + '.json'));
}

const offsetIndexes = new Map(); // name -> Map id -> char offset in raw latin1 text
const rowByIdMisses = new Map();
function cacheRaw(name, text, bytes) {
  const old = rawTexts.get(name);
  if (old) { rawTexts.delete(name); rawBytes -= old.bytes; }
  rawTexts.set(name, { text, bytes });
  rawBytes += bytes;
  // Raw cap (plain254): 0.75*192MB let a few searches pin 142MB of
  // raw text on top of parsed tables + the 70MB search index
  // (RSS 400-590MB on a 1.5GB shared account). 96MB (plain255,
  // measured: mixed distinct district/search workload 12.1s at
  // 64MB -> 10.8s, RSS unchanged within GC variance) keeps
  // villages+mouzas+primary raw so distinct district pages do
  // not re-gunzip a big table per section.
  const cap = capBytes() === Infinity ? Infinity
    : Math.min(capBytes() * 0.75, 96 * 1024 * 1024);
  for (const [n, e] of rawTexts) {
    if (rawBytes <= cap) break;
    if (n === name) continue;
    rawTexts.delete(n); rawBytes -= e.bytes;
    offsetIndexes.delete(n);
  }
  return text;
}
// Raw table text as latin1, cached LRU (plain250): scanHeaders,
// firstRows, loadRows and rowById share ONE gunzip per big table
// instead of each re-gunzipping villages/mouzas/primary per detail
// section. Bengali bytes never alias the ASCII fields scanned.
function rawText(name) {
  const hit = rawTexts.get(name);
  if (hit) { rawTexts.delete(name); rawTexts.set(name, hit); return hit.text; }
  const raw = readRaw(name);
  return cacheRaw(name, raw.toString('latin1'), raw.length);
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
function extractRows(name, text, ids, hydrate, latin1) {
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
    try { const slice = text.slice(at, end); const row = JSON.parse(latin1 ? Buffer.from(slice, 'latin1').toString('utf8') : slice); if (row.id !== id) return null; rows.push(row); } catch { return null; }
    from = end;
  }
  if (hydrate) hydrate(name, rows);
  return new Map(rows.map(r => [r.id, r]));
}
function loadRows(name, ids, hydrate) {
  const hit = entries.get(name);
  if (hit) {
    const want = new Set(ids), map = new Map();
    for (const row of hit.data) if (want.has(row.id)) map.set(row.id, row);
    return map;
  }
  // Few ids in a big table (detail page, parent name): ids are stored
  // ascending, so gunzip only the compressed prefix that should hold
  // the largest id (Z_SYNC_FLUSH returns the partial output) instead
  // of the whole 40MB villages text for one row. Falls back to the
  // full text below when the estimate misses.
  if (ids.length && ids.length <= 32 && COUNTS[name] && !rawTexts.has(name)) {
    try {
      const buf = readCompressed(name);
      if (buf) {
        const frac = Math.min(1, Math.max(...ids) / COUNTS[name] * 1.2 + 0.03);
        if (frac < 0.95) {
          const text = zlib.gunzipSync(buf.subarray(0, Math.ceil(buf.length * frac)),
            { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1');
          const map = extractRows(name, text, ids, hydrate, true);
          if (map && map.size === new Set(ids).size) return map;
        }
      }
    } catch { /* full path below */ }
  }
  let text;
  try { text = rawText(name); } catch { return null; }
  return extractRows(name, text, ids, hydrate, true);
}

const compressedCache = new Map();
let compressedBytes = 0;
function readCompressed(name) {
  const hit = compressedCache.get(name);
  if (hit) { compressedCache.delete(name); compressedCache.set(name, hit); return hit; }
  if (!fileList) fileList = fs.readdirSync(DATA_DIR);
  const parts = fileList.filter(f => f.startsWith(name + '.json.gz.part')).sort();
  let buf = null;
  if (parts.length) buf = Buffer.concat(parts.map(f => fs.readFileSync(path.join(DATA_DIR, f))));
  else if (fileList.includes(name + '.json.gz')) buf = fs.readFileSync(path.join(DATA_DIR, name + '.json.gz'));
  if (buf && buf.length <= 8 * 1024 * 1024) {
    compressedCache.set(name, buf);
    compressedBytes += buf.length;
    while (compressedBytes > 24 * 1024 * 1024) {
      const k = compressedCache.keys().next().value;
      compressedBytes -= compressedCache.get(k).length;
      compressedCache.delete(k);
    }
  }
  return buf; // null: plain-JSON fallback only
}

// Parsed rows if already cached, without loading (plain250).
function peek(name) {
  const hit = entries.get(name);
  return hit ? hit.data : null;
}

const HEADER_RE = /\{\s*"id": (\d+),([\s\S]*?)"name_bn"/g;
// Parent fields in stored order (FIELD_ORDER in page/handler): one
// optional-group regex captures them directly, replacing a generic
// header capture + per-field regex pass over every row (that pair
// was ~1.4s of a cold district detail).
const PARENT_FIELD_ORDER = ['village_id','city_area_id','municipality_area_id','mouza_id',
 'union_id','union_ids','thana_id','thana_ids','municipality_id','municipality_ids',
 'special_unit_id','upazila_id','upazila_ids','city_corporation_id','district_id',
 'district_ids','division_id','division_ids','postcode_id'];
function headerRegex(only, text) {
  if (!only || !only.size) return null;
  // Field order varies per table (fire_stations puts city_area_id
  // after upazila_id); derive it from the first row's header.
  let fields = null;
  if (text) {
    const end = text.indexOf('"name_bn"');
    if (end !== -1) {
      const seen = [];
      FIELD_RE.lastIndex = 0;
      let f;
      const head = text.slice(0, end);
      // Capture every header field, needed or not: an intervening
      // field the caller does not test (mouza_id in handler.js,
      // whose chain has no mouza link) would otherwise break the
      // optional-group sequence and silently empty every row.
      while ((f = FIELD_RE.exec(head))) if (!seen.includes(f[1])) seen.push(f[1]);
      if (seen.length) fields = seen;
    }
  }
  if (!fields) {
    fields = PARENT_FIELD_ORDER.filter(f => only.has(f));
    if (fields.length !== only.size) return null;
  }
  const re = new RegExp('\\{\\s*"id": (\\d+)' +
    fields.map(f => '(?:,\\s*"' + f + '": (\\d+|null|\\[[^\\]]*\\]))?').join('') +
    '[\\s\\S]*?"name_bn"', 'g');
  return { re, fields, only };
}
function fieldsFromMatch(m, fast) {
  const fields = fast.fields;
  const out = { id: Number(m[1]) };
  for (let i = 0; i < fields.length; i++) {
    if (fast.only && !fast.only.has(fields[i])) continue;
    const v = m[i + 2];
    if (v === undefined) continue;
    out[fields[i]] = v === 'null' ? null
      : v[0] === '[' ? v.slice(1, -1).split(',').map(x => Number(x.trim())).filter(Number.isFinite)
      : Number(v);
  }
  return out;
}
const FIELD_RE = /"(\w+_ids?)": (\d+|null|\[[^\]]*\])/g;
function headerFields(segment, id, only) {
  const fields = { id };
  FIELD_RE.lastIndex = 0;
  let f;
  while ((f = FIELD_RE.exec(segment))) {
    if (only && !only.has(f[1])) continue;
    if (f[2] === 'null') fields[f[1]] = null;
    else if (f[2][0] === '[') fields[f[1]] = f[2].slice(1, -1).split(',').map(x => Number(x.trim())).filter(Number.isFinite);
    else fields[f[1]] = Number(f[2]);
  }
  return fields;
}

// Ids whose parent-field header passes test(fields), without parsing
// the whole table (plain250 ancestor sets): stored rows carry every
// *_id parent field before name_bn, so one regex pass over the raw
// text replaces a full JSON.parse of villages/mouzas/primary/health/
// education. The raw text is NOT retained in the raw cache.
function scanHeaders(name, test, only) {
  if (Array.isArray(only)) only = new Set(only);
  const hit = entries.get(name);
  const out = new Set();
  if (hit) {
    for (const row of hit.data) if (test(row)) out.add(row.id);
    return out;
  }
  let text;
  try { text = rawText(name); } catch { return out; }
  const fast = headerRegex(only, text);
  if (fast) {
    let m, seen = 0;
    while ((m = fast.re.exec(text))) {
      seen++;
      const fields = fieldsFromMatch(m, fast);
      if (test(fields)) out.add(fields.id);
    }
    if (!COUNTS[name] || seen >= COUNTS[name]) return out;
    out.clear(); // stored order differed: generic scan below
  }
  HEADER_RE.lastIndex = 0;
  let m;
  while ((m = HEADER_RE.exec(text))) {
    const fields = headerFields(m[2], Number(m[1]), only);
    if (test(fields)) out.add(fields.id);
  }
  return out;
}

// First `limit` rows (table order) whose header passes test (or all
// rows when test is null), without parsing the whole table
// (plain250): detail related sections show 10 rows with a
// precomputed count, plain/parent-filtered lists show one page —
// neither needs 90,049 parsed villages. Compressed-prefix gunzip
// doubles until enough complete matching rows are in hand; only
// matching rows are JSON.parsed. Tables whose raw text will be
// reused (ancestor scans, parent lookups) gunzip once and cache
// it; one-off sections try a 0.67 compressed prefix first.
// Returns null when extraction is
// not possible (caller falls back to a full load).
function firstRows(name, limit, test, hydrate, only, opts) {
  if (Array.isArray(only)) only = new Set(only);
  if (limit <= 0) return [];
  const hit = entries.get(name);
  if (hit) {
    const rows = [];
    for (const row of hit.data) {
      if (!test || test(row)) { rows.push(row); if (rows.length >= limit) break; }
    }
    return rows;
  }
  const collect = text => {
    const rows = [];
    const fast = test ? headerRegex(only, text) : null;
    const re = fast ? fast.re : HEADER_RE;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const id = Number(m[1]);
      if (test && !test(fast ? fieldsFromMatch(m, fast)
                             : headerFields(m[2], id, only))) continue;
      const at = m.index;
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
      if (end === -1) return { rows, complete: false };
      let row;
      try { row = JSON.parse(Buffer.from(text.slice(at, end), 'latin1').toString('utf8')); } catch { return null; }
      if (row.id !== id) return null;
      rows.push(row);
      if (rows.length >= limit) return { rows, complete: true };
    }
    return { rows, complete: false };
  };
  try {
    const cachedRaw = rawTexts.get(name);
    if (cachedRaw) {
      const got = collect(cachedRaw.text);
      if (!got) return null;
      if (hydrate) hydrate(name, got.rows);
      return got.rows;
    }
    const buf = readCompressed(name);
    if (!buf) {
      const got = collect(fs.readFileSync(path.join(DATA_DIR, name + '.json')).toString('latin1'));
      if (!got) return null;
      if (hydrate) hydrate(name, got.rows);
      return got.rows;
    }
    // Matching rows cluster by parent, usually mid-table: thirds
    // bound the re-inflate waste near 1x a full gunzip, where
    // doubling from 1/8 cost ~1.9x on sparse matches.
    const fracs = test ? (opts && opts.cacheRaw === false ? [0.67, 1] : [1])
      : [Math.min(1, Math.max(0.02, (limit / (COUNTS[name] || limit)) * 3)), 1];
    for (const frac of fracs) {
      const full = frac >= 1;
      const rawBuf = full
        ? zlib.gunzipSync(buf)
        : zlib.gunzipSync(buf.subarray(0, Math.ceil(buf.length * frac)),
            { finishFlush: zlib.constants.Z_SYNC_FLUSH });
      const text = rawBuf.toString('latin1');
      if (full && !(opts && opts.cacheRaw === false)) cacheRaw(name, text, rawBuf.length);
      const got = collect(text);
      if (!got) return null;
      if (got.rows.length >= limit || full) {
        if (hydrate) hydrate(name, got.rows);
        return got.rows;
      }
    }
  } catch { return null; }
}

// One row by id (plain250): first few lookups extract from a
// compressed prefix (loadRows); repeated distinct lookups (detail
// sections naming many mouzas/villages) build an id->offset index
// over the shared raw text once, then each row is one slice+parse
// — no whole-table parse, no per-id re-gunzip.
function rowById(name, id, hydrate) {
  id = Number(id);
  const hit = entries.get(name);
  if (hit) {
    for (const row of hit.data) if (row.id === id) return row;
    return null;
  }
  let index = offsetIndexes.get(name);
  if (!index) {
    const misses = (rowByIdMisses.get(name) || 0) + 1;
    rowByIdMisses.set(name, misses);
    if (misses <= 3 && !rawTexts.has(name)) {
      const map = loadRows(name, [id], hydrate);
      if (map) return map.get(id) || null;
    }
    let text;
    try { text = rawText(name); } catch { return null; }
    index = new Map();
    const re = /\{\s*"id": (\d+),/g;
    let m;
    while ((m = re.exec(text))) index.set(Number(m[1]), m.index);
    if (offsetIndexes.size >= 8) offsetIndexes.delete(offsetIndexes.keys().next().value);
    offsetIndexes.set(name, index);
  }
  const at = index.get(id);
  if (at === undefined) return null;
  const text = rawTexts.get(name) ? rawTexts.get(name).text : rawText(name);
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
  try {
    const row = JSON.parse(Buffer.from(text.slice(at, end), 'latin1').toString('utf8'));
    if (row.id !== id) return null;
    if (hydrate) hydrate(name, [row]);
    return row;
  } catch { return null; }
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
  // Honest accounting (plain250): parsed tables alone understated
  // memory by hundreds of MB — raw texts and the search index
  // (58MB raw) sat outside the old stats while RSS hit 400-518MB.
  let singletonBytes = 0;
  for (const v of singletons.values()) {
    if (v && typeof v === 'object') {
      if (v.fjoinedAll) singletonBytes += v.fjoinedAll.length * 2 + (v.supAll ? v.supAll.length * 2 : 0);
      for (const k of ['ids', 'fOff', 'tableIdx', 'supIdx', 'supOff', 'jOff'])
        if (v[k] && v[k].byteLength) singletonBytes += v[k].byteLength;
    }
  }
  const mb = b => Math.round(b / 104857.6) / 10;
  return {
    tables: entries.size,
    megabytes: mb(totalBytes),
    capMegabytes: capBytes() === Infinity ? null : capBytes() / 1048576,
    rawTables: rawTexts.size,
    rawMegabytes: mb(rawBytes),
    searchIndexMegabytes: mb(singletonBytes),
    totalMegabytes: mb(totalBytes + rawBytes + singletonBytes),
  };
}

module.exports = { load, loadRows, singleton, stats, peek, scanHeaders, firstRows, rowById, COUNTS };
