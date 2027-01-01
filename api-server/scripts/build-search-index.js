// Build data/search_index.json.gz — precomputed search haystacks, v2
// compact binary payload (lightweight, 2026-12-28; same file name so
// a zip replace overwrites the v1 JSON index in place).
// Run after ANY data change (same rule as totals):
//   node api-server/scripts/build-search-index.js
// Uses lib/handler.js's own searchEntry, so the index can never drift
// from the matching logic; only the data can go stale if not rebuilt.
//
// v1 held BOTH exact (joined) and folded (fjoined) haystacks as JSON
// (90MB, 9.3MB gz; gunzip+parse ~1.4s cold). v2 stores the folded
// blob only — a folded scan is a superset of exact matches — plus an
// exact-haystack supplement for rows whose fold transforms the text
// (st. -> saint, comilla -> cumilla, ward no. 51 -> ward51, ড় -> র),
// where an exact fragment (st, com, বড়) would not survive folding.
// Candidate rows are matched exactly as before; result set unchanged.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const handler=require('../lib/handler');
const load=handler._load,TABLES=handler._TABLES,searchEntry=handler._searchEntry,PLACE_TABLES=handler._PLACE_TABLES;
// Rows whose exact haystack must also be kept: any foldBn transform
// that is not per-character (word replacements) or that merges a
// two-code-unit Bengali letter (ড়/ঢ়) into one (র). Keep in sync
// with foldBn in lib/handler.js / lib/page.js.
const SUPPLEMENT=/\bst\.?\s|ward|ওয়ার্ড|chittagong|chottogram|comilla|barisal|dacca|cox|jessore|bogra|shylet|বড়ই|ড়|ঢ়/;
const tables=[],ids=[],fParts=[],supIdx=[],supParts=[];
for(const [table,cfg] of Object.entries(TABLES)){
  // Global search is place-only (plain259): 28 place tables,
  // 195,775 rows. Junction rows and the 14 non-place lists
  // (school/hospital/bank/…) are not in the global index; their
  // per-table ?q= search scans their own table instead.
  if(!PLACE_TABLES.has(table))continue;
  let count=0;
  for(const row of load(cfg.file)){
    const e=searchEntry(row);
    if(e.fjoined.length>65535||e.joined.length>65535)
      throw new Error(`haystack too long: ${table}/${row.id}`);
    if(SUPPLEMENT.test(e.joined)){supIdx.push(ids.length);supParts.push(e.joined);}
    ids.push(row.id);fParts.push(e.fjoined);count++;
  }
  tables.push([table,count]);
}
const n=ids.length,sup=supIdx.length;
const fBlob=Buffer.from(fParts.join('\n'),'utf8');
const supBlob=Buffer.from(supParts.join('\n'),'utf8');
const head=Buffer.from('BGIX2\n'+JSON.stringify(
  {tables,n,sup,fBytes:fBlob.length,supBytes:supBlob.length})+'\n','utf8');
const idBuf=Buffer.alloc(n*4);ids.forEach((id,i)=>idBuf.writeInt32LE(id,i*4));
const lenBuf=Buffer.alloc(n*2);fParts.forEach((s,i)=>lenBuf.writeUInt16LE(s.length,i*2));
const supIdxBuf=Buffer.alloc(sup*4);supIdx.forEach((v,i)=>supIdxBuf.writeInt32LE(v,i*4));
const supLenBuf=Buffer.alloc(sup*2);supParts.forEach((s,i)=>supLenBuf.writeUInt16LE(s.length,i*2));
const raw=Buffer.concat([head,idBuf,lenBuf,supIdxBuf,supLenBuf,fBlob,supBlob]);
const gz=zlib.gzipSync(raw,{level:9});
const out=path.join(__dirname,'..','data','search_index.json.gz');
fs.writeFileSync(out,gz);
console.log(`search_index v2: ${tables.length} tables, ${n} rows, supplement ${sup} rows, raw ${raw.length} bytes, gz ${gz.length} bytes -> ${out}`);
