// Build temp precompute aggregates.json.gz — child aggregates per parent row
// (Jumman, 2026-12-28: a mouza's villages' combined details ARE the
// mouza's details; same for every parent).
// Run after ANY data change (same rule as totals/search index):
//   node api-server/scripts/build-aggregates.js
// pop: mouza census totals from the villages / city areas /
//   municipality areas linked by mouza_id (BBS geo code match;
//   unmatched areas stay out, never guessed).
// sums: numeric sums of listed children per parent, using the same
//   ancestor semantics as related counts (matchesParent inverted).
//   A child whose smallest parent is unknown counts only under the
//   parents it is actually matched to — sums are of listed children.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const page=require('../lib/page');
const load=page._load,TABLES=page._TABLES,byId=page._byId;
const CHAIN_LINKS=page._CHAIN_LINKS,PLURAL_FIELD=page._PLURAL_FIELD;

// --- mouza census totals ---
const pop={};
for(const file of ['villages','city_areas','municipality_areas']){
  for(const r of load(file)){
    if(r.mouza_id==null)continue;
    const o=pop[r.mouza_id]||(pop[r.mouza_id]=[0,0,0,0,0]);
    o[0]+=Number(r.population)||0;o[1]+=Number(r.households)||0;
    o[2]+=Number(r.population_male)||0;o[3]+=Number(r.population_female)||0;
    o[4]+=Number(r.population_hijra)||0;
  }
}

// --- numeric child sums per parent ---
// [childTable, [[field, aggregateKey], ...], parentFields|null]
// null parentFields = every geographic parent field the row matches.
const SPECS=[
 ['primary-schools',[['teachers','primary_teachers'],['students','primary_students']],null],
 ['health-facilities',[['beds','health_beds']],null],
 ['medical-colleges',[['seats','medical_seats']],null],
 ['power-plants',[['capacity_mw','power_capacity_mw']],null],
 ['export-processing-zones',[['area_acres','epz_area_acres']],null],
 ['haors',[['area_ha','haor_area_ha']],['division_id','district_id','upazila_id']],
 ['bils',[['area_ha','bil_area_ha']],['division_id','district_id','upazila_id']],
 ['forests',[['area_ha','forest_area_ha']],['division_id','district_id','upazila_id']],
 ['islands',[['area_ha','island_area_ha']],['division_id','district_id','upazila_id']],
 ['chars',[['area_ha','char_area_ha']],['division_id','district_id','upazila_id']],
 ['hatbazars',[['chandina_viti_count','hatbazar_chandina_viti'],['area_acres','hatbazar_area_acres']],null],
];
const PARENT_TABLE={division_id:'divisions',district_id:'districts',
 upazila_id:'upazilas',union_id:'unions',thana_id:'thanas',
 municipality_id:'municipalities',city_corporation_id:'city-corporations',
 village_id:'villages',city_area_id:'city-areas',
 municipality_area_id:'municipality-areas',mouza_id:'mouzas',
 special_unit_id:'special-units',postcode_id:'postcodes'};
const GEO_FIELDS=Object.keys(PARENT_TABLE);

// Ancestor ids of a row for one parent field (mirrors matchesParent).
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
const sums={};
const addSum=(table,id,key,value)=>{
  if(value==null||!Number.isFinite(Number(value)))return;
  const k=table+':'+id;const o=sums[k]||(sums[k]={});
  o[key]=Math.round(((o[key]||0)+Number(value))*1000)/1000;
};
for(const [table,fields,parentFields] of SPECS){
  for(const row of load(TABLES[table].file)){
    for(const field of (parentFields||GEO_FIELDS)){
      const parentTable=PARENT_TABLE[field];
      for(const parentId of ancestors(row,field))
        for(const [f,key] of fields)addSum(parentTable,parentId,key,row[f]);
    }
  }
}
// Rivers: distributary length under the parent river only (a river
// spanning districts would double-count its length geographically).
for(const row of load('rivers'))
  if(row.parent_river_id!=null)
    addSum('rivers',row.parent_river_id,'distributary_length_km',row.length_km);

const json=JSON.stringify({v:1,pop,sums});
const gz=zlib.gzipSync(Buffer.from(json,'utf8'),{level:9});
const PRECOMPUTE_DIR=process.env.GEO_PRECOMPUTE_DIR||path.join(require('os').tmpdir(),'bangladesh-geo-precomputes');
fs.mkdirSync(PRECOMPUTE_DIR,{recursive:true});
const out=path.join(PRECOMPUTE_DIR,'aggregates.json.gz');
fs.writeFileSync(out,gz);
console.log(`aggregates: mouza pop ${Object.keys(pop).length}, sum parents ${Object.keys(sums).length}, json ${json.length} chars, gz ${gz.length} bytes -> ${out}`);
