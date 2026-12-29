// Regenerate api-server/public/sitemap.xml + sitemaps/*.xml from
// data/json. Run after any data change (rows added/removed/renamed):
//   node api-server/scripts/build-sitemap.js
// Detail URLs carry a slug on every row (plain222), same rule as
// lib/page.js slugOf — keep the copies in sync: name_en slug, else
// Bengali name slug (percent-encoded), else local_name, else the
// table name. The JSON API is not listed (robots.txt blocks /api/
// on purpose; pages are what get indexed). Analysis topic pages
// (plain227) get their own sitemaps/analysis-*.xml; keep
// ANALYSIS_SECTIONS below in sync with lib/page.js.
const fs = require('fs'), path = require('path');
const SITE = 'https://geo.jummania.com';
const root = path.join(__dirname, '..', '..');
const slugifyEn = v => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/['\u2019]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugifyBn = v => String(v).normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
const TABLE_EN = { rivers: 'River', 'mass-graves': 'Killing Field & Mass Grave' };
const slugOf = (row, table) => (row.name_en && slugifyEn(row.name_en))
  || (row.name_bn && slugifyBn(row.name_bn))
  || (row.local_name && slugifyBn(row.local_name))
  || slugifyEn(TABLE_EN[table] || table);
// UI slug -> data file (main tables only; junctions have no pages).
const TABLES = {
  divisions: 'divisions', districts: 'districts', upazilas: 'upazilas',
  unions: 'unions', villages: 'villages',
  'city-corporations': 'city_corporations', 'city-areas': 'city_areas',
  municipalities: 'municipalities', 'municipality-areas': 'municipality_areas',
  'special-units': 'special_units', 'mass-graves': 'mass_graves',
  postcodes: 'postcodes', thanas: 'thanas', 'post-offices': 'post_offices',
  'tourist-places': 'tourist_places', rivers: 'rivers', haors: 'haors',
  bils: 'bils', islands: 'islands', chars: 'chars', hills: 'hills',
  waterfalls: 'waterfalls', forests: 'forests',
  'railway-stations': 'railway_stations', airports: 'airports',
  ports: 'ports', universities: 'universities',
  'health-facilities': 'health_facilities',
  'education-institutions': 'education_institutions',
  'primary-schools': 'primary_schools',
  'power-plants': 'power_plants',
  cantonments: 'cantonments',
  hatbazars: 'hatbazars',
  'fire-stations': 'fire_stations',
  'bus-terminals': 'bus_terminals',
  mouzas: 'mouzas',
  'bank-branches': 'bank_branches',
  'medical-colleges': 'medical_colleges', 'gas-fields': 'gas_fields',
  'gi-products': 'gi_products',
  'export-processing-zones': 'export_processing_zones',
  'weather-stations': 'weather_stations',
};
// Detail order in the main sitemaps (villages get their own files).
const DETAIL_ORDER = ['divisions', 'districts', 'upazilas', 'unions',
  'city-corporations', 'city-areas', 'municipalities', 'municipality-areas',
  'thanas', 'special-units', 'mass-graves', 'postcodes', 'post-offices',
  'tourist-places', 'rivers', 'haors', 'bils', 'islands', 'chars', 'hills',
  'waterfalls', 'forests', 'railway-stations', 'airports', 'ports',
  'universities', 'health-facilities', 'education-institutions', 'primary-schools', 'power-plants', 'cantonments', 'bank-branches', 'mouzas', 'medical-colleges', 'gas-fields', 'hatbazars', 'fire-stations', 'bus-terminals',
  'gi-products', 'export-processing-zones', 'weather-stations'];
const rowsOf = t => JSON.parse(fs.readFileSync(
  path.join(root, 'data', 'json', TABLES[t] + '.json'), 'utf8'));
const detailUrl = (t, r) => '/' + t + '/' + r.id + '/' + encodeURIComponent(slugOf(r, t));

const main = ['/', ...Object.keys(TABLES).map(t => '/' + t),
  '/sources', '/analysis', '/privacy', '/terms', '/disclaimer',
  '/editorial-policy'];
for (const t of DETAIL_ORDER)
  for (const r of rowsOf(t)) main.push(detailUrl(t, r));
const villages = rowsOf('villages').map(r => detailUrl('villages', r));
// One link per analysis topic (plain228); /analysis itself is in main.
const ANALYSIS_SECTIONS = ['divisions', 'districts', 'nature-divisions',
  'nature-districts', 'places-divisions', 'places-districts', 'extremes',
  'common-names', 'formed-decades'];
const analysis = ANALYSIS_SECTIONS.map(id => '/analysis?section=' + id);

const chunk = (arr, n) => {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};
const xml = urls => '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(u => `<url><loc>${SITE}${u}</loc><changefreq>monthly</changefreq></url>`).join('\n')
  + '\n</urlset>\n';
const dir = path.join(__dirname, '..', 'public', 'sitemaps');
fs.mkdirSync(dir, { recursive: true });
const files = [];
chunk(main, 13000).forEach((urls, i) => {
  const name = `main-${i + 1}.xml`;
  fs.writeFileSync(path.join(dir, name), xml(urls));
  files.push(name);
});
chunk(analysis, 13000).forEach((urls, i) => {
  const name = `analysis-${i + 1}.xml`;
  fs.writeFileSync(path.join(dir, name), xml(urls));
  files.push(name);
});
chunk(villages, 23000).forEach((urls, i) => {
  const name = `villages-${i + 1}.xml`;
  fs.writeFileSync(path.join(dir, name), xml(urls));
  files.push(name);
});
// Remove stale chunk files from a previous, larger run.
for (const f of fs.readdirSync(dir))
  if (/^(main|villages|analysis)-\d+\.xml$/.test(f) && !files.includes(f))
    fs.unlinkSync(path.join(dir, f));
fs.writeFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + files.map(f => `<sitemap><loc>${SITE}/sitemaps/${f}</loc></sitemap>`).join('\n')
  + '\n</sitemapindex>\n');
console.log(`sitemap: ${main.length + analysis.length + villages.length} URLs in ${files.length} files (${files.join(', ')})`);
