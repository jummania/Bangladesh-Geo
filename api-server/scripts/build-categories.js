'use strict';
// Category lookup (Jumman, 2027-01-01): repeated labels live ONCE in
// data/json/categories.json (id, scope, field, slug, name_bn,
// name_en, code); each row carries only <field>_category_id.
// API/UI hydrate the old label fields back from the lookup, old
// filter links keep working, search matches by category id.
// Idempotent: run again after editing labels, ids stay stable by
// (scope, field, slug).
const fs = require('fs');
const path = require('path');
const JSON_DIR = path.join(__dirname, '..', '..', 'data', 'json');
// [table, field, paired] paired: {bn, en, code} source columns whose
// label pair is stored once; plain field: slug = stored value.
const DEFS = [
  ['education_institutions', 'type'], ['education_institutions', 'level'],
  ['education_institutions', 'management'], ['education_institutions', 'category'],
  ['education_institutions', 'primary_type'], ['education_institutions', 'university_type'],
  ['health_facilities', 'type', { bn: 'type_bn', en: 'type' }],
  ['health_facilities', 'agency'], ['health_facilities', 'category'],
  ['health_facilities', 'medical_type'],
  ['bank_branches', 'bank', { en: 'bank_en', code: 'bank_code' }],
  ['post_offices', 'type'], ['thanas', 'type_bn'],
  ['city_areas', 'thana', { bn: 'thana_bn', en: 'thana_en' }],
  ['tourist_places', 'nature_kind'], ['tourist_places', 'forest_type'],
  ['tourist_places', 'coordinate_precision'],
  ['hatbazars', 'coordinate_precision'], ['unions', 'coordinate_precision'],
  ['upazilas', 'coordinate_precision'], ['districts', 'coordinate_precision'],
  ['divisions', 'coordinate_precision'], ['postcodes', 'coordinate_precision'],
  ['municipalities', 'coordinate_precision'], ['bus_terminals', 'coordinate_precision'],
  ['bus_terminals', 'type'], ['fire_stations', 'type'], ['chars', 'type'],
  ['islands', 'status'], ['ports', 'type'], ['ports', 'status'],
  ['ports', 'authority'], ['railway_stations', 'type'],
  ['airports', 'type'], ['airports', 'operator_en'],
  ['export_processing_zones', 'type'], ['special_units', 'type'],
  ['power_plants', 'fuel'], ['power_plants', 'ownership'],
];
const slugify = v => String(v).toLowerCase().normalize('NFKD')
  .replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') || 'x';
const read = f => JSON.parse(fs.readFileSync(path.join(JSON_DIR, f + '.json'), 'utf8'));
const write = (f, rows) => fs.writeFileSync(path.join(JSON_DIR, f + '.json'),
  JSON.stringify(rows, null, 1) + '\n');

let cats = [];
try { cats = read('categories'); } catch { /* first run */ }
const byKey = new Map(cats.map(c => [c.scope + '\0' + c.field + '\0' + c.slug, c]));
let nextId = cats.reduce((m, c) => Math.max(m, c.id), 0) + 1;
const catFor = (scope, field, slug, name_bn, name_en, code) => {
  const key = scope + '\0' + field + '\0' + slug;
  let c = byKey.get(key);
  if (!c) {
    c = { id: nextId++, scope, field, slug, name_bn: name_bn ?? null,
      name_en: name_en ?? null, code: code ?? null };
    byKey.set(key, c); cats.push(c);
  } else {
    if (name_bn != null) c.name_bn = name_bn;
    if (name_en != null) c.name_en = name_en;
    if (code != null) c.code = code;
  }
  return c;
};

const byTable = new Map();
for (const d of DEFS) {
  if (!byTable.has(d[0])) byTable.set(d[0], []);
  byTable.get(d[0]).push(d);
}
for (const [table, defs] of byTable) {
  const rows = read(table);
  let changed = false;
  for (const [, field, paired] of defs) {
    const idField = field + '_category_id';
    const srcCols = paired ? Object.values(paired) : [field];
    if (!rows.length || !srcCols.some(c => c in rows[0])) continue;
    changed = true;
    for (const row of rows) {
      if (srcCols.some(c => row[c] != null)) {
        const slug = paired ? slugify(row[paired.en] ?? row[paired.bn]) : String(row[field]);
        row[idField] = catFor(table, field, slug,
          paired?.bn ? row[paired.bn] : null,
          paired?.en ? row[paired.en] : null,
          paired?.code ? row[paired.code] : null).id;
      } else if (!(idField in row)) row[idField] = null;
      for (const c of srcCols) delete row[c];
    }
    console.log(table + '.' + field + ' -> ' + idField);
  }
  if (changed) write(table, rows);
}
cats.sort((a, b) => a.id - b.id);
write('categories', cats);
console.log('categories: ' + cats.length + ' rows');
