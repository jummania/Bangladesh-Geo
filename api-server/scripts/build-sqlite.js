'use strict';
// Build api-server/data/geo.sqlite — the read-only runtime database
// (plain257, SQLite only; no legacy bundle/precompute files kept). Canonical data stays data/json/*.json
// (68 tables); this script is the only bridge from canonical JSON +
// build-time precomputes to the runtime file, so a data change is:
//   1. update data/json (+ csv/sql/sitemap as before)
//   2. node api-server/scripts/build-sqlite.js --base   (data tables
//      + totals only, no indexes/precomputes: the fresh DB the
//      precompute builders read through lib/page|handler)
//   3. rebuild precomputes (search index stays in api-server/data;
//      related counts/first, sort orders, aggregates and analysis
//      payload go to a temp precompute dir, GEO_PRECOMPUTE_DIR or
//      os.tmpdir())
//   4. node api-server/scripts/build-sqlite.js --finalize
//      (embed fresh precomputes + search fold + indexes into the
//      base DB in place; data tables are NOT rebuilt a second time)
//   5. deploy zip (DB + search_index.json.gz + code/static)
// Plain `node build-sqlite.js [out]` still does the whole build in
// one run (base + embed), byte-identical to base+finalize.
//
// Schema: one real table per JSON file, columns in stored key order,
// id INTEGER PRIMARY KEY (stored ids are unique + ascending in all
// 68 files, verified at build). Declared types carry the JS kind:
// INTEGER / REAL / TEXT / BOOLEAN (0/1) / JSON (array/object text).
// Precomputes are normalized lookup tables, not whole-object blobs,
// so a detail page reads one row instead of parsing megabytes:
// _totals, _aggregate_pop, _aggregate_sums,
// _sort_orders (one asc copy), _search_fold (folded haystacks of
// the 11 non-place lists, for their per-table ?q= search since
// global search went place-only, plain259); analysis payload + counts + source
// hash live in _geo_meta / _geo_counts.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..', '..');
const JSON_DIR = path.join(ROOT, 'data', 'json');
const DATA_DIR = path.join(__dirname, '..', 'data');
const PRECOMPUTE_DIR = process.env.GEO_PRECOMPUTE_DIR
  || path.join(require('os').tmpdir(), 'bangladesh-geo-precomputes');
const MODE = process.argv[2] === '--base' ? 'base'
  : process.argv[2] === '--finalize' ? 'finalize' : 'full';
const OUT = MODE === 'full' && process.argv[2]
  ? path.resolve(process.argv[2]) : path.join(DATA_DIR, 'geo.sqlite');
const BASE = MODE === 'full' ? null
  : path.resolve(process.argv[3] || path.join(DATA_DIR, 'geo.sqlite.base'));
const TMP = MODE === 'finalize' ? BASE
  : (MODE === 'base' ? BASE : OUT) + '.tmp-' + process.pid;

const q = id => '"' + String(id).replace(/"/g, '""') + '"';
const sha = crypto.createHash('sha256');

function readArtifact(name) {
  const gz = path.join(PRECOMPUTE_DIR, name + '.json.gz');
  const plain = path.join(PRECOMPUTE_DIR, name + '.json');
  let raw = null;
  if (fs.existsSync(gz)) raw = zlib.gunzipSync(fs.readFileSync(gz));
  else if (fs.existsSync(plain)) raw = fs.readFileSync(plain);
  if (!raw) return null;
  sha.update(name); sha.update(raw);
  return JSON.parse(raw.toString('utf8'));
}

function columnKind(rows, key) {
  let kind = null;
  for (const r of rows) {
    const v = r[key];
    if (v === null) continue;
    const k = Array.isArray(v) || typeof v === 'object' ? 'JSON'
      : typeof v === 'boolean' ? 'BOOLEAN'
      : typeof v === 'number' ? (Number.isInteger(v) ? 'INTEGER' : 'REAL')
      : 'TEXT';
    if (!kind) kind = k;
    else if (kind !== k) {
      if ((kind === 'INTEGER' && k === 'REAL') || (kind === 'REAL' && k === 'INTEGER')) kind = 'REAL';
      else throw new Error(`mixed types ${key}: ${kind} vs ${k}`);
    }
  }
  return kind || 'TEXT'; // all-null column: type unknown, nulls preserved
}
const encode = (kind, v) => v === null ? null
  : kind === 'JSON' ? JSON.stringify(v)
  : kind === 'BOOLEAN' ? (v ? 1 : 0)
  : v;

// Multi-row VALUES inserts (build speed): one JS->SQLite call per
// chunk instead of per row. Row order is unchanged, so the built
// file is byte-identical to per-row inserts.
function insertBatch(db, table, values) {
  if (!values.length) return;
  const ncols = values[0].length;
  const chunk = Math.max(1, Math.floor(30000 / ncols));
  const tuple = '(' + Array(ncols).fill('?').join(',') + ')';
  for (let i = 0; i < values.length; i += chunk) {
    const part = values.slice(i, i + chunk);
    db.prepare(`INSERT INTO ${q(table)} VALUES ${part.map(() => tuple).join(',')}`)
      .run(...part.flat());
  }
}

// Census totals per parent, computed from canonical JSON (no
// totals artifact file kept): villages/city areas/municipality
// areas summed up their smallest-parent chains, special-unit
// villages through their special unit's upazila.
function computeTotals() {
  const read = t => JSON.parse(fs.readFileSync(path.join(JSON_DIR, t + '.json'), 'utf8'));
  const byId = rows => new Map(rows.map(r => [r.id, r]));
  const unions = byId(read('unions')), upazilas = byId(read('upazilas')),
    districts = byId(read('districts')), municipalities = byId(read('municipalities')),
    cityCorporations = byId(read('city_corporations')),
    specialUnits = byId(read('special_units'));
  const out = {};
  const fields = ['population', 'households', 'population_male',
    'population_female', 'population_hijra'];
  const add = (table, id, r) => {
    if (id == null) return;
    const o = out[table + ':' + id] || (out[table + ':' + id] = [0, 0, 0, 0, 0]);
    fields.forEach((f, i) => { o[i] += Number(r[f]) || 0; });
  };
  const chainUpazila = (id, r) => {
    if (id == null) return;
    add('upazilas', id, r);
    const d = upazilas.get(id).district_id;
    add('districts', d, r);
    add('divisions', districts.get(d).division_id, r);
  };
  for (const r of read('villages')) {
    if (r.union_id != null) {
      add('unions', r.union_id, r);
      chainUpazila(unions.get(r.union_id).upazila_id, r);
    }
    if (r.special_unit_id != null) {
      add('special-units', r.special_unit_id, r);
      chainUpazila(specialUnits.get(r.special_unit_id).upazila_id, r);
    }
  }
  for (const r of read('city_areas')) {
    add('city-corporations', r.city_corporation_id, r);
    const d = cityCorporations.get(r.city_corporation_id).district_id;
    add('districts', d, r);
    add('divisions', districts.get(d).division_id, r);
  }
  for (const r of read('municipality_areas')) {
    add('municipalities', r.municipality_id, r);
    chainUpazila(municipalities.get(r.municipality_id).upazila_id, r);
  }
  sha.update('totals');
  sha.update(JSON.stringify(Object.entries(out).sort()));
  return out;
}

// Common village names for /analysis, computed once here with the
// exact JS trim/tie semantics the page used, instead of scanning
// 90,049 villages in Node on the first analysis request.
function computeCommonNames() {
  const read = t => JSON.parse(fs.readFileSync(path.join(JSON_DIR, t + '.json'), 'utf8'));
  const upaDist = {}, unionUpa = {}, specUpa = {};
  for (const u of read('upazilas')) upaDist[u.id] = u.district_id;
  for (const u of read('unions')) unionUpa[u.id] = u.upazila_id;
  for (const u of read('special_units')) specUpa[u.id] = u.upazila_id;
  const counts = {}, districtsOf = {};
  for (const v of read('villages')) {
    const name = (v.name_bn || '').trim(); if (!name) continue;
    counts[name] = (counts[name] || 0) + 1;
    (districtsOf[name] = districtsOf[name] || new Set())
      .add(upaDist[unionUpa[v.union_id] || specUpa[v.special_unit_id]]);
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 20)
    .map(([name, n]) => ({ name, villages: n, districts: districtsOf[name].size }));
  sha.update('common_names'); sha.update(JSON.stringify(top));
  return top;
}

// Proper indexes everywhere a query actually goes (plain258):
// every stored parent id (ancestor/related/hydrate lookups),
// partial because most parent fields are null on most rows;
// and every numeric sort/range/rank column, both directions
// with id tie-break, so ORDER BY ... LIMIT is an index walk
// instead of SCAN + TEMP B-TREE over the whole table. The list
// is derived from the built schema, in the original creation
// order, so full and base+finalize produce the same file.
const NUMERIC_INDEX_FIELDS = new Set(['population', 'households',
  'formed_year', 'length_km', 'height_m', 'area_ha', 'established_year',
  'discovery_year', 'registration_no', 'application_year',
  'area_acres', 'opened_year', 'closed_year', 'elevation_m',
  'certificate_year', 'altitude_m', 'postcode']);
function createIndexes(db, files) {
  const indexSql = [];
  for (const file of files) {
    const table = file.slice(0, -5);
    const cols = db.prepare(`PRAGMA table_info(${q(table)})`).all();
    for (const c of cols) {
      if (c.name !== 'id' && /_id$/.test(c.name))
        indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + c.name)} ON ${q(table)}(${q(c.name)}) WHERE ${q(c.name)} IS NOT NULL`);
      if (NUMERIC_INDEX_FIELDS.has(c.name)
          && (c.type === 'INTEGER' || c.type === 'REAL' || c.name === 'postcode')) {
        indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + c.name)} ON ${q(table)}(${q(c.name)}) WHERE ${q(c.name)} IS NOT NULL`);
        indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + c.name + '_desc')} ON ${q(table)}(${q(c.name)} DESC,id ASC) WHERE ${q(c.name)} IS NOT NULL`);
      }
    }
  }
  // Junction tables: entity+level lookups during hydrate/related.
  for (const file of files) {
    const table = file.slice(0, -5);
    if (!/_(divisions|districts|upazilas)$/.test(table) && table !== 'port_rivers') continue;
    const cols = db.prepare(`PRAGMA table_info(${q(table)})`).all();
    for (const c of cols.filter(c => c.name !== 'id'))
      indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + c.name)} ON ${q(table)}(${q(c.name)})`);
  }
  indexSql.push('CREATE INDEX "idx_parent_links" ON "_parent_links"(table_name,field,value_id,row_id)');
  // Derived population/households rank, range and sort read
  // _totals/_aggregate_pop by value, not by row: index both.
  indexSql.push('CREATE INDEX "idx_totals_population" ON "_totals"(table_name,population)');
  indexSql.push('CREATE INDEX "idx_totals_population_desc" ON "_totals"(table_name,population DESC,row_id ASC)');
  indexSql.push('CREATE INDEX "idx_totals_households" ON "_totals"(table_name,households)');
  indexSql.push('CREATE INDEX "idx_totals_households_desc" ON "_totals"(table_name,households DESC,row_id ASC)');
  indexSql.push('CREATE INDEX "idx_aggregate_pop_population" ON "_aggregate_pop"(population)');
  indexSql.push('CREATE INDEX "idx_aggregate_pop_population_desc" ON "_aggregate_pop"(population DESC,mouza_id ASC)');
  indexSql.push('CREATE INDEX "idx_aggregate_pop_households" ON "_aggregate_pop"(households)');
  indexSql.push('CREATE INDEX "idx_aggregate_pop_households_desc" ON "_aggregate_pop"(households DESC,mouza_id ASC)');
  // Reverse parent-link lookup (row -> its plural parents).
  indexSql.push('CREATE INDEX "idx_parent_links_row" ON "_parent_links"(table_name,row_id,field,value_id)');
  const existing = new Set(db.prepare(
    "SELECT name FROM sqlite_master WHERE type='index'").all().map(r => r.name));
  const seenIdx = new Set();
  for (const sql of indexSql) {
    const n = sql.match(/CREATE INDEX "([^"]+)"/)[1];
    if (seenIdx.has(n) || existing.has(n)) continue;
    seenIdx.add(n); db.exec(sql);
  }
}

function createPrecomputeTables(db) {
  db.exec(`CREATE TABLE _aggregate_pop(mouza_id INTEGER PRIMARY KEY,
        population INTEGER, households INTEGER, population_male INTEGER,
        population_female INTEGER, population_hijra INTEGER);
    CREATE TABLE _aggregate_sums(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
        value_json TEXT NOT NULL, PRIMARY KEY(table_name,row_id)) WITHOUT ROWID;
    CREATE TABLE _sort_orders(table_name TEXT NOT NULL,
      field TEXT NOT NULL, ids_json TEXT NOT NULL,
      null_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(table_name,field)) WITHOUT ROWID`);
}

// Embed the temp-dir precompute artifacts + meta. Caller has
// already fed sha the JSON files and totals, in that order.
function embedPrecomputes(db, files, totalRows) {
  const aggregates = readArtifact('aggregates');
  if (aggregates) {
    insertBatch(db, '_aggregate_pop', Object.entries(aggregates.pop || {})
      .map(([id, v]) => [Number(id), v[0], v[1], v[2], v[3], v[4]]));
    insertBatch(db, '_aggregate_sums', Object.entries(aggregates.sums || {})
      .map(([k, v]) => {
        const at = k.lastIndexOf(':');
        return [k.slice(0, at), Number(k.slice(at + 1)), JSON.stringify(v)];
      }));
  }
  const sortOrders = readArtifact('sort_orders');
  if (sortOrders) {
    const values = [];
    for (const [t, byField] of Object.entries(sortOrders.orders || {}))
      for (const [field, v] of Object.entries(byField))
        values.push([t, field, JSON.stringify(v.ids), v.nullCount || 0]);
    insertBatch(db, '_sort_orders', values);
  }
  const analysis = readArtifact('analysis_payload');
  const analysisPage = readArtifact('analysis_page');
  const insMeta = db.prepare('INSERT INTO _geo_meta VALUES (?,?)');
  if (analysis) insMeta.run('analysis_payload', JSON.stringify(analysis));
  if (analysisPage) insMeta.run('analysis_page', JSON.stringify(analysisPage));
  insMeta.run('common_names', JSON.stringify(computeCommonNames()));
  insMeta.run('schema_version', '2');
  insMeta.run('tables', String(files.length));
  insMeta.run('rows', String(totalRows));
  insMeta.run('source_sha256', sha.digest('hex'));
}

// Folded search haystacks for the lists outside global place
// search (plain259): their per-table ?q= candidate scan instr()s
// this blob instead of folding 65k names in JS per query (~1.9s).
// Built through lib/handler's own searchEntry on the committed
// tables, so it cannot drift from the matching logic; exact-term
// matching stays on the raw columns.
function buildSearchFold(db, dbPath, createTable) {
  process.env.GEO_SQLITE_PATH = dbPath;
  const handler = require('../lib/handler');
  if (createTable) db.exec(`CREATE TABLE _search_fold(table_name TEXT NOT NULL,
      row_id INTEGER NOT NULL, fjoined TEXT NOT NULL,
      PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
  let foldRows = 0;
  db.exec('BEGIN');
  if (!createTable) db.exec('DELETE FROM _search_fold');
  for (const [table, cfg] of Object.entries(handler._TABLES)) {
    if (handler._PLACE_TABLES.has(table)) continue;
    if (/-(divisions|districts|upazilas)$/.test(table) || table === 'port-rivers') continue;
    const values = handler._load(cfg.file)
      .map(row => {
        // Category labels are matched by category id at query time
        // (data-store searchIds), never copied into every haystack.
        const copy = { ...row };
        for (const k of Object.keys(copy))
          if (k.endsWith('_category_id')) delete copy[k];
        for (const f of ['type','type_bn','type_en','category','university_type',
          'primary_type','medical_type','nature_kind','forest_type','status'])
          delete copy[f];
        return [cfg.file, row.id, handler._searchEntry(copy).fjoined];
      });
    insertBatch(db, '_search_fold', values);
    foldRows += values.length;
  }
  db.exec('COMMIT');
  console.log(`_search_fold: ${foldRows} rows`);
}

function finishDb(db, files) {
  createIndexes(db, files);
  db.exec('ANALYZE; PRAGMA user_version=2; VACUUM;');
  const integrity = db.prepare('PRAGMA integrity_check').get();
  if (!integrity || Object.values(integrity)[0] !== 'ok')
    throw new Error('integrity_check failed: ' + JSON.stringify(integrity));
}

function jsonFiles() {
  const files = fs.readdirSync(JSON_DIR).filter(f => f.endsWith('.json')).sort();
  if (files.length !== 68) throw new Error(`expected 68 JSON tables, found ${files.length}`);
  return files;
}

function finalizeMain() {
  const files = jsonFiles();
  const db = new DatabaseSync(BASE);
  let totalRows = 0;
  try {
    db.exec(`PRAGMA journal_mode=DELETE; PRAGMA synchronous=OFF;
      PRAGMA temp_store=MEMORY; PRAGMA cache_size=-65536;`);
    totalRows = db.prepare('SELECT COALESCE(SUM(row_count),0) s FROM _geo_counts').get().s;
    // Recompute the source hash exactly as the full build feeds
    // it: JSON files, totals, artifacts, common names.
    for (const file of files) {
      sha.update(file);
      sha.update(fs.readFileSync(path.join(JSON_DIR, file)));
    }
    const totals = {};
    for (const r of db.prepare('SELECT * FROM _totals').all())
      totals[r.table_name + ':' + r.row_id] = [r.population, r.households,
        r.population_male, r.population_female, r.population_hijra];
    sha.update('totals');
    sha.update(JSON.stringify(Object.entries(totals).sort()));
    db.exec('BEGIN');
    // Idempotent re-finalize: clear any previous embed first.
    db.exec(`DELETE FROM _aggregate_pop; DELETE FROM _aggregate_sums;
      DELETE FROM _sort_orders; DELETE FROM _geo_meta;`);
    embedPrecomputes(db, files, totalRows);
    db.exec('COMMIT');
    buildSearchFold(db, BASE, false);
    finishDb(db, files);
  } catch (e) {
    db.close();
    throw e;
  }
  db.close();
  fs.renameSync(BASE, OUT);
  const bytes = fs.statSync(OUT).size;
  console.log(`geo.sqlite: ${files.length} tables, ${totalRows} rows, ${(bytes / 1048576).toFixed(1)}MB -> ${OUT}`);
}

function main() {
  if (MODE === 'finalize') return finalizeMain();
  const files = jsonFiles();
  fs.rmSync(TMP, { force: true });
  const db = new DatabaseSync(TMP);
  let totalRows = 0;
  try {
    db.exec(`PRAGMA page_size=4096; PRAGMA encoding='UTF-8';
      PRAGMA journal_mode=DELETE; PRAGMA synchronous=OFF;
      PRAGMA temp_store=MEMORY; PRAGMA cache_size=-65536;`);
    db.exec(`CREATE TABLE _geo_meta(key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE _geo_counts(table_name TEXT PRIMARY KEY, row_count INTEGER NOT NULL);`);
    const insCount = db.prepare('INSERT INTO _geo_counts VALUES (?,?)');
    const junctionRows = {}; // parsed once, reused below
    db.exec('BEGIN');
    for (const file of files) {
      const table = file.slice(0, -5);
      const raw = fs.readFileSync(path.join(JSON_DIR, file));
      sha.update(file); sha.update(raw);
      const rows = JSON.parse(raw.toString('utf8'));
      if (!Array.isArray(rows) || !rows.length) throw new Error(`${file}: not a non-empty array`);
      const keys = Object.keys(rows[0]);
      const keySet = keys.join('\0');
      let prevId = -Infinity;
      for (const r of rows) {
        if (Object.keys(r).join('\0') !== keySet)
          throw new Error(`${file}: row id=${r.id} key set/order differs`);
        if (!Number.isInteger(r.id) || r.id <= prevId)
          throw new Error(`${file}: ids not unique ascending at ${r.id}`);
        prevId = r.id;
      }
      const kinds = keys.map(k => columnKind(rows, k));
      const cols = keys.map((k, i) =>
        `${q(k)} ${kinds[i]}${k === 'id' ? ' PRIMARY KEY' : ''}`).join(',');
      db.exec(`CREATE TABLE ${q(table)}(${cols})`);
      insertBatch(db, table,
        rows.map(r => keys.map((k, i) => encode(kinds[i], r[k]))));
      insCount.run(table, rows.length);
      totalRows += rows.length;
      if (keys.length === 3 && keys[0] === 'id'
          && keys[1].endsWith('_id') && keys[2].endsWith('_id'))
        junctionRows[file] = rows;
    }
    // Junction-derived plural parent fields (tourist_places.district_ids …),
    // indexed so ancestor filters are SQL lookups, not table scans.
    db.exec(`CREATE TABLE _parent_links(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
      field TEXT NOT NULL, value_id INTEGER NOT NULL)`);
    {
      const values = [];
      for (const file of files) {
        const rows = junctionRows[file];
        if (!rows) continue;
        const keys = Object.keys(rows[0]);
        const sing = keys[1].slice(0, -3);
        const field = keys[2].slice(0, -3) + '_ids';
        for (const r of rows) values.push([sing + 's', r[keys[1]], field, r[keys[2]]]);
      }
      insertBatch(db, '_parent_links', values);
    }
    // ---- precompute lookup tables (normalized, one-row reads) ----
    const totals = computeTotals();
    db.exec(`CREATE TABLE _totals(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
      population INTEGER, households INTEGER, population_male INTEGER,
      population_female INTEGER, population_hijra INTEGER,
      PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
    insertBatch(db, '_totals', Object.entries(totals).map(([k, v]) => {
      const at = k.lastIndexOf(':');
      return [k.slice(0, at), Number(k.slice(at + 1)), v[0], v[1], v[2], v[3], v[4]];
    }));
    createPrecomputeTables(db);
    if (MODE === 'full') embedPrecomputes(db, files, totalRows);
    if (MODE === 'base') {
      // Empty _search_fold in the same schema position the full
      // build creates it; finalize fills it. Inside this
      // transaction, so the file change counter matches the
      // full build's and base+finalize is byte-identical.
      db.exec(`CREATE TABLE _search_fold(table_name TEXT NOT NULL,
      row_id INTEGER NOT NULL, fjoined TEXT NOT NULL,
      PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
    }
    db.exec('COMMIT');
    if (MODE !== 'base') {
      buildSearchFold(db, TMP, true);
      finishDb(db, files);
    }
  } catch (e) {
    db.close();
    fs.rmSync(TMP, { force: true });
    throw e;
  }
  db.close();
  const dest = MODE === 'base' ? BASE : OUT;
  fs.renameSync(TMP, dest);
  const bytes = fs.statSync(dest).size;
  console.log(`${MODE === 'base' ? 'geo.sqlite.base' : 'geo.sqlite'}: ${files.length} tables, ${totalRows} rows, ${(bytes / 1048576).toFixed(1)}MB -> ${dest}`);
}
main();
