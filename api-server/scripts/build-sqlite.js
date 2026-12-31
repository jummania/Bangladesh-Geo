'use strict';
// Build api-server/data/geo.sqlite — the read-only runtime database
// (plain257, SQLite only; no legacy bundle/precompute files kept). Canonical data stays data/json/*.json
// (79 tables); this script is the only bridge from canonical JSON +
// build-time precomputes to the runtime file, so a data change is:
//   1. update data/json (+ csv/sql/sitemap as before)
//   2. node api-server/scripts/build-sqlite.js        (tables + meta)
//   3. rebuild precomputes that read through lib/page|handler
//      (search index stays in api-server/data; related counts/first,
//      sort orders, aggregates and analysis payload go to a temp
//      precompute dir, GEO_PRECOMPUTE_DIR or os.tmpdir())
//   4. node api-server/scripts/build-sqlite.js again  (embed fresh
//      precomputes; table rows are rebuilt identically)
//   5. deploy zip (DB + search_index.json.gz + code/static)
//
// Schema: one real table per JSON file, columns in stored key order,
// id INTEGER PRIMARY KEY (stored ids are unique + ascending in all
// 79 files, verified at build). Declared types carry the JS kind:
// INTEGER / REAL / TEXT / BOOLEAN (0/1) / JSON (array/object text).
// Precomputes are normalized lookup tables, not whole-object blobs,
// so a detail page reads one row instead of parsing megabytes:
// _totals, _aggregate_pop, _aggregate_sums, _related_counts,
// _related_first, _sort_orders, _search_fold (folded haystacks of
// the 14 non-place lists, for their per-table ?q= search since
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
const OUT = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(DATA_DIR, 'geo.sqlite');
const TMP = OUT + '.tmp-' + process.pid;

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

function main() {
  const files = fs.readdirSync(JSON_DIR).filter(f => f.endsWith('.json')).sort();
  if (files.length !== 79) throw new Error(`expected 79 JSON tables, found ${files.length}`);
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
    const indexSql = [];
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
      const ins = db.prepare(`INSERT INTO ${q(table)} VALUES (${keys.map(() => '?').join(',')})`);
      for (const r of rows) ins.run(...keys.map((k, i) => encode(kinds[i], r[k])));
      insCount.run(table, rows.length);
      totalRows += rows.length;
      // Proper indexes everywhere a query actually goes (plain258):
      // every stored parent id (ancestor/related/hydrate lookups),
      // partial because most parent fields are null on most rows;
      // and every numeric sort/range/rank column, both directions
      // with id tie-break, so ORDER BY ... LIMIT is an index walk
      // instead of SCAN + TEMP B-TREE over the whole table.
      const NUMERIC_INDEX_FIELDS = new Set(['population','households',
        'formed_year','length_km','height_m','area_ha','established_year',
        'beds','seats','discovery_year','registration_no','application_year',
        'area_acres','teachers','students','lease_value_bdt','opened_year',
        'closed_year','train_count','elevation_m','capacity_mw',
        'certificate_year','altitude_m','postcode']);
      keys.forEach((k, i) => {
        if (k !== 'id' && /_id$/.test(k))
          indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + k)} ON ${q(table)}(${q(k)}) WHERE ${q(k)} IS NOT NULL`);
        if (NUMERIC_INDEX_FIELDS.has(k) && (kinds[i] === 'INTEGER' || kinds[i] === 'REAL' || k === 'postcode')) {
          indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + k)} ON ${q(table)}(${q(k)}) WHERE ${q(k)} IS NOT NULL`);
          indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + k + '_desc')} ON ${q(table)}(${q(k)} DESC,id ASC) WHERE ${q(k)} IS NOT NULL`);
        }
      });
    }
    // Junction tables: entity+level lookups during hydrate/related.
    for (const file of files) {
      const table = file.slice(0, -5);
      if (!/_(divisions|districts|upazilas)$/.test(table) && table !== 'port_rivers') continue;
      const rows = JSON.parse(fs.readFileSync(path.join(JSON_DIR, file), 'utf8'));
      for (const k of Object.keys(rows[0]).filter(k => k !== 'id'))
        indexSql.push(`CREATE INDEX ${q('idx_' + table + '_' + k)} ON ${q(table)}(${q(k)})`);
    }

    // Junction-derived plural parent fields (rivers.district_ids …),
    // indexed so ancestor filters are SQL lookups, not table scans.
    db.exec(`CREATE TABLE _parent_links(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
      field TEXT NOT NULL, value_id INTEGER NOT NULL)`);
    {
      const ins = db.prepare('INSERT INTO _parent_links VALUES (?,?,?,?)');
      const entityTable = sing => sing === 'university' ? 'universities' : sing + 's';
      for (const file of files) {
        const rows = JSON.parse(fs.readFileSync(path.join(JSON_DIR, file), 'utf8'));
        const keys = Object.keys(rows[0]);
        if (keys.length !== 3 || keys[0] !== 'id'
            || !keys[1].endsWith('_id') || !keys[2].endsWith('_id')) continue;
        const sing = keys[1].slice(0, -3);
        const field = keys[2].slice(0, -3) + '_ids';
        for (const r of rows)
          ins.run(entityTable(sing), r[keys[1]], field, r[keys[2]]);
      }
      indexSql.push('CREATE INDEX "idx_parent_links" ON "_parent_links"(table_name,field,value_id,row_id)');
    }

    // ---- precompute lookup tables (normalized, one-row reads) ----
    const totals = computeTotals();
    db.exec(`CREATE TABLE _totals(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
      population INTEGER, households INTEGER, population_male INTEGER,
      population_female INTEGER, population_hijra INTEGER,
      PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
    {
      const ins = db.prepare('INSERT INTO _totals VALUES (?,?,?,?,?,?,?)');
      for (const [k, v] of Object.entries(totals)) {
        const at = k.lastIndexOf(':');
        ins.run(k.slice(0, at), Number(k.slice(at + 1)), v[0], v[1], v[2], v[3], v[4]);
      }
    }
    const aggregates = readArtifact('aggregates');
    db.exec(`CREATE TABLE _aggregate_pop(mouza_id INTEGER PRIMARY KEY,
        population INTEGER, households INTEGER, population_male INTEGER,
        population_female INTEGER, population_hijra INTEGER);
      CREATE TABLE _aggregate_sums(table_name TEXT NOT NULL, row_id INTEGER NOT NULL,
        value_json TEXT NOT NULL, PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
    if (aggregates) {
      const insPop = db.prepare('INSERT INTO _aggregate_pop VALUES (?,?,?,?,?,?)');
      for (const [id, v] of Object.entries(aggregates.pop || {}))
        insPop.run(Number(id), v[0], v[1], v[2], v[3], v[4]);
      const insSum = db.prepare('INSERT INTO _aggregate_sums VALUES (?,?,?)');
      for (const [k, v] of Object.entries(aggregates.sums || {})) {
        const at = k.lastIndexOf(':');
        insSum.run(k.slice(0, at), Number(k.slice(at + 1)), JSON.stringify(v));
      }
    }
    const relatedCounts = readArtifact('related_counts');
    db.exec(`CREATE TABLE _related_counts(field TEXT NOT NULL, parent_id INTEGER NOT NULL,
      table_name TEXT NOT NULL, row_count INTEGER NOT NULL,
      PRIMARY KEY(field,parent_id,table_name)) WITHOUT ROWID`);
    if (relatedCounts) {
      const ins = db.prepare('INSERT INTO _related_counts VALUES (?,?,?,?)');
      for (const [field, byParent] of Object.entries(relatedCounts.counts || {}))
        for (const [parentId, byTable] of Object.entries(byParent))
          for (const [t, n] of Object.entries(byTable))
            ins.run(field, Number(parentId), t, n);
    }
    const relatedFirst = readArtifact('related_first');
    db.exec(`CREATE TABLE _related_first(field TEXT NOT NULL, parent_id INTEGER NOT NULL,
      table_name TEXT NOT NULL, ids_json TEXT NOT NULL,
      PRIMARY KEY(field,parent_id,table_name)) WITHOUT ROWID`);
    if (relatedFirst) {
      const ins = db.prepare('INSERT INTO _related_first VALUES (?,?,?,?)');
      for (const [field, byParent] of Object.entries(relatedFirst.first || {}))
        for (const [parentId, byTable] of Object.entries(byParent))
          for (const [t, ids] of Object.entries(byTable))
            ins.run(field, Number(parentId), t, JSON.stringify(ids));
    }
    const sortOrders = readArtifact('sort_orders');
    db.exec(`CREATE TABLE _sort_orders(kind TEXT NOT NULL, table_name TEXT NOT NULL,
      field TEXT NOT NULL, direction TEXT NOT NULL, ids_json TEXT NOT NULL,
      PRIMARY KEY(kind,table_name,field,direction)) WITHOUT ROWID`);
    if (sortOrders) {
      const ins = db.prepare('INSERT INTO _sort_orders VALUES (?,?,?,?,?)');
      for (const [kind, byTable] of [['page', sortOrders.orders], ['api', sortOrders.apiOrders]])
        for (const [t, byField] of Object.entries(byTable || {}))
          for (const [field, byDir] of Object.entries(byField))
            for (const [dir, ids] of Object.entries(byDir))
              ins.run(kind, t, field, dir, JSON.stringify(ids));
    }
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
    db.exec('COMMIT');
    // Folded search haystacks for the 14 lists outside global
    // place search (plain259): their per-table ?q= candidate scan
    // instr()s this blob instead of folding 65k names in JS per
    // query (~1.9s). Built through lib/handler's own searchEntry
    // on the just-committed tables, so it cannot drift from the
    // scoring logic; exact-term matching stays on the raw columns.
    process.env.GEO_SQLITE_PATH = TMP;
    const handler = require('../lib/handler');
    db.exec(`CREATE TABLE _search_fold(table_name TEXT NOT NULL,
      row_id INTEGER NOT NULL, fjoined TEXT NOT NULL,
      PRIMARY KEY(table_name,row_id)) WITHOUT ROWID`);
    {
      const ins = db.prepare('INSERT INTO _search_fold VALUES (?,?,?)');
      let foldRows = 0;
      db.exec('BEGIN');
      for (const [table, cfg] of Object.entries(handler._TABLES)) {
        if (handler._PLACE_TABLES.has(table)) continue;
        if (/-(divisions|districts|upazilas)$/.test(table) || table === 'port-rivers') continue;
        for (const row of handler._load(cfg.file)) {
          ins.run(cfg.file, row.id, handler._searchEntry(row).fjoined);
          foldRows++;
        }
      }
      db.exec('COMMIT');
      console.log(`_search_fold: ${foldRows} rows`);
    }
    const seenIdx=new Set();
    for (const sql of indexSql) { const n=sql.match(/CREATE INDEX "([^"]+)"/)[1]; if (seenIdx.has(n)) continue; seenIdx.add(n); db.exec(sql); }
    db.exec('ANALYZE; PRAGMA user_version=2; VACUUM;');
    const integrity = db.prepare('PRAGMA integrity_check').get();
    if (!integrity || Object.values(integrity)[0] !== 'ok')
      throw new Error('integrity_check failed: ' + JSON.stringify(integrity));
  } catch (e) {
    db.close();
    fs.rmSync(TMP, { force: true });
    throw e;
  }
  db.close();
  fs.renameSync(TMP, OUT);
  const bytes = fs.statSync(OUT).size;
  console.log(`geo.sqlite: 79 tables, ${totalRows} rows, ${(bytes / 1048576).toFixed(1)}MB -> ${OUT}`);
}
main();
