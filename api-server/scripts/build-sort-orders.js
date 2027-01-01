// One asc copy per big table/field, shared page+API; desc is
// derived by reversing the non-null segment at runtime.
const fs=require('fs'),path=require('path');
const page=require('../lib/page');
const load=page._load,TABLES=page._TABLES,sortRows=page._sortRows;
const BIG=['villages','mouzas','health-facilities','education-institutions'];
const orders={};
for(const t of BIG){
  const rows=load(TABLES[t].file);orders[t]={};
  for(const field of ['name_bn','name_en']){
    const sorted=sortRows(t,rows,{sort:field,order:'asc'});
    orders[t][field]={ids:sorted.map(r=>r.id),
      nullCount:rows.filter(r=>!r[field]).length};
  }
}
const json=JSON.stringify({v:2,orders});
const PRECOMPUTE_DIR=process.env.GEO_PRECOMPUTE_DIR||path.join(require('os').tmpdir(),'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR,{recursive:true});
const out=path.join(PRECOMPUTE_DIR,'sort_orders.json');
fs.writeFileSync(out,json);
console.log(`sort_orders: ${BIG.length} tables, one asc copy, json ${json.length} chars -> ${out}`);
