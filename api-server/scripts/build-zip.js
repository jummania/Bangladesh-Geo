'use strict';
// Fresh complete zip, root-level contents, never appends to an old zip:
//   node api-server/scripts/build-zip.js [output.zip]
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const out = process.argv[2] || path.join(root, '..', 'bangladesh-geo-complete.zip');
fs.rmSync(out, { force: true });
execFileSync('zip', ['-qr', out, '.', '-x', '*.git/*', '*.tmp-*', '*/tmp/*'],
  { cwd: root, stdio: 'inherit' });
const list = execFileSync('unzip', ['-Z1', out], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const bad = list.filter(n => n.startsWith('bangladesh-geo-complete/') || n.includes('.tmp-'));
if (bad.length) throw new Error('bad zip entries: ' + bad.slice(0, 5).join(', '));
if (!list.includes('api-server/server.js') || !list.includes('api-server/data/geo.sqlite'))
  throw new Error('zip missing server or sqlite');
console.log(`zip ok: ${list.length} entries, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB, ${out}`);
