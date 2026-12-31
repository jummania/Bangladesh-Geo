// Build temp precompute sort_orders.json — name_bn/name_en sort order (row ids,
// asc + desc) for the five big tables (plain255). A cold
// /villages?sort=name_bn parsed 90,049 rows and collator-sorted
// them (~1.1s) to show 10; the order is known at build time.
// Orders come from lib/page.js's own sortRows, so ties/nulls match
// runtime exactly. Run after ANY data change:
//   node api-server/scripts/build-sort-orders.js
const fs=require('fs'),path=require('path');
const page=require('../lib/page');
const handler=require('../lib/handler');
const load=page._load,TABLES=page._TABLES,sortRows=page._sortRows;
// API sortValue falls back name_bn<->name_en, page does not
// (pre-existing difference, preserved exactly): two order sets.
const BIG=['villages','mouzas','primary-schools','health-facilities','education-institutions'];
const orders={},apiOrders={};
for(const t of BIG){
  const rows=load(TABLES[t].file);
  orders[t]={};apiOrders[t]={};
  for(const field of ['name_bn','name_en']){
    // Full orders (plain256): embedded in geo.sqlite, so any page
    // of a name sort is an ids slice + row lookup, never a
    // 90k-row collator sort at request time.
    orders[t][field]={
      asc:sortRows(t,rows,{sort:field,order:'asc'}).map(r=>r.id),
      desc:sortRows(t,rows,{sort:field,order:'desc'}).map(r=>r.id),
    };
    apiOrders[t][field]={
      asc:handler._sortRows(t,rows,{sort:field,order:'asc'}).map(r=>r.id),
      desc:handler._sortRows(t,rows,{sort:field,order:'desc'}).map(r=>r.id),
    };
  }
}
const json=JSON.stringify({v:1,orders,apiOrders});
const PRECOMPUTE_DIR=process.env.GEO_PRECOMPUTE_DIR||path.join(require('os').tmpdir(),'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR,{recursive:true});
const out=path.join(PRECOMPUTE_DIR,'sort_orders.json');
fs.writeFileSync(out,json);
console.log(`sort_orders: ${BIG.length} tables, json ${json.length} chars -> ${out}`);
