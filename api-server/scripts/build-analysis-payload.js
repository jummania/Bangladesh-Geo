'use strict';
// Regenerate temp analysis precomputes after any data change:
// starts the server with the precomputed payload disabled, fetches
// the computed /api/analysis, and writes it back as the payload.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const port = 3461;
const srv = spawn(process.execPath, ['server.js'], {
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, PORT: String(port), GEO_WARMUP: '0', GEO_NO_ANALYSIS_PAYLOAD: '1' },
  stdio: 'ignore',
});
(async () => {
  try {
    await new Promise(r => setTimeout(r, 800));
    const res = await fetch(`http://127.0.0.1:${port}/api/analysis`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const body = await res.text();
    JSON.parse(body); // validate before writing
    const precomputeDir = process.env.GEO_PRECOMPUTE_DIR || path.join(require('os').tmpdir(), 'bangladesh-geo-precomputes');
    fs.mkdirSync(precomputeDir, { recursive: true });
    const out = path.join(precomputeDir, 'analysis_payload.json');
    fs.writeFileSync(out, body);
    console.log('wrote', out, body.length, 'bytes');
    // Page /analysis area stats, same build-time precompute.
    process.env.GEO_NO_ANALYSIS_PAYLOAD = '1';
    const page = require('../lib/page');
    const stats = page._areaStats();
    const out2 = path.join(precomputeDir, 'analysis_page.json');
    fs.writeFileSync(out2, JSON.stringify(stats));
    console.log('wrote', out2, fs.statSync(out2).size, 'bytes');
  } finally { srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
