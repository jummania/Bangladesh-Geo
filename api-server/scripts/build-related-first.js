// Build temp precompute related_first.json — first 10 related row ids per
// division/district/upazila detail section (plain255, better way
// than runtime patching: the detail page's first page is known at
// build time, like related_counts and analysis_payload).
// Distinct district/division pages were ~0.8-1.7s cold because
// every section re-gunzipped + regex-scanned its table to collect
// the first 10 matching rows; with ids precomputed the page only
// extracts those rows. Page>1 / perPage>10 / ?q= / sort keep the
// old runtime path. Run after ANY data change:
//   node api-server/scripts/build-related-first.js
const fs=require('fs'),path=require('path');
const page=require('../lib/page');
const load=page._load,TABLES=page._TABLES,byId=page._byId;
const RELATED=page._RELATED,CHAIN_LINKS=page._CHAIN_LINKS,PLURAL_FIELD=page._PLURAL_FIELD;
const FIELDS=['division_id','district_id','upazila_id','union_id',
 'thana_id','city_corporation_id','municipality_id','special_unit_id',
 'postcode_id'];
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
const first={};
for(const field of FIELDS){
  first[field]={};
  for(const t of RELATED[field]){
    for(const row of load(TABLES[t].file)){
      for(const parentId of ancestors(row,field)){
        const byParent=first[field][parentId]||(first[field][parentId]={});
        const ids=byParent[t]||(byParent[t]=[]);
        if(ids.length<10)ids.push(row.id);
      }
    }
  }
}
const json=JSON.stringify({v:1,first});
const PRECOMPUTE_DIR=process.env.GEO_PRECOMPUTE_DIR||path.join(require('os').tmpdir(),'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR,{recursive:true});
const out=path.join(PRECOMPUTE_DIR,'related_first.json');
fs.writeFileSync(out,json);
const parents=Object.values(first).reduce((a,c)=>a+Object.keys(c).length,0);
console.log(`related_first: ${parents} parents, json ${json.length} chars -> ${out}`);
