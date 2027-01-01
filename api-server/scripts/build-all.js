'use strict';
// ONE command rebuilds every derived surface from data/json:
//   node api-server/scripts/build-all.js
// CSV + SQL dump, SQLite runtime DB, precomputes, search index, sitemap.
// Order matters: build-sqlite embeds the precomputes, so it runs once
// before them (fresh tables for the precompute builders to read) and
// once after (embed). Any step failing stops the whole build.
const { execFileSync } = require('child_process');
const path = require('path');
const dir = __dirname;
const steps = [
  'build-csv-sql.js',
  'build-sqlite.js',
  'build-search-index.js',
  'build-related-counts.js',
  'build-related-first.js',
  'build-sort-orders.js',
  'build-aggregates.js',
  'build-analysis-payload.js',
  'build-sqlite.js',
  'build-sitemap.js',
];
const t0 = Date.now();
for (const step of steps) {
  console.log(`\n=== ${step} ===`);
  execFileSync(process.execPath, [path.join(dir, step)], { stdio: 'inherit' });
}
console.log(`\nbuild-all done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
