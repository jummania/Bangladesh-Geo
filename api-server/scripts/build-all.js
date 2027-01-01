'use strict';
// ONE command rebuilds every derived surface from data/json:
//   node api-server/scripts/build-all.js
// CSV + MySQL SQL dump, SQLite runtime DB, precomputes, search
// index, sitemap. Independent steps run in parallel (build speed;
// GEO_BUILD_JOBS caps concurrency, default min(4, cpus)):
//   phase A: csv/sql, sitemap, sqlite --base (data tables only)
//   phase B: search index, related counts+first (one pass),
//            sort orders, aggregates, analysis payload
//            — all read the base DB (GEO_SQLITE_PATH)
//   phase C: sqlite --finalize (embed precomputes + indexes into
//            the base DB; data tables are not rebuilt twice)
// Output is byte-identical to the old sequential build. Any step
// failing stops the build (running steps are killed).
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const dir = __dirname;
const BASE = path.join(dir, '..', 'data', 'geo.sqlite.base');
const JOBS = Math.max(1, Number(process.env.GEO_BUILD_JOBS)
  || Math.min(4, os.cpus().length));

function runStep(step, args, env) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const child = spawn(process.execPath,
      [path.join(dir, step), ...(args || [])],
      { env: { ...process.env, ...(env || {}) } });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    child.on('error', reject);
    child.on('close', code => {
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      process.stdout.write(`\n=== ${step}${args ? ' ' + args.join(' ') : ''} (${secs}s) ===\n${out}`);
      if (code === 0) resolve();
      else reject(new Error(`${step} exited ${code}`));
    });
    runStep.children.add(child);
    child.on('close', () => runStep.children.delete(child));
  });
}
runStep.children = new Set();

async function runPhase(steps) {
  const queue = [...steps];
  const workers = Array.from({ length: Math.min(JOBS, queue.length) },
    async () => {
      while (queue.length) {
        const [step, args, env] = queue.shift();
        await runStep(step, args, env);
      }
    });
  try {
    await Promise.all(workers);
  } catch (e) {
    for (const child of runStep.children) child.kill();
    throw e;
  }
}

(async () => {
  const t0 = Date.now();
  const baseEnv = { GEO_SQLITE_PATH: BASE };
  await runStep('build-categories.js');
  await runPhase([
    ['build-csv-sql.js'],
    ['build-sitemap.js'],
    ['build-sqlite.js', ['--base']],
  ]);
  await runPhase([
    ['build-sort-orders.js', null, baseEnv],
    ['build-search-index.js', null, baseEnv],
    ['build-analysis-payload.js', null, baseEnv],
    ['build-aggregates.js', null, baseEnv],
  ]);
  await runStep('build-sqlite.js', ['--finalize']);
  console.log(`\nbuild-all done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})().catch(e => { console.error(e.message); process.exit(1); });
