// Build related_counts.json.gz + related_first.json in ONE pass
// (build speed): the two old builders each re-loaded every related
// table once per parent field (185 loads, big tables uncached) and
// recomputed the same ancestors. Here each table loads once, each
// row's ancestors are computed once per field, and both artifacts
// are written. Output bytes are identical to running
// build-related-counts.js + build-related-first.js: contributions
// are replayed in the original field -> table -> row order, so
// JSON key insertion order (and the gzip) match exactly.
//   node api-server/scripts/build-related.js
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const page = require('../lib/page');
const load = page._load, TABLES = page._TABLES;
const RELATED = page._RELATED, CHAIN_LINKS = page._CHAIN_LINKS,
  PLURAL_FIELD = page._PLURAL_FIELD;
const FIELDS = Object.keys(RELATED);
const FIRST_FIELDS = ['division_id', 'district_id', 'upazila_id', 'union_id',
  'thana_id', 'city_corporation_id', 'municipality_id', 'special_unit_id',
  'postcode_id'];
const FIRST_SET = new Set(FIRST_FIELDS);

// Parent rows by id, loaded once per chain target table instead of
// a SQLite rowById per row/link (page._byId semantics, hydrated).
const parentMaps = {};
for (const table of new Set(Object.values(CHAIN_LINKS)))
  parentMaps[table] = new Map(load(TABLES[table].file).map(r => [r.id, r]));

// Ancestor ids of a row for one parent field, mirroring
// matchesParent(row,field,value): direct field, plural array, then
// recursively through geographic chain links (depth cap 6).
const memo = new WeakMap();
function ancestors(row, field, depth) {
  let byField = memo.get(row);
  if (byField && byField[field]) return byField[field];
  const out = new Set();
  if (row[field] != null) out.add(row[field]);
  const plural = PLURAL_FIELD[field] && row[PLURAL_FIELD[field]];
  if (Array.isArray(plural)) for (const v of plural) out.add(v);
  if ((depth || 0) < 6) {
    for (const [link, table] of Object.entries(CHAIN_LINKS)) {
      if (link === field || row[link] == null || !TABLES[table]) continue;
      for (const id of (Array.isArray(row[link]) ? row[link] : [row[link]])) {
        const parent = parentMaps[table].get(Number(id));
        if (parent) for (const v of ancestors(parent, field, (depth || 0) + 1)) out.add(v);
      }
    }
  }
  if (!byField) { byField = {}; memo.set(row, byField); }
  byField[field] = out;
  return out;
}

// Per (field, table) contributions, parent ids in first-seen order.
const countContrib = {}, firstContrib = {};
for (const field of FIELDS) { countContrib[field] = {}; firstContrib[field] = {}; }
const riverDistributaries = new Map(), riverPorts = new Map();

const tables = [...new Set(Object.values(RELATED).flat())];
for (const t of tables) {
  const fields = FIELDS.filter(f => RELATED[f].includes(t));
  const rows = parentMaps[t] ? [...parentMaps[t].values()] : load(TABLES[t].file);
  const countMaps = {}, firstMaps = {};
  for (const f of fields) {
    countMaps[f] = new Map();
    if (FIRST_SET.has(f)) firstMaps[f] = new Map();
  }
  for (const row of rows) {
    for (const field of fields) {
      const cm = countMaps[field], fm = firstMaps[field];
      for (const parentId of ancestors(row, field)) {
        cm.set(parentId, (cm.get(parentId) || 0) + 1);
        if (fm) {
          let ids = fm.get(parentId);
          if (!ids) fm.set(parentId, ids = []);
          if (ids.length < 10) ids.push(row.id);
        }
      }
    }
    if (t === 'rivers' && row.parent_river_id != null)
      riverDistributaries.set(row.parent_river_id,
        (riverDistributaries.get(row.parent_river_id) || 0) + 1);
    if (t === 'ports')
      for (const riverId of row.river_ids || [])
        riverPorts.set(riverId, (riverPorts.get(riverId) || 0) + 1);
  }
  for (const f of fields) {
    countContrib[f][t] = countMaps[f];
    if (firstMaps[f]) firstContrib[f][t] = firstMaps[f];
  }
}

// Replay in the original builders' order for identical JSON bytes.
const counts = {};
for (const field of FIELDS) counts[field] = {};
counts['rivers'] = {}; // river detail counts
for (const [field, ts] of Object.entries(RELATED))
  for (const t of ts)
    for (const [parentId, n] of countContrib[field][t]) {
      const byParent = counts[field][parentId] || (counts[field][parentId] = {});
      byParent[t] = n;
    }
for (const [parentId, n] of riverDistributaries) {
  const byParent = counts['rivers'][parentId] || (counts['rivers'][parentId] = {});
  byParent['rivers'] = n;
}
for (const [parentId, n] of riverPorts) {
  const byParent = counts['rivers'][parentId] || (counts['rivers'][parentId] = {});
  byParent.ports = n;
}
const first = {};
for (const field of FIRST_FIELDS) {
  first[field] = {};
  for (const t of RELATED[field])
    for (const [parentId, ids] of firstContrib[field][t]) {
      const byParent = first[field][parentId] || (first[field][parentId] = {});
      byParent[t] = ids;
    }
}

const PRECOMPUTE_DIR = process.env.GEO_PRECOMPUTE_DIR
  || path.join(require('os').tmpdir(), 'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR, { recursive: true });
{
  const json = JSON.stringify({ v: 1, counts });
  const gz = zlib.gzipSync(Buffer.from(json, 'utf8'), { level: 9 });
  const out = path.join(PRECOMPUTE_DIR, 'related_counts.json.gz');
  fs.writeFileSync(out, gz);
  const parents = Object.values(counts).reduce((a, c) => a + Object.keys(c).length, 0);
  console.log(`related_counts: ${parents} parents, json ${json.length} chars, gz ${gz.length} bytes -> ${out}`);
}
{
  const json = JSON.stringify({ v: 1, first });
  const out = path.join(PRECOMPUTE_DIR, 'related_first.json');
  fs.writeFileSync(out, json);
  const parents = Object.values(first).reduce((a, c) => a + Object.keys(c).length, 0);
  console.log(`related_first: ${parents} parents, json ${json.length} chars -> ${out}`);
}
