'use strict';
// Regenerate data/csv/*.csv + data/jummania_bd_geo.sql from data/json.
// One command for the whole rebuild: node api-server/scripts/build-all.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const J = path.join(root, 'data', 'json'), C = path.join(root, 'data', 'csv');
const ORDER = ['divisions','districts','upazilas','unions','villages','mouzas','city_corporations','city_areas','municipalities','municipality_areas','thanas','special_units','weather_stations','railway_stations','airports','ports','bus_terminals','education_institutions','health_facilities','tourist_places','rivers','haors','bils','islands','chars','post_offices','postcodes','mass_graves','cantonments','fire_stations','gi_products','export_processing_zones','gas_fields','bank_branches','hatbazars','power_plants','categories',
'bil_districts','bil_divisions','bil_upazilas','char_districts','char_divisions','char_upazilas','haor_districts','haor_divisions','haor_upazilas','island_districts','island_divisions','island_upazilas','river_districts','river_divisions','river_upazilas','airport_districts','airport_divisions','airport_upazilas','education_institution_districts','education_institution_divisions','education_institution_upazilas','port_districts','port_divisions','port_rivers','port_upazilas','railway_station_districts','railway_station_divisions','railway_station_upazilas','tourist_place_districts','tourist_place_divisions','tourist_place_upazilas'];
const files = fs.readdirSync(J).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
if (files.length !== ORDER.length || !ORDER.every(t => files.includes(t)))
  throw new Error(`ORDER (${ORDER.length}) != data/json (${files.length}): ${ORDER.filter(t=>!files.includes(t))} / ${files.filter(t=>!ORDER.includes(t))}`);
const tables = {};
for (const t of ORDER) tables[t] = JSON.parse(fs.readFileSync(path.join(J, t + '.json'), 'utf8'));
const csvCell = v => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : typeof v === 'boolean' ? String(v) : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
fs.mkdirSync(C, { recursive: true });
for (const t of ORDER) {
  const rows = tables[t], fields = Object.keys(rows[0]);
  const lines = [fields.join(',')];
  for (const r of rows) lines.push(fields.map(f => csvCell(r[f])).join(','));
  fs.writeFileSync(path.join(C, t + '.csv'), '\ufeff' + lines.join('\n') + '\n');
}
const sqlType = (rows, f) => {
  const vals = rows.map(r => r[f]).filter(v => v !== null && v !== undefined);
  if (f === 'id' || f.endsWith('_id')) return 'INT';
  if (vals.length && vals.every(v => typeof v === 'boolean')) return 'TINYINT(1)';
  if (vals.length && vals.every(v => Number.isInteger(v))) return 'BIGINT';
  if (vals.length && vals.every(v => typeof v === 'number')) return 'DOUBLE';
  return 'TEXT';
};
const esc = v => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return String(v);
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
};
const main = ORDER.slice(0, 36), junc = ORDER.slice(36);
const lines = [`-- Bangladesh Geo — ${main.length} main tables + ${junc.length} junction tables`,
  '-- Generated from data/json by api-server/scripts/build-csv-sql.js. Data CC BY 4.0 (see LICENSE-DATA for third-party portions).',
  'SET NAMES utf8mb4;', 'SET FOREIGN_KEY_CHECKS=0;', ''];
let total = 0;
for (const t of ORDER) {
  const rows = tables[t]; total += rows.length;
  const fields = Object.keys(rows[0]);
  lines.push(`DROP TABLE IF EXISTS \`${t}\`;`, `CREATE TABLE \`${t}\` (`);
  const cols = fields.map(f => `  \`${f}\` ${sqlType(rows, f)}${f === 'id' ? ' NOT NULL' : ''}`);
  cols.push('  PRIMARY KEY (`id`)');
  for (const f of fields) if (f.endsWith('_id') && f !== 'id') cols.push(`  KEY \`idx_${t}_${f.slice(0, -3)}\` (\`${f}\`)`);
  lines.push(cols.join(',\n'), ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;');
  const tuples = rows.map(r => '(' + fields.map(f => esc(r[f])).join(',') + ')');
  for (let i = 0; i < tuples.length; i += 500) {
    lines.push(`INSERT INTO \`${t}\` (\`${fields.join('`,`')}\`) VALUES`, tuples.slice(i, i + 500).join(',\n') + ';');
  }
}
lines.push('SET FOREIGN_KEY_CHECKS=1;');
fs.writeFileSync(path.join(root, 'data', 'jummania_bd_geo.sql'), lines.join('\n') + '\n');
console.log(`csv+sql: ${ORDER.length} tables (${main.length} main + ${junc.length} junction), ${total} rows`);
