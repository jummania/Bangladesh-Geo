// Build data/search_index.json.gz — precomputed search haystacks.
// Run after ANY data change (same rule as totals):
//   node api-server/scripts/build-search-index.js
// Uses lib/handler.js's own searchEntry, so the index can never drift
// from the scoring logic; only the data can go stale if not rebuilt.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const handler=require('../lib/handler');
const load=handler._load,TABLES=handler._TABLES,searchEntry=handler._searchEntry;
const tables=[],rows=[];
for(const [table,cfg] of Object.entries(TABLES)){
  // Junction rows have no name and are not searched (round 9).
  if(/-(divisions|districts|upazilas)$/.test(table)||table==='port-rivers')continue;
  const ti=tables.length;tables.push(table);
  for(const row of load(cfg.file)){
    const e=searchEntry(row);
    rows.push([ti,row.id,e.joined,e.fjoined]);
  }
}
const json=JSON.stringify({v:1,tables,rows});
const gz=zlib.gzipSync(Buffer.from(json,'utf8'),{level:9});
const out=path.join(__dirname,'..','data','search_index.json.gz');
fs.writeFileSync(out,gz);
console.log(`search_index: ${tables.length} tables, ${rows.length} rows, json ${json.length} chars, gz ${gz.length} bytes -> ${out}`);
