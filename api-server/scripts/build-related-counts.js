// Build temp precompute related_counts.json.gz — related-list counts per parent
// row, so a detail page need not cold-load every table to count its
// related sections (lightweight, 2026-12-28).
// Run after ANY data change (same rule as the search index):
//   node api-server/scripts/build-related-counts.js
// Counts use lib/page.js's own matchesParent semantics inverted:
// for each row, the ancestor ids it matches per parent field are
// collected through the same chain links, then tallied per related
// table. Verified against brute-force matchesParent in the build
// check (workspace/light_detail_search) before first ship.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const page=require('../lib/page');
const load=page._load,TABLES=page._TABLES,byId=page._byId;
const RELATED=page._RELATED,CHAIN_LINKS=page._CHAIN_LINKS,PLURAL_FIELD=page._PLURAL_FIELD;
const FIELDS=Object.keys(RELATED);
// Ancestor ids of a row for one parent field, mirroring
// matchesParent(row,field,value): direct field, plural array, then
// recursively through geographic chain links (depth cap 6).
const memo=new WeakMap();
function ancestors(row,field,depth){
  let byField=memo.get(row);
  if(byField&&byField[field])return byField[field];
  const out=new Set();
  if(row[field]!=null)out.add(row[field]);
  const plural=PLURAL_FIELD[field]&&row[PLURAL_FIELD[field]];
  if(Array.isArray(plural))for(const v of plural)out.add(v);
  if((depth||0)<6){
    for(const [link,table] of Object.entries(CHAIN_LINKS)){
      if(link===field||row[link]==null||!TABLES[table])continue;
      for(const id of (Array.isArray(row[link])?row[link]:[row[link]])){
        const parent=byId(table,id);
        if(parent)for(const v of ancestors(parent,field,(depth||0)+1))out.add(v);
      }
    }
  }
  if(!byField){byField={};memo.set(row,byField);}
  byField[field]=out;
  return out;
}
const counts={};
for(const field of FIELDS)counts[field]={};
counts['rivers']={}; // river detail counts
for(const [field,tables] of Object.entries(RELATED)){
  for(const t of tables){
    for(const row of load(TABLES[t].file)){
      for(const parentId of ancestors(row,field)){
        const byParent=counts[field][parentId]||(counts[field][parentId]={});
        byParent[t]=(byParent[t]||0)+1;
      }
    }
  }
}
// Rivers: distributaries (parent_river_id) and ports on the river.
for(const row of load('rivers')){
  if(row.parent_river_id==null)continue;
  const byParent=counts['rivers'][row.parent_river_id]||(counts['rivers'][row.parent_river_id]={});
  byParent['rivers']=(byParent['rivers']||0)+1;
}
for(const row of load('ports')){
  for(const riverId of row.river_ids||[]){
    const byParent=counts['rivers'][riverId]||(counts['rivers'][riverId]={});
    byParent.ports=(byParent.ports||0)+1;
  }
}
const json=JSON.stringify({v:1,counts});
const gz=zlib.gzipSync(Buffer.from(json,'utf8'),{level:9});
const PRECOMPUTE_DIR=process.env.GEO_PRECOMPUTE_DIR||path.join(require('os').tmpdir(),'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR,{recursive:true});
const out=path.join(PRECOMPUTE_DIR,'related_counts.json.gz');
fs.writeFileSync(out,gz);
const parents=Object.values(counts).reduce((a,c)=>a+Object.keys(c).length,0);
console.log(`related_counts: ${parents} parents, json ${json.length} chars, gz ${gz.length} bytes -> ${out}`);
