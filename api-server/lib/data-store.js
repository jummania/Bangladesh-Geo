'use strict';
// Read-only SQLite data layer (plain257). Runtime tables live in
// data/geo.sqlite (scripts/build-sqlite.js from canonical
// data/json + precomputes); Node reads only the pages a query
// touches instead of gunzipping/parsing whole JSON tables into a
// parsed cache. Search keeps its precomputed binary index file.
// The DB is binary, so it travels in the deploy zip, not through
// the GitHub connector: extract the zip before/with pulling code.
// A missing or corrupt DB is an error, never silently masked.
// No auto-retry anywhere.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = process.env.GEO_SQLITE_PATH || path.join(DATA_DIR, 'geo.sqlite');

let db = null;
const schemaCache = new Map(); // table -> [{name,type}]
const stmtCache = new Map();
const smallCache = new Map(); // load() cache, small tables only
let smallRows = 0;
const singletons = new Map();

function open() {
  if (db) return db;
  const { DatabaseSync } = require('node:sqlite');
  db = new DatabaseSync(DB_PATH, { readOnly: true });
  db.exec('PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; PRAGMA cache_size=-8192;');
  return db;
}
const q = id => '"' + String(id).replace(/"/g, '""') + '"';
function stmt(sql) {
  let s = stmtCache.get(sql);
  if (!s) {
    if (stmtCache.size >= 256) stmtCache.delete(stmtCache.keys().next().value);
    s = open().prepare(sql);
    stmtCache.set(sql, s);
  }
  return s;
}
function schema(table) {
  let cols = schemaCache.get(table);
  if (!cols) {
    cols = open().prepare(`PRAGMA table_info(${q(table)})`).all()
      .map(c => ({ name: c.name, type: c.type }));
    if (!cols.length) throw new Error('unknown data table: ' + table);
    schemaCache.set(table, cols);
  }
  return cols;
}
// Categories lookup (2027-01-01): repeated labels stored once in
// categories; rows carry <field>_category_id only. Hydrate the old
// label fields back here so API/UI/filter/search are unchanged.
let catCache=null;
function categories(){
  if(catCache)return catCache;
  catCache={byId:new Map(),byScopeField:new Map()};
  try{
    for(const c of open().prepare('SELECT * FROM categories').all()){
      catCache.byId.set(c.id,c);
      const k=c.scope+'\0'+c.field;
      if(!catCache.byScopeField.has(k))catCache.byScopeField.set(k,[]);
      catCache.byScopeField.get(k).push(c);
    }
  }catch{/* DB before categories */}
  return catCache;
}
const PAIRED={'health_facilities.type':c=>({type:c.name_en,type_bn:c.name_bn}),
 'bank_branches.bank':c=>({bank_en:c.name_en,bank_code:c.code}),
 'city_areas.thana':c=>({thana_bn:c.name_bn,thana_en:c.name_en})};
function hydrateCategories(table,out){
  const cats=categories();
  for(const k of Object.keys(out)){
    if(!k.endsWith('_category_id'))continue;
    const field=k.slice(0,-12), c=cats.byId.get(out[k]);
    const paired=PAIRED[table+'.'+field];
    if(paired)Object.assign(out,c?paired(c):{});
    else out[field]=c?c.slug:null;
    if(paired&&!c)for(const f of Object.keys(paired({})))out[f]=null;
  }
}
function convert(table, raw) {
  const out = {};
  for (const c of schema(table)) {
    let v = raw[c.name];
    if (v !== null && v !== undefined) {
      if (c.type === 'BOOLEAN') v = !!v;
      else if (c.type === 'JSON') v = JSON.parse(v);
      else if (typeof v === 'bigint') v = Number(v);
    }
    out[c.name] = v === undefined ? null : v;
  }
  if(table!=='categories')hydrateCategories(table,out);
  return out;
}

const META_TABLES = new Set(['totals', 'aggregates']);
function loadMetaObject(name) {
  if (name === 'totals') {
    const out = {};
    for (const r of stmt('SELECT * FROM _totals').all())
      out[r.table_name + ':' + r.row_id] = [r.population, r.households,
        r.population_male, r.population_female, r.population_hijra];
    return out;
  }
  if (name === 'aggregates') {
    const pop = {}, sums = {};
    for (const r of stmt('SELECT * FROM _aggregate_pop').all())
      pop[r.mouza_id] = [r.population, r.households, r.population_male,
        r.population_female, r.population_hijra];
    for (const r of stmt('SELECT * FROM _aggregate_sums').all())
      sums[r.table_name + ':' + r.row_id] = JSON.parse(r.value_json);
    return { v: 1, pop, sums };
  }
  return null;
}

function load(name, hydrate) {
  if (META_TABLES.has(name)) return loadMetaObject(name);
  const hit = smallCache.get(name);
  if (hit) return hit;
  const rows = stmt(`SELECT * FROM ${q(name)} ORDER BY id`).all()
    .map(r => convert(name, r));
  if (hydrate) hydrate(name, rows);
  // Cache only small tables (hydrate recurses into districts /
  // upazilas / postcodes / junctions on every subset load). Big
  // tables are returned fresh and freed — SQLite re-reads pages.
  if (rows.length <= 2500 && smallRows + rows.length <= 30000) {
    smallCache.set(name, rows);
    smallRows += rows.length;
  }
  return rows;
}

function loadRows(name, ids, hydrate) {
  const want = [...new Set(ids.map(Number).filter(Number.isFinite))];
  const rows = [];
  for (let i = 0; i < want.length; i += 500) {
    const chunk = want.slice(i, i + 500);
    const got = open().prepare(
      `SELECT * FROM ${q(name)} WHERE id IN (${chunk.map(() => '?').join(',')}) ORDER BY id`
    ).all(...chunk);
    for (const r of got) rows.push(convert(name, r));
  }
  rows.sort((a, b) => a.id - b.id);
  if (hydrate && rows.length) hydrate(name, rows);
  return new Map(rows.map(r => [r.id, r]));
}

function rowById(name, id, hydrate) {
  const raw = stmt(`SELECT * FROM ${q(name)} WHERE id=?`).get(Number(id));
  if (!raw) return null;
  const row = convert(name, raw);
  if (hydrate) hydrate(name, [row]);
  return row;
}

// Ids whose stored parent fields pass test(fields). Fields that are
// not stored columns stay undefined, exactly as the old raw-header
// scan behaved (derived district_id/division_id are not invented).
function scanHeaders(name, test, only) {
  const stored = new Set(schema(name).map(c => c.name));
  const cols = ['id', ...[...(only || [])].filter(f => f !== 'id' && stored.has(f))];
  const out = new Set();
  for (const raw of stmt(`SELECT ${cols.map(q).join(',')} FROM ${q(name)} ORDER BY id`).iterate()) {
    const fields = {};
    for (const c of cols) fields[c] = typeof raw[c] === 'bigint' ? Number(raw[c]) : raw[c];
    if (test(fields)) out.add(fields.id);
  }
  return out;
}

function firstRows(name, limit, test, hydrate, only) {
  if (limit <= 0) return [];
  if (!test) {
    const rows = stmt(`SELECT * FROM ${q(name)} ORDER BY id LIMIT ?`).all(limit)
      .map(r => convert(name, r));
    if (hydrate && rows.length) hydrate(name, rows);
    return rows;
  }
  const stored = new Set(schema(name).map(c => c.name));
  const cols = ['id', ...[...(only || [])].filter(f => f !== 'id' && stored.has(f))];
  const ids = [];
  for (const raw of stmt(`SELECT ${cols.map(q).join(',')} FROM ${q(name)} ORDER BY id`).iterate()) {
    const fields = {};
    for (const c of cols) fields[c] = typeof raw[c] === 'bigint' ? Number(raw[c]) : raw[c];
    if (test(fields)) {
      ids.push(fields.id);
      if (ids.length >= limit) break;
    }
  }
  const map = loadRows(name, ids, hydrate);
  return ids.map(id => map.get(id)).filter(Boolean);
}

function hasColumn(name, field) {
  return schema(name).some(c => c.name === field);
}
function peek(name) {
  return smallCache.get(name) || null;
}

function singleton(key, build) {
  if (singletons.has(key)) return singletons.get(key);
  const value = build();
  if (value != null) singletons.set(key, value);
  return value;
}

let countsCache = null;
function counts() {
  if (!countsCache) {
    countsCache = {};
    for (const r of stmt('SELECT table_name,row_count FROM _geo_counts').all())
      countsCache[r.table_name] = r.row_count;
  }
  return countsCache;
}

// ---- normalized precompute lookups (one row, no whole-object parse) ----
function totalsFor(table, id) {
  const r = stmt('SELECT population,households,population_male,population_female,population_hijra FROM _totals WHERE table_name=? AND row_id=?')
    .get(table, Number(id));
  return r ? [r.population, r.households, r.population_male, r.population_female, r.population_hijra] : null;
}
function aggregatePop(id) {
  const r = stmt('SELECT population,households,population_male,population_female,population_hijra FROM _aggregate_pop WHERE mouza_id=?')
    .get(Number(id));
  return r ? [r.population, r.households, r.population_male, r.population_female, r.population_hijra] : null;
}
function aggregateSums(table, id) {
  const r = stmt('SELECT value_json FROM _aggregate_sums WHERE table_name=? AND row_id=?')
    .get(table, Number(id));
  return r ? JSON.parse(r.value_json) : null;
}
function sortOrderIds(kind, table, field, direction) {
  // One stored copy: asc only, shared by page and API (smart fix
  // 2027-01-01). Desc is the non-null segment reversed; missing
  // names stay last in both directions (null_count stored).
  const r = stmt('SELECT ids_json,null_count FROM _sort_orders WHERE table_name=? AND field=?')
    .get(table, field);
  if (!r) return null;
  const ids = JSON.parse(r.ids_json);
  if (direction !== 'desc') return ids;
  const cut = ids.length - (r.null_count || 0);
  return ids.slice(0, cut).reverse().concat(ids.slice(cut));
}
function analysisPage() {
  const r = stmt("SELECT value FROM _geo_meta WHERE key='analysis_page'").get();
  return r ? JSON.parse(r.value) : null;
}
function analysisPayload() {
  const r = stmt("SELECT value FROM _geo_meta WHERE key='analysis_payload'").get();
  return r ? JSON.parse(r.value) : null;
}
function commonNames() {
  const r = stmt("SELECT value FROM _geo_meta WHERE key='common_names'").get();
  return r ? JSON.parse(r.value) : null;
}

// All ids in table order (generic search inject: ids only, rows are
// loaded for the rendered page slice, never the whole table).
function allIds(name) {
  return stmt(`SELECT id FROM ${q(name)} ORDER BY id`).all().map(r => r.id);
}
// Lightweight columns for matching/sorting without whole rows.
function lightRows(name, cols, hydrate) {
  const stored = new Set(schema(name).map(c => c.name));
  const use = cols.filter(c => stored.has(c));
  const rows = stmt(`SELECT ${use.map(q).join(',')} FROM ${q(name)} ORDER BY id`).all()
    .map(raw => {
      const o = {};
      for (const c of cols) o[c] = raw[c] === undefined ? null : raw[c];
      for (const c of schema(name)) if(c.name.endsWith('_category_id'))o[c.name]=raw[c.name]??null;
      hydrateCategories(name,o);
      return o;
    });
  if (hydrate && rows.length) hydrate(name, rows);
  return rows;
}
// Light columns for a candidate id set (search matching): full rows
// are loaded only for matches, never for tens of thousands of
// generic-table candidates.
function lightRowsByIds(name, ids, cols, hydrate) {
  const stored = new Set(schema(name).map(c => c.name));
  const use = [...new Set(['id', ...cols, ...schema(name).map(c=>c.name).filter(c=>c.endsWith('_category_id'))])].filter(c => stored.has(c));
  const want = [...new Set(ids.map(Number).filter(Number.isFinite))];
  const rows = [];
  for (let i = 0; i < want.length; i += 500) {
    const chunk = want.slice(i, i + 500);
    const got = open().prepare(
      `SELECT ${use.map(q).join(',')} FROM ${q(name)} WHERE id IN (${chunk.map(() => '?').join(',')}) ORDER BY id`
    ).all(...chunk);
    for (const raw of got) {
      const o = {};
      for (const c of cols) o[c] = raw[c] === undefined ? null : raw[c];
      for (const c of use) if(c.endsWith('_category_id'))o[c]=raw[c]??null;
      hydrateCategories(name,o);
      o.id = raw.id;
      rows.push(o);
    }
  }
  rows.sort((a, b) => a.id - b.id);
  if (hydrate && rows.length) hydrate(name, rows);
  return rows;
}
// Population rank + country total for detail facts, without loading
// the whole own table (village detail materialized 90,049 rows).
function populationRank(table, population) {
  let rank, country;
  if (table === 'villages') {
    rank = stmt('SELECT COUNT(*) n FROM villages WHERE population>?').get(population).n + 1;
    country = 165158616;
  } else if (table === 'mouzas') {
    rank = stmt('SELECT COUNT(*) n FROM _aggregate_pop WHERE population>?').get(population).n + 1;
    country = 165158616;
  } else {
    rank = stmt('SELECT COUNT(*) n FROM _totals WHERE table_name=? AND population>?')
      .get(table, population).n + 1;
    country = stmt("SELECT COALESCE(SUM(population),0) s FROM _totals WHERE table_name='divisions'")
      .get().s;
  }
  return { rank, country, total: counts()[table] };
}

// Ancestor-filter ids via SQL: direct stored field, stored plural
// JSON array, junction-derived _parent_links, and chain links whose
// target id set was already computed by the caller (recursion and
// the smallest-parent restrictions stay in page/handler, exactly as
// the old ctx.test semantics).
function idsMatching(name, field, pluralField, value, chain) {
  const stored = new Map(schema(name).map(c => [c.name, c.type]));
  const out = new Set();
  const add = rows => { for (const r of rows) out.add(r.id); };
  if (stored.has(field))
    add(stmt(`SELECT id FROM ${q(name)} WHERE ${q(field)}=?`).all(value));
  if (pluralField && stored.get(pluralField) === 'JSON')
    add(stmt(`SELECT id FROM ${q(name)} WHERE EXISTS
      (SELECT 1 FROM json_each(${q(name)}.${q(pluralField)}) WHERE value=?)`).all(value));
  if (pluralField)
    for (const r of stmt('SELECT row_id id FROM _parent_links WHERE table_name=? AND field=? AND value_id=?')
      .all(name, pluralField, value)) out.add(r.id);
  for (const { link, ids } of chain) {
    if (!ids.size) continue;
    const list = [...ids];
    if (stored.has(link) && stored.get(link) !== 'JSON') {
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500);
        add(open().prepare(`SELECT id FROM ${q(name)} WHERE ${q(link)} IN (${chunk.map(() => '?').join(',')})`)
          .all(...chunk));
      }
    } else if (stored.get(link) === 'JSON') {
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500);
        add(open().prepare(`SELECT id FROM ${q(name)} WHERE EXISTS
          (SELECT 1 FROM json_each(${q(name)}.${q(link)}) WHERE value IN (${chunk.map(() => '?').join(',')}))`)
          .all(...chunk));
      }
    } else {
      // Derived plural link (e.g. ports.municipality_ids): junction rows.
      for (let i = 0; i < list.length; i += 500) {
        const chunk = list.slice(i, i + 500);
        for (const r of open().prepare(`SELECT row_id id FROM _parent_links
          WHERE table_name=? AND field=? AND value_id IN (${chunk.map(() => '?').join(',')})`)
          .all(name, link, ...chunk)) out.add(r.id);
      }
    }
  }
  return out;
}
function maxIdBy(name, field) {
  const r = stmt(`SELECT id, ${q(field)} v FROM ${q(name)}
    WHERE ${q(field)} IS NOT NULL ORDER BY ${q(field)} DESC, id ASC LIMIT 1`).get();
  return r || null;
}
function groupTop(name, field) {
  return stmt(`SELECT ${q(field)} k, COUNT(*) n FROM ${q(name)}
    WHERE ${q(field)} IS NOT NULL GROUP BY ${q(field)} ORDER BY n DESC, k ASC LIMIT 1`).get() || null;
}

function parentLinkCounts(name, field) {
  const out = {};
  for (const r of stmt(`SELECT value_id, COUNT(DISTINCT row_id) n FROM _parent_links
    WHERE table_name=? AND field=? GROUP BY value_id`).all(name, field))
    out[r.value_id] = r.n;
  return out;
}

// Range filter ids in SQL (stored numeric column, or derived
// population/households from _totals/_aggregate_pop).
function rangeIds(table, name, field, lo, hi) {
  const stored = new Map(schema(name).map(c => [c.name, c.type]));
  const cond = [], args = [];
  const addCond = col => {
    if (lo !== null) { cond.push(`${col}>=?`); args.push(lo); }
    if (hi !== null) { cond.push(`${col}<=?`); args.push(hi); }
  };
  let sql;
  if ((field === 'population' || field === 'households') && table === 'mouzas') {
    addCond(q(field));
    sql = `SELECT mouza_id id FROM _aggregate_pop WHERE ${cond.join(' AND ')}`;
  } else if ((field === 'population' || field === 'households')
      && (!stored.has(field) || stored.get(field) === 'TEXT')) {
    addCond(q(field));
    sql = `SELECT row_id id FROM _totals WHERE table_name=? AND ${cond.join(' AND ')}`;
    args.unshift(table);
  } else if (stored.has(field)) {
    // Stored value wins; derived totals only where stored is null
    // (rowTotals semantics) for population/households.
    if (field === 'population' || field === 'households') {
      const c1 = [], a1 = [];
      if (lo !== null) { c1.push(`t.${q(field)}>=?`); a1.push(lo); }
      if (hi !== null) { c1.push(`t.${q(field)}<=?`); a1.push(hi); }
      addCond(q(field));
      sql = `SELECT id FROM ${q(name)} WHERE ${cond.join(' AND ')}
        UNION SELECT row_id id FROM _totals t WHERE t.table_name=?
        AND ${c1.join(' AND ')}
        AND row_id IN (SELECT id FROM ${q(name)} WHERE ${q(field)} IS NULL)`;
      args.push(table, ...a1);
    } else {
      addCond(q(field));
      sql = `SELECT id FROM ${q(name)} WHERE ${cond.join(' AND ')}`;
    }
  } else return null;
  return new Set(open().prepare(sql).all(...args).map(r => r.id));
}

function rowsSlice(name, offset, limit, hydrate) {
  const rows = stmt(`SELECT * FROM ${q(name)} ORDER BY id LIMIT ? OFFSET ?`)
    .all(limit, offset).map(r => convert(name, r));
  if (hydrate && rows.length) hydrate(name, rows);
  return rows;
}

// Numeric sort ids in SQL: missing last in both directions, stable
// tie by id (old JS sort semantics). Population/households resolve
// stored -> _totals/_aggregate_pop like rowTotals.
function sortedIds(table, name, field, direction) {
  const stored = new Map(schema(name).map(c => [c.name, c.type]));
  const dir = direction === 'desc' ? -1 : 1;
  let sql, args = [];
  if ((field === 'population' || field === 'households') && table === 'mouzas') {
    sql = `SELECT m.id, a.${q(field)} v FROM mouzas m
      LEFT JOIN _aggregate_pop a ON a.mouza_id=m.id`;
  } else if (field === 'population' || field === 'households') {
    const storedCol = stored.has(field) ? `x.${q(field)}` : 'NULL';
    sql = `SELECT x.id, COALESCE(${storedCol}, t.${q(field)}) v FROM ${q(name)} x
      LEFT JOIN _totals t ON t.table_name=? AND t.row_id=x.id`;
    args = [table];
  } else if (stored.has(field) && stored.get(field) !== 'JSON') {
    sql = `SELECT id, ${q(field)} v FROM ${q(name)}`;
  } else return null;
  sql += ` ORDER BY (v IS NULL), v*${dir}, id ASC`;
  return open().prepare(sql).all(...args).map(r => r.id);
}

// One page of a numeric sort, index-walked: non-null values in
// index order (missing last in both directions, id tie-break),
// then null ids by id. Never materializes every id for 10 rows.
function sortedIdsPage(table, name, field, direction, offset, limit) {
  const stored = new Map(schema(name).map(c => [c.name, c.type]));
  const dir = direction === 'desc' ? 'DESC' : 'ASC';
  const total = counts()[name];
  let src = null; // {from, col, args, nullFrom, nullArgs}
  if ((field === 'population' || field === 'households') && table === 'mouzas') {
    src = { from: '_aggregate_pop', col: field, idCol: 'mouza_id', args: [],
      nullSql: `SELECT m.id FROM mouzas m LEFT JOIN _aggregate_pop a
        ON a.mouza_id=m.id WHERE a.${q(field)} IS NULL ORDER BY m.id` };
  } else if ((field === 'population' || field === 'households') && !stored.has(field)) {
    src = { from: '_totals', col: field, idCol: 'row_id',
      where: 'table_name=? AND ', args: [table],
      nullSql: `SELECT x.id FROM ${q(name)} x LEFT JOIN _totals t
        ON t.table_name=? AND t.row_id=x.id WHERE t.${q(field)} IS NULL ORDER BY x.id`,
      nullArgs: [table] };
  } else if (stored.has(field) && stored.get(field) !== 'JSON') {
    // Stored population/households are never null where the column
    // exists (verified in data); other numeric columns may be.
    src = { from: name, col: field, idCol: 'id', args: [],
      nullSql: `SELECT id FROM ${q(name)} WHERE ${q(field)} IS NULL ORDER BY id` };
  } else {
    // Sort key the table does not carry (e.g. a removed field):
    // every value is missing, so the
    // order is plain id order; serve the page directly instead
    // of falling back to loading and sorting the whole table.
    const rows = stmt(`SELECT id FROM ${q(name)} ORDER BY id LIMIT ? OFFSET ?`)
      .all(limit, offset);
    return { ids: rows.map(r => r.id), total };
  }
  const where = (src.where || '') + `${q(src.col)} IS NOT NULL`;
  const nonNull = stmt(`SELECT COUNT(*) n FROM ${q(src.from)} WHERE ${where}`)
    .get(...src.args).n;
  const ids = [];
  if (offset < nonNull) {
    const rows = stmt(`SELECT ${q(src.idCol)} id FROM ${q(src.from)}
      WHERE ${where} ORDER BY ${q(src.col)} ${dir}, ${q(src.idCol)} ASC
      LIMIT ? OFFSET ?`).all(...src.args, limit, offset);
    for (const r of rows) ids.push(r.id);
  }
  if (ids.length < limit && offset + limit > nonNull) {
    const skip = Math.max(0, offset - nonNull);
    const rows = open().prepare(src.nullSql + ' LIMIT ? OFFSET ?')
      .all(...(src.nullArgs || []), limit - ids.length, skip);
    for (const r of rows) ids.push(r.id);
  }
  return { ids, total };
}

// Direct stored-field equality with JS String(value) semantics.
function categoryIdsFor(name, field, value){
  // Old filter value (slug or label or code) -> category ids.
  const cats=categories(), out=[];
  for(const [k,list] of cats.byScopeField){
    const [scope,f]=k.split('\0'); if(scope!==name)continue;
    const paired=PAIRED[scope+'.'+f];
    const fields=paired?Object.keys(paired({})):[f];
    if(!fields.includes(field))continue;
    for(const c of list)
      if([c.slug,c.name_bn,c.name_en,c.code].some(v=>v!=null&&String(v)===value))
        out.push([f+'_category_id',c.id]);
  }
  return out;
}
function idsWhereStored(name, field, value) {
  const stored = new Map(schema(name).map(c => [c.name, c.type]));
  if (!stored.has(field)) {
    const pairs=categoryIdsFor(name,field,value);
    if(!pairs.length){
      // Field is a category field but value unknown / null filter.
      const isCat=[...categories().byScopeField.keys()].some(k=>{
        const [scope,f]=k.split('\0'); if(scope!==name)return false;
        const paired=PAIRED[scope+'.'+f];
        return (paired?Object.keys(paired({})):[f]).includes(field);});
      if(!isCat)return null;
      if(value==='null'){
        const idField=[...categories().byScopeField.keys()]
          .map(k=>k.split('\0')).find(([scope,f])=>scope===name&&
            ((PAIRED[scope+'.'+f]?Object.keys(PAIRED[scope+'.'+f]({})):[f]).includes(field)))[1]+'_category_id';
        return new Set(stmt(`SELECT id FROM ${q(name)} WHERE ${q(idField)} IS NULL`).all().map(r=>r.id));
      }
      return new Set();
    }
    const out=new Set();
    for(const [idField,cid] of pairs)
      for(const r of stmt(`SELECT id FROM ${q(name)} WHERE ${q(idField)}=?`).all(cid))out.add(r.id);
    return out;
  }
  const type = stored.get(field);
  let rows;
  if (value === 'null') rows = stmt(`SELECT id FROM ${q(name)} WHERE ${q(field)} IS NULL`).all();
  else if (type === 'BOOLEAN') {
    if (value !== 'true' && value !== 'false') return new Set();
    rows = stmt(`SELECT id FROM ${q(name)} WHERE ${q(field)}=?`).all(value === 'true' ? 1 : 0);
  } else if (type === 'JSON') {
    rows = stmt(`SELECT id FROM ${q(name)} WHERE EXISTS
      (SELECT 1 FROM json_each(${q(name)}.${q(field)}) WHERE CAST(value AS TEXT)=?)`).all(value);
  } else if (type === 'INTEGER' || type === 'REAL') {
    // Bind the number so the parent/numeric index is used; the
    // canonical-form check keeps String(value) semantics exact
    // ('001' and '1.0' matched nothing under CAST, still nothing).
    const n = Number(value);
    if (!Number.isFinite(n) || String(n) !== value) return new Set();
    rows = stmt(`SELECT id FROM ${q(name)} WHERE ${q(field)}=?`).all(n);
  } else {
    rows = stmt(`SELECT id FROM ${q(name)} WHERE ${q(field)}=?`).all(value);
  }
  return new Set(rows.map(r => r.id));
}

// Per-table ?q= candidates for tables outside the global place
// search index (plain259): SQLite instr scan over the stored
// search columns instead of loading/matching the whole table in JS
// (primary_schools q=তালশহর was ~1.9s full-load, ~45ms here).
// geo_fold is the caller's Bengali folding (norm+foldBn), so
// folded variants (পুথাই -> পূথাই, ward no. 51 -> ward51) are
// candidates too; JS matching still decides the real matches.
// post_offices.postcode is derived via postcode_id, so it joins.
let foldRegistered=false;
function searchIds(name, cols, term, ft, foldFn) {
  const stored = new Set(schema(name).map(c => c.name));
  const use = cols.filter(c => stored.has(c));
  const cond = [], args = [];
  const addCol = expr => {
    cond.push(`instr(lower(coalesce(cast(${expr} as text),'')),?)>0`);
    args.push(term);
    if (ft) {
      if (!foldRegistered) { open().function('geo_fold', foldFn); foldRegistered = true; }
      cond.push(`instr(geo_fold(coalesce(cast(${expr} as text),'')),?)>0`);
      args.push(ft);
    }
  };
  for (const c of use) addCol(`x.${q(c)}`);
  let join = '';
  if (cols.includes('postcode') && !stored.has('postcode') && stored.has('postcode_id')) {
    join = ' LEFT JOIN postcodes p ON p.id=x.postcode_id';
    addCol('p.postcode');
  }
  if (!cond.length) return new Set();
  // Precomputed folded haystack (plain259): instr on the blob
  // instead of geo_fold() per row/column. The geo_fold conditions
  // above stay as the fallback for a DB built before _search_fold.
  const hasFold = ft && open().prepare(
    "SELECT 1 FROM sqlite_master WHERE type='table' AND name='_search_fold'").get();
  const sql = hasFold
    ? `SELECT x.id FROM ${q(name)} x${join} WHERE ${cond.filter((_, i) => i % 2 === 0).join(' OR ')}
       UNION SELECT row_id id FROM _search_fold
       WHERE table_name=? AND instr(fjoined,?)>0`
    : `SELECT x.id FROM ${q(name)} x${join} WHERE ${cond.join(' OR ')}`;
  const exactArgs = args.filter((_, i) => i % 2 === 0);
  const rows = hasFold
    ? open().prepare(sql).all(...exactArgs, name, ft)
    : open().prepare(sql).all(...args);
  const out=new Set(rows.map(r => r.id));
  // Category label match by id (labels are not copied into the
  // haystack): exact slug/label/code, plus short aliases.
  const ALIAS={government:['সরকারি','government','govt'],nationalized:['জাতীয়করণকৃত','nationalized'],
    experimental:['পরীক্ষণ','experimental'],university:['বিশ্ববিদ্যালয়','university','universities'],
    primary_school:['প্রাথমিক বিদ্যালয়','সরকারি প্রাথমিক বিদ্যালয়','primary school','government primary school'],
    medical_college:['মেডিকেল কলেজ','medical college','medical colleges'],
    hill:['পাহাড়','hill','hills'],waterfall:['ঝরনা','waterfall','waterfalls'],
    public:['সরকারি','public'],private:['বেসরকারি','private']};
  for(const [k,list] of categories().byScopeField){
    const [scope,f]=k.split('\0'); if(scope!==name)continue;
    for(const c of list){
      const labels=[c.slug,c.name_bn,c.name_en,c.code,
        String(c.slug).replace(/_/g,' '),...(ALIAS[c.slug]||[])]
        .filter(v=>v!=null).map(v=>String(v).toLowerCase());
      if(labels.includes(term)||(ft&&foldFn&&labels.map(foldFn).includes(ft)))
        for(const r of stmt(`SELECT id FROM ${q(name)} WHERE ${q(f+'_category_id')}=?`).all(c.id))
          out.add(r.id);
    }
  }
  return out;
}
function distinctValues(name, field) {
  if (!schema(name).some(c => c.name === field)) {
    const vals=[];
    for(const [k,list] of categories().byScopeField){
      const [scope,f]=k.split('\0'); if(scope!==name)continue;
      const paired=PAIRED[scope+'.'+f];
      const fields=paired?Object.keys(paired({})):[f];
      if(!fields.includes(field))continue;
      for(const c of list)vals.push(paired?paired(c)[field]:c.slug);
    }
    return [...new Set(vals.filter(v=>v!=null))];
  }
  return stmt(`SELECT DISTINCT ${q(field)} v FROM ${q(name)} WHERE ${q(field)} IS NOT NULL`)
    .all().map(r => r.v);
}

function stats() {
  let singletonBytes = 0;
  for (const v of singletons.values()) {
    if (v && typeof v === 'object') {
      if (v.fjoinedAll) singletonBytes += v.fjoinedAll.length * 2 + (v.supAll ? v.supAll.length * 2 : 0);
      for (const k of ['ids', 'fOff', 'tableIdx', 'supIdx', 'supOff', 'jOff'])
        if (v[k] && v[k].byteLength) singletonBytes += v[k].byteLength;
    }
  }
  const mb = b => Math.round(b / 104857.6) / 10;
  let dbBytes = 0;
  try { dbBytes = fs.statSync(DB_PATH).size; } catch { /* health only */ }
  return {
    backend: 'sqlite-readonly',
    tables: Object.keys(counts()).length,
    megabytes: 0,
    capMegabytes: null,
    rawTables: 0,
    rawMegabytes: 0,
    databaseMegabytes: mb(dbBytes),
    searchIndexMegabytes: mb(singletonBytes),
    totalMegabytes: mb(singletonBytes),
    rssMegabytes: mb(process.memoryUsage().rss),
    heapUsedMegabytes: mb(process.memoryUsage().heapUsed),
    externalMegabytes: mb(process.memoryUsage().external),
  };
}

module.exports = {
  load, loadRows, rowById, firstRows, scanHeaders, peek, hasColumn, singleton, stats,
  totalsFor, aggregatePop, aggregateSums,
  sortOrderIds, analysisPayload, analysisPage, commonNames, allIds, lightRows, lightRowsByIds, populationRank,
  idsMatching, maxIdBy, groupTop, parentLinkCounts, rangeIds, rowsSlice, sortedIds, sortedIdsPage, idsWhereStored, searchIds, distinctValues,
  get COUNTS() { return counts(); },
};
