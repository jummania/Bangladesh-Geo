const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const TABLES={
 divisions:{file:'divisions',filters:[]},
 districts:{file:'districts',filters:['division_id']},
 upazilas:{file:'upazilas',filters:['district_id']},
 unions:{file:'unions',filters:['upazila_id']},
 villages:{file:'villages',filters:['union_id','special_unit_id']},
 'city-corporations':{file:'city_corporations',filters:['district_id','division_id']},
 'city-areas':{file:'city_areas',filters:['city_corporation_id']},
 municipalities:{file:'municipalities',filters:['district_id','division_id','upazila_id']},
 'municipality-areas':{file:'municipality_areas',filters:['municipality_id']},
 'special-units':{file:'special_units',filters:['upazila_id']},
 'mass-graves':{file:'mass_graves',filters:['district_id','division_id','upazila_id','union_id','village_id','thana_id','city_area_id','city_corporation_id','municipality_id','municipality_area_id']},
 postcodes:{file:'postcodes',filters:['division_id','district_id','upazila_id','postcode']},
 thanas:{file:'thanas',filters:['division_id','district_id','upazila_id','city_corporation_id']},
 'post-offices':{file:'post_offices',filters:['division_id','district_id','thana_id','upazila_id','postcode','postcode_id','type']},
 'tourist-places':{file:'tourist_places',filters:['division_id','district_id','upazila_id','thana_id','union_id','village_id','city_area_id','municipality_id','municipality_area_id']},
 rivers:{file:'rivers',filters:['district_ids','division_ids','upazila_ids','parent_river_id']},
 haors:{file:'haors',filters:['district_ids','division_ids','upazila_ids']},
 bils:{file:'bils',filters:['district_ids','division_ids','upazila_ids']},
 islands:{file:'islands',filters:['district_ids','division_ids','upazila_ids']},
 chars:{file:'chars',filters:['district_ids','division_ids','upazila_ids']},
 hills:{file:'hills',filters:['district_ids','division_ids','upazila_ids']},
 'hill-divisions':{file:'hill_divisions',filters:['hill_id','division_id']},
 'hill-districts':{file:'hill_districts',filters:['hill_id','district_id']},
 'hill-upazilas':{file:'hill_upazilas',filters:['hill_id','upazila_id']},
 waterfalls:{file:'waterfalls',filters:['district_ids','division_ids','upazila_ids']},
 forests:{file:'forests',filters:['district_ids','division_ids','upazila_ids']},
 'railway-stations':{file:'railway_stations',filters:['district_ids','division_ids','upazila_ids','thana_id','union_id','village_id','city_area_id','municipality_id','municipality_area_id','city_corporation_id','station_code']},
 'railway-station-divisions':{file:'railway_station_divisions',filters:['railway_station_id','division_id']},
 'railway-station-districts':{file:'railway_station_districts',filters:['railway_station_id','district_id']},
 'railway-station-upazilas':{file:'railway_station_upazilas',filters:['railway_station_id','upazila_id']},
 airports:{file:'airports',filters:['district_ids','division_ids','upazila_ids','thana_id','union_id','city_area_id','municipality_id']},
 'airport-divisions':{file:'airport_divisions',filters:['airport_id','division_id']},
 'airport-districts':{file:'airport_districts',filters:['airport_id','district_id']},
 'airport-upazilas':{file:'airport_upazilas',filters:['airport_id','upazila_id']},
 ports:{file:'ports',filters:['district_ids','division_ids','upazila_ids','thana_id','union_id','municipality_id','type']},
 'port-rivers':{file:'port_rivers',filters:['port_id','river_id']},
 'port-divisions':{file:'port_divisions',filters:['port_id','division_id']},
 'port-districts':{file:'port_districts',filters:['port_id','district_id']},
 'port-upazilas':{file:'port_upazilas',filters:['port_id','upazila_id']},
 universities:{file:'universities',filters:['district_ids','division_ids','upazila_ids','thana_id','union_id','city_area_id','village_id','municipality_id','municipality_area_id']},
 'universitie-divisions':{file:'university_divisions',filters:['university_id','division_id']},
 'universitie-districts':{file:'university_districts',filters:['university_id','district_id']},
 'universitie-upazilas':{file:'university_upazilas',filters:['university_id','upazila_id']},
 'forest-divisions':{file:'forest_divisions',filters:['forest_id','division_id']},
 'forest-districts':{file:'forest_districts',filters:['forest_id','district_id']},
 'forest-upazilas':{file:'forest_upazilas',filters:['forest_id','upazila_id']},
 'waterfall-divisions':{file:'waterfall_divisions',filters:['waterfall_id','division_id']},
 'waterfall-districts':{file:'waterfall_districts',filters:['waterfall_id','district_id']},
 'waterfall-upazilas':{file:'waterfall_upazilas',filters:['waterfall_id','upazila_id']},
 'island-divisions':{file:'island_divisions',filters:['island_id','division_id']},
 'island-districts':{file:'island_districts',filters:['island_id','district_id']},
 'island-upazilas':{file:'island_upazilas',filters:['island_id','upazila_id']},
 'char-divisions':{file:'char_divisions',filters:['char_id','division_id']},
 'char-districts':{file:'char_districts',filters:['char_id','district_id']},
 'char-upazilas':{file:'char_upazilas',filters:['char_id','upazila_id']},
 'bil-divisions':{file:'bil_divisions',filters:['bil_id','division_id']},
 'bil-districts':{file:'bil_districts',filters:['bil_id','district_id']},
 'bil-upazilas':{file:'bil_upazilas',filters:['bil_id','upazila_id']},
 'river-divisions':{file:'river_divisions',filters:['river_id','division_id']},
 'river-districts':{file:'river_districts',filters:['river_id','district_id']},
 'river-upazilas':{file:'river_upazilas',filters:['river_id','upazila_id']},
 'haor-divisions':{file:'haor_divisions',filters:['haor_id','division_id']},
 'haor-districts':{file:'haor_districts',filters:['haor_id','district_id']},
 'haor-upazilas':{file:'haor_upazilas',filters:['haor_id','upazila_id']},
};
const cache={};
const collator=new Intl.Collator('bn',{numeric:true});
function norm(v){return String(v||'').normalize('NFC').trim().toLowerCase();}
// Bengali spelling-variant folding for search (Jumman, 2026-12-27):
// searching পুথাই must find পূথাই. Fold term and haystack alike:
// উ/ূ, ই/ী, ণ/ন, শ/ষ/স, ড়/ঢ়/র, য়/য, chandrabindu optional.
// Exact (unfolded) matches keep their scores and always rank first;
// folded-only matches score +5. Folded matching needs a >=3-char term
// so 1-2 letter queries do not flood with variant hits.
function foldBn(s){return String(s||'')
 .replace(/ড়/g,'র').replace(/ঢ়/g,'র').replace(/য়/g,'য')
 .replace(/ঊ/g,'উ').replace(/ূ/g,'ু')
 .replace(/ঈ/g,'ই').replace(/ী/g,'ি')
 .replace(/ণ/g,'ন').replace(/[শষ]/g,'স')
 .replace(/[\u0981\u200c\u200d]/g,'');}
const foldTerm=term=>{const f=foldBn(term);return f.length>=3?f:null;};
const SEARCH_FIELDS=['name_bn','name_en','thana_en','thana_bn','upazila_en','postcode','mauza_en','ward','location_text'];
const PARENT_TABLES={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',thana_id:'thanas',union_id:'unions'};
let parentNames=null;
function ensureParentNames(){
 if(!parentNames){parentNames={};for(const [f,t] of Object.entries(PARENT_TABLES)){parentNames[f]={};for(const r of load(t))parentNames[f][r.id]=[norm(r.name_bn),norm(r.name_en),foldBn(norm(r.name_bn)),foldBn(norm(r.name_en))];}}
}
function parentScore(row,term,ft){
 ensureParentNames();
 let best=null;
 for(const f of Object.keys(PARENT_TABLES)){
   const names=row[f]!=null&&parentNames[f][row[f]]; if(!names)continue;
   for(let i=0;i<2;i++){ const v=names[i];
     if(v&&v.includes(term)){const sc=v===term?3:4; if(best===null||sc<best)best=sc;}
     else if(ft&&names[i+2]&&names[i+2].includes(ft)){const sc=names[i+2]===ft?8:9; if(best===null||sc<best)best=sc;}
   }
 }
 return best;
}
const normCache=new WeakMap();
function score(row,term,ft){
 let best=null;
 let entry=normCache.get(row);
 if(!entry){
   const vals=SEARCH_FIELDS.map(f=>norm(row[f]));
   const fvals=vals.map(foldBn);
   // Joined haystack (own fields + parent names) for one includes() reject:
   // most rows don't match, so avoid 10 field checks + parent lookups per row.
   ensureParentNames();
   const pn=[],fpn=[];for(const f of Object.keys(PARENT_TABLES)){const n=row[f]!=null&&parentNames[f][row[f]];if(n){pn.push(n[0],n[1]);fpn.push(n[2],n[3]);}}
   entry={vals,fvals,joined:vals.concat(pn).join('\n'),fjoined:fvals.concat(fpn).join('\n')};normCache.set(row,entry);
 }
 if(!term.includes('\n')&&!entry.joined.includes(term)&&!(ft&&entry.fjoined.includes(ft)))return null;
 const vals=entry.vals;
 for(let i=0;i<SEARCH_FIELDS.length;i++){
   const f=SEARCH_FIELDS[i],v=vals[i]; if(!v)continue;
   const name=(f==='name_bn'||f==='name_en');
   if(v.includes(term)){
     const s=v===term?0:v.startsWith(term)?(name?1:3):(name?2:4);
     if(best===null||s<best)best=s;
   }else if(ft&&entry.fvals[i].includes(ft)){
     const fv=entry.fvals[i];
     const s=(fv===ft?0:fv.startsWith(ft)?(name?1:3):(name?2:4))+5;
     if(best===null||s<best)best=s;
   }
 }
 const ps=parentScore(row,term,ft);
 return best===null?ps:(ps===null?best:Math.min(best,ps));
}
function nameLen(row){return Math.min(norm(row.name_bn).length||999,norm(row.name_en).length||999);}
function load(name){
 if(cache[name])return cache[name];
 const dir=path.join(__dirname,'..','data');
 const parts=fs.readdirSync(dir).filter(f=>f.startsWith(name+'.json.gz.b64.part')).sort();
 const b64=parts.length?parts.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join(''):fs.readFileSync(path.join(dir,name+'.json.gz.b64'),'utf8');
 const data=JSON.parse(zlib.gunzipSync(Buffer.from(b64,'base64')).toString('utf8'));
 cache[name]=data;return data;
}
let totalsCache=null;
function totals(){
 if(totalsCache)return totalsCache;
 // Precomputed totals (data/totals.json.gz.b64, regenerate when data changes):
 // avoids decoding villages/city/municipality areas just for parent totals.
 try{const raw=load('totals');const T={};
   for(const [k,v] of Object.entries(raw))T[k]={population_total:v[0],households_total:v[1],
     population_male_total:v[2],population_female_total:v[3],population_hijra_total:v[4]};
   totalsCache=T;return T;}catch(e){/* fall through to compute */}
 const T={};const add=(t,id,r)=>{if(id==null)return;const k=t+':'+id;const o=T[k]||(T[k]={population_total:0,households_total:0,population_male_total:0,population_female_total:0,population_hijra_total:0});
  o.population_total+=Number(r.population)||0;o.households_total+=Number(r.households)||0;
  o.population_male_total+=Number(r.population_male)||0;o.population_female_total+=Number(r.population_female)||0;
  o.population_hijra_total+=Number(r.population_hijra)||0;};
 const unionUp={},muniUp={},upDist={},distDiv={},ccDist={},specUp={};
 for(const u of load('upazilas'))upDist[u.id]=u.district_id;
 for(const d of load('districts'))distDiv[d.id]=d.division_id;
 for(const u of load('unions'))unionUp[u.id]=u.upazila_id;
 for(const m of load('municipalities'))muniUp[m.id]=m.upazila_id;
 for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
 for(const s of load('special_units'))specUp[s.id]=s.upazila_id;
 const up=(upId,r)=>{if(upId==null)return;add('upazilas',upId,r);const d=upDist[upId];add('districts',d,r);add('divisions',distDiv[d],r);};
 for(const r of load('villages')){add('unions',r.union_id,r);add('special-units',r.special_unit_id,r);up(unionUp[r.union_id]||specUp[r.special_unit_id],r);}
 for(const r of load('city_areas')){add('city-corporations',r.city_corporation_id,r);const d=ccDist[r.city_corporation_id];add('districts',d,r);add('divisions',distDiv[d],r);}
 for(const r of load('municipality_areas')){add('municipalities',r.municipality_id,r);up(muniUp[r.municipality_id],r);}
 totalsCache=T;return T;
}
const parentCache={};
function parents(table){
 if(table){ if(!parentCache[table]){parentCache[table]={};for(const r of load(TABLES[table].file))parentCache[table][r.id]=r;} return parentCache[table]; }
 const byId={};for(const t of Object.keys(TABLES))byId[t]=parents(t);return byId;
}
// Add resolved ancestor ids/names so list tables can show dynamic columns
// (ইউনিয়ন/উপজেলা/জেলা/বিভাগ/সিটি কর্পোরেশন/পৌরসভা) without extra requests.
function enrich(table,row,full){
 if(!row)return row;
 const P={unions:row.union_id?parents('unions'):{},municipalities:row.municipality_id?parents('municipalities'):{},'city-corporations':row.city_corporation_id?parents('city-corporations'):{},upazilas:{},districts:{},divisions:{}};const out={...row};
 const union=row.union_id?P.unions[row.union_id]:null;
 if(union){out.union_bn=union.name_bn;out.union_en=union.name_en;
   if(out.upazila_id==null)out.upazila_id=union.upazila_id;}
 const muni=row.municipality_id?P.municipalities[row.municipality_id]:null;
 if(muni){out.municipality_bn=muni.name_bn;out.municipality_en=muni.name_en;
   if(out.upazila_id==null)out.upazila_id=muni.upazila_id;
   if(out.district_id==null)out.district_id=muni.district_id;}
 const cc=row.city_corporation_id?P['city-corporations'][row.city_corporation_id]:null;
 if(cc){out.city_corporation_bn=cc.name_bn;out.city_corporation_en=cc.name_en;
   if(out.district_id==null)out.district_id=cc.district_id;
   if(out.division_id==null)out.division_id=cc.division_id;}
 const pr=row.parent_river_id?parents('rivers')[row.parent_river_id]:null;
 if(pr){out.parent_river_bn=pr.name_bn;out.parent_river_en=pr.name_en;}
 // Port rivers (port_rivers junction): resolved names for the list নদী column.
 if(Array.isArray(row.river_ids)&&row.river_ids.length)out.rivers=row.river_ids.map(id=>{const x=parents('rivers')[id];return x?{id:x.id,name_bn:x.name_bn||null,name_en:x.name_en||null}:null;}).filter(Boolean);
 const th=row.thana_id?parents('thanas')[row.thana_id]:null;
 if(th){out.thana_bn=th.name_bn;out.thana_en=th.name_en;}
 // City areas: thana is text-only in data; expose exact evidenced
 // resolution (unique thana, Bengali+English names exact, district of
 // the row's city corporation) so the UI can link it. No guess when
 // unresolved — field absent (Round5 R5-6, mirrors page.js).
 if(table==='city-areas'&&row.thana_bn&&row.thana_en){
   const ccRow=row.city_corporation_id?parents('city-corporations')[row.city_corporation_id]:null;
   if(ccRow){const cands=load('thanas').filter(t=>t.district_id===ccRow.district_id
     &&t.name_bn===row.thana_bn&&t.name_en===row.thana_en);
     if(cands.length===1)out.thana_resolved_id=cands[0].id;}}
 const up=out.upazila_id?parents('upazilas')[out.upazila_id]:null;
 if(up&&out.district_id==null)out.district_id=up.district_id;
 const dist=out.district_id?parents('districts')[out.district_id]:null;
 if(dist&&out.division_id==null)out.division_id=dist.division_id;
 // Nearest parent (Jumman, 2026-12-26): always the closest known parent —
 // union/thana/upazila before district/division, so the chain upward can
 // always be derived; a big parent alone hides the smaller ones.
 const np=nearestParent(table,out);
 if(np)out.nearest_parent=np;
 if(!full){delete out.description;delete out.description_bn;delete out.description_en;}
 if(row.population==null){const t=totals()[table+':'+row.id];if(t)Object.assign(out,t);}
 return out;
}
function nearestParent(table,row){
 const one=(t,id)=>{const r=id!=null&&TABLES[t]?parents(t)[id]:null;
   return r?{table:t,id:r.id,name_bn:r.name_bn||null,name_en:r.name_en||null}:null;};
 const many=(t,ids)=>{const list=(ids||[]).map(id=>one(t,id)).filter(Boolean);
   return list.length?{table:t,ids:list.map(x=>x.id),
     name_bn:list.map(x=>x.name_bn||x.name_en).join(', '),
     name_en:list.map(x=>x.name_en||x.name_bn).join(', ')}:null;};
 if(table==='divisions')return null;
 return one('villages',row.village_id)||one('municipality-areas',row.municipality_area_id)||one('city-areas',row.city_area_id)||one('unions',row.union_id)
  ||one('thanas',row.thana_id)||one('municipalities',row.municipality_id)
  ||one('city-corporations',row.city_corporation_id)
  ||one('rivers',row.parent_river_id)
  ||many('upazilas',row.upazila_ids)||one('upazilas',row.upazila_id)
  ||many('districts',row.district_ids)||one('districts',row.district_id)
  ||many('divisions',row.division_ids)||one('divisions',row.division_id);
}
let currentReq=null;
function send(res,code,obj){
 const body=code===204?'':JSON.stringify(obj);
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
 if(code===200&&body){
   const etag='"'+crypto.createHash('sha1').update(body).digest('base64url')+'"';
   res.setHeader('ETag',etag);
   if(currentReq&&currentReq.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 }
 res.statusCode=code;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.end(body);
}

// ?sort=<column>&order=asc|desc — same keys as the UI table headers.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','status','location','postcode','length_km','source_mouth','outfall_mouth','area_ha','nearest_parent','parent_river','river','height_m']);
function sortValue(table,row,key){
 const place=(t,id)=>{const r=id!=null?parents(t)[id]:null;return r?(r.name_bn||r.name_en):null;};
 const union=row.union_id?parents('unions')[row.union_id]:null;
 const muni=row.municipality_id?parents('municipalities')[row.municipality_id]:null;
 const cc=row.city_corporation_id?parents('city-corporations')[row.city_corporation_id]:null;
 const upazila_id=row.upazila_id||(union&&union.upazila_id)||(muni&&muni.upazila_id)||null;
 const up=upazila_id?parents('upazilas')[upazila_id]:null;
 const district_id=row.district_id||(muni&&muni.district_id)||(cc&&cc.district_id)||(up&&up.district_id)||null;
 const dist=district_id?parents('districts')[district_id]:null;
 const division_id=row.division_id||(cc&&cc.division_id)||(dist&&dist.division_id)||null;
 const total=f=>row[f]!=null?row[f]:((totals()[table+':'+row.id]||{})[f+'_total']??null);
 switch(key){
  case 'name_bn':return row.name_bn||row.name_en||null;
  case 'name_en':return row.name_en||row.name_bn||null;
  case 'population':return total('population');
  case 'households':return total('households');
  case 'formed_year':return row.formed_year!=null?Number(row.formed_year):null;
  case 'division':return place('divisions',division_id);
  case 'district':return place('districts',district_id);
  case 'upazila':return place('upazilas',upazila_id);
  case 'union':return place('unions',row.union_id);
  case 'city_corporation':return place('city-corporations',row.city_corporation_id);
  case 'municipality':return place('municipalities',row.municipality_id);
  case 'mauza':return row.mauza_en||row.mouza||null;
  case 'ward':return row.ward||null;
  case 'thana':return row.thana_bn||row.thana_en||null;
  case 'type':return row.type_bn||(Array.isArray(row.type)?row.type.join(', '):row.type)||null;
  case 'status':return row.status||null;
  case 'location':return row.location_text||null;
  case 'postcode':return row.postcode?Number(row.postcode):null;
  case 'area_ha':return row.area_ha!=null?Number(row.area_ha):null;
  case 'length_km':return row.length_km!=null?Number(row.length_km):null;
  case 'nearest_parent':{const np=nearestParent(table,row);return np?(np.name_bn||np.name_en):null;}
  case 'parent_river':return place('rivers',row.parent_river_id);
  case 'river':return place('rivers',(row.river_ids||[])[0]);
  case 'height_m':return row.height_m!=null?Number(row.height_m):null;
  case 'source_mouth':return row.source_mouth||null;
  case 'outfall_mouth':return row.outfall_mouth||null;
  default:return null;
 }
}
const sortCache=new WeakMap(); // full-table sort order, rows are immutable
function sortRows(table,rows,q){
 if(!SORT_KEYS.has(q.sort))return rows;
 const cacheKey=table+'|'+q.sort+'|'+(q.order==='desc'?'desc':'asc');
 let byKey=sortCache.get(rows);
 if(byKey&&byKey.has(cacheKey))return byKey.get(cacheKey);
 const dir=q.order==='desc'?-1:1;
 const sorted=rows.map((r,i)=>[r,i,sortValue(table,r,q.sort)]).sort((a,b)=>{
   const x=a[2],y=b[2];
   if(x==null&&y==null)return a[1]-b[1];
   if(x==null)return 1;
   if(y==null)return -1;
   const c=(typeof x==='number'&&typeof y==='number')?x-y
     :collator.compare(String(x),String(y));
   return c!==0?c*dir:a[1]-b[1];
 }).map(x=>x[0]);
 if(!byKey){byKey=new Map();sortCache.set(rows,byKey);}
 byKey.set(cacheKey,sorted);
 return sorted;
}
function pagination(q,total){
 // 10 per page by default; ?perPage= adjusts it, minimum 5, maximum 100.
 const perPage=Math.max(5,Math.min(parseInt(q.perPage||q.limit)||10,100));
 let currentPage,offset;
 if(q.page!==undefined){currentPage=Math.max(1,parseInt(q.page)||1);offset=(currentPage-1)*perPage;}
 else{offset=Math.max(0,parseInt(q.offset)||0);currentPage=Math.floor(offset/perPage)+1;}
 const totalPages=total===0?0:Math.ceil(total/perPage);
 const hasPrevious=currentPage>1&&totalPages>0;
 const hasNext=currentPage<totalPages;
 return {currentPage,perPage,total,totalPages,
   previousPage:hasPrevious?currentPage-1:null,
   nextPage:hasNext?currentPage+1:null,
   hasPrevious,hasNext,offset};
}
module.exports=async(req,res)=>{
 currentReq=req;
 if(req.method==='OPTIONS')return send(res,204,{});
 const url=new URL(req.url,'http://x');
 let parts=url.pathname.replace(/^\/api\/?/,'').split('/').filter(Boolean);
 if(url.searchParams.get('path'))parts=url.searchParams.get('path').split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);
 if(parts.length===0){
   return send(res,200,{name:'Bangladesh Geo API',version:'1.0.0',
     endpoints:Object.keys(TABLES).map(t=>'/api/'+t).concat(['/api/search?q=তালশহর','/api/analysis']),
     pagination:{defaultPerPage:10,minPerPage:5,maxPerPage:100},
     counts:{divisions:8,districts:64,upazilas:503,unions:4582,villages:90049,'city-corporations':13,'city-areas':4517,municipalities:325,'municipality-areas':10636,'special-units':12,'mass-graves':3069,postcodes:1404,thanas:639,'post-offices':9788,'tourist-places':2340,rivers:1415,haors:313,bils:2844,islands:108,chars:81,hills:35,waterfalls:40,forests:53,'railway-stations':571,airports:15,ports:84,universities:181}});
 }

 if(parts[0]==='analysis'){
   const T=totals();
   const dists=load('districts'),upas=load('upazilas'),unions=load('unions'),
     villages=load('villages'),tourist=load('tourist_places'),graves=load('mass_graves'),
     thanas=load('thanas'),postcodes=load('postcodes'),postOffices=load('post_offices');
   // Newer datasets: many-to-many rows counted in each district/division
   // they span (same basis as the /analysis page note).
   const nature={rivers:load('rivers'),haors:load('haors'),bils:load('bils'),
     islands:load('islands'),chars:load('chars'),hills:load('hills'),
     waterfalls:load('waterfalls'),forests:load('forests')};
   const services={railway_stations:load('railway_stations'),airports:load('airports'),
     ports:load('ports'),universities:load('universities')};
   const distDiv={},upaDist={},unionUpa={},specUpa={};
   for(const d of dists)distDiv[d.id]=d.division_id;
   for(const u of upas)upaDist[u.id]=u.district_id;
   for(const u of unions)unionUpa[u.id]=u.upazila_id;
   for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
   const villageUpa=v=>unionUpa[v.union_id]||specUpa[v.special_unit_id];
   const count=(rows,fn)=>{const c={};for(const r of rows){const k=fn(r);if(k!=null)c[k]=(c[k]||0)+1;}return c;};
   const stats=(level)=>{
     const K=level==='divisions'
       ?{district:d=>d.division_id,upazila:u=>distDiv[u.district_id],union:u=>distDiv[upaDist[u.upazila_id]],
         village:v=>distDiv[upaDist[villageUpa(v)]],tourist:t=>t.division_id,grave:g=>g.division_id,
         thana:t=>distDiv[t.district_id],postcode:t=>distDiv[t.district_id]}
       :{district:d=>d.id,upazila:u=>u.district_id,union:u=>upaDist[u.upazila_id],
         village:v=>upaDist[villageUpa(v)],tourist:t=>t.district_id,grave:g=>g.district_id,
         thana:t=>t.district_id,postcode:t=>t.district_id};
     const n={districts:count(dists,K.district),upazilas:count(upas,K.upazila),unions:count(unions,K.union),
       villages:count(villages,K.village),tourist_places:count(tourist,K.tourist),
       mass_graves:count(graves,K.grave),thanas:count(thanas,K.thana),postcodes:count(postcodes,K.postcode),
       post_offices:count(postOffices,r=>level==='divisions'?r.division_id:r.district_id)};
     const idField=level==='divisions'?'division_ids':'district_ids';
     const countIds=rows=>{const c={};for(const r of rows)for(const k of new Set(r[idField]||[]))c[k]=(c[k]||0)+1;return c;};
     for(const [k,rows] of Object.entries(nature))n[k]=countIds(rows);
     for(const [k,rows] of Object.entries(services))n[k]=countIds(rows);
     const rows=load(level).map(d=>{const t=T[level+':'+d.id]||{};
       const pop=t.population_total||0,hh=t.households_total||0;
       return {id:d.id,name_bn:d.name_bn,name_en:d.name_en,population:pop,households:hh,
         population_male:t.population_male_total||0,population_female:t.population_female_total||0,
         districts:n.districts[d.id]||0,upazilas:n.upazilas[d.id]||0,unions:n.unions[d.id]||0,
         villages:n.villages[d.id]||0,mass_graves:n.mass_graves[d.id]||0,thanas:n.thanas[d.id]||0,
         postcodes:n.postcodes[d.id]||0,tourist_places:n.tourist_places[d.id]||0,
         rivers:n.rivers[d.id]||0,haors:n.haors[d.id]||0,bils:n.bils[d.id]||0,
         islands:n.islands[d.id]||0,chars:n.chars[d.id]||0,hills:n.hills[d.id]||0,
         waterfalls:n.waterfalls[d.id]||0,forests:n.forests[d.id]||0,
         railway_stations:n.railway_stations[d.id]||0,airports:n.airports[d.id]||0,
         ports:n.ports[d.id]||0,universities:n.universities[d.id]||0,
         post_offices:n.post_offices[d.id]||0,
         mass_graves_share_percent:graves.length?+((n.mass_graves[d.id]||0)/graves.length*100).toFixed(2):null,
         post_offices_per_lakh:pop?+((n.post_offices[d.id]||0)/pop*100000).toFixed(2):null,
         avg_household_size:hh?+(pop/hh).toFixed(2):null,
         females_per_100_males:t.population_male_total?+(t.population_female_total/t.population_male_total*100).toFixed(1):null,
         villages_per_union:n.unions[d.id]?+((n.villages[d.id]||0)/n.unions[d.id]).toFixed(1):null};});
     const total=rows.reduce((a,r)=>a+r.population,0);
     for(const r of rows)r.population_share_percent=total?+(r.population/total*100).toFixed(2):0;
     return rows.sort((a,b)=>b.population-a.population);
   };
   const names={},nameDistricts={};
   for(const v of villages){const name=(v.name_bn||'').trim();if(!name)continue;
     names[name]=(names[name]||0)+1;
     (nameDistricts[name]=nameDistricts[name]||new Set()).add(upaDist[villageUpa(v)]);}
   const common_village_names=Object.entries(names).sort((a,b)=>b[1]-a[1]).slice(0,20)
     .map(([name,count])=>({name_bn:name,villages:count,districts:nameDistricts[name].size}));
   const decades={};
   const addDecade=(rows,key)=>{for(const r of rows){if(!r.formed_year)continue;
     const d=Math.floor(r.formed_year/10)*10;(decades[d]=decades[d]||{decade:d,districts:0,upazilas:0,unions:0})[key]++;}};
   addDecade(dists,'districts');addDecade(upas,'upazilas');addDecade(unions,'unions');
   return send(res,200,{data:{divisions:stats('divisions'),districts:stats('districts'),
     common_village_names,formed_by_decade:Object.values(decades).sort((a,b)=>a.decade-b.decade)}});
 }
 if(parts[0]==='search'){
   const term=norm(q.q);
   if(!term)return send(res,400,{error:'q parameter required'});
   const ft=foldTerm(term);
   const scored=[];
   for(const [table,cfg] of Object.entries(TABLES)){
     for(const row of load(cfg.file)){
       const s=score(row,term,ft);
       if(s!==null)scored.push({s,table,row,len:nameLen(row)});
     }
   }
   scored.sort((a,b)=>a.s-b.s||a.len-b.len);
   if(SORT_KEYS.has(q.sort)){ // sort within each table group, keep relevance order of groups
     const byTable={};for(const x of scored)(byTable[x.table]=byTable[x.table]||[]).push(x);
     for(const [t,xs] of Object.entries(byTable)){
       const sorted=sortRows(t,xs.map(x=>x.row),q);
       const pos=new Map(sorted.map((r,i)=>[r.id,i]));
       xs.sort((a,b)=>pos.get(a.row.id)-pos.get(b.row.id));
     }
     const seen=[];for(const x of scored)if(!seen.includes(x.table))seen.push(x.table);
     scored.length=0;for(const t of seen)scored.push(...byTable[t]);
   }
   const counts={};
   for(const x of scored)counts[x.table]=(counts[x.table]||0)+1;
   const page=pagination(q,scored.length);
   const data=scored.slice(page.offset,page.offset+page.perPage).map(x=>({table:x.table,...enrich(x.table,x.row)}));
   return send(res,200,{data,pagination:page,total:scored.length,counts_by_table:counts,q:q.q});
 }
 const cfg=TABLES[parts[0]];
 if(!cfg)return send(res,404,{error:'unknown endpoint',endpoints:Object.keys(TABLES)});
 const rows=load(cfg.file);
 const id=parts[1]||q.id;
 if(id){
   const row=rows.find(r=>String(r.id)===String(id));
   if(!row)return send(res,404,{error:'not found',id});
   return send(res,200,{data:enrich(parts[0],row,true)});
 }
 let filtered=rows;
 for(const f of cfg.filters){
   if(q[f]!==undefined)filtered=filtered.filter(r=>Array.isArray(r[f])?r[f].map(String).includes(String(q[f])):String(r[f])===String(q[f]));
 }
 if(q.q){
   const term=norm(q.q),ft=foldTerm(term);
   filtered=filtered.map(r=>({s:score(r,term,ft),r})).filter(x=>x.s!==null)
     .sort((a,b)=>a.s-b.s||nameLen(a.r)-nameLen(b.r)).map(x=>x.r);
 }
 filtered=sortRows(parts[0],filtered,q);
 const page=pagination(q,filtered.length);
 const data=filtered.slice(page.offset,page.offset+page.perPage).map(r=>enrich(parts[0],r));
 return send(res,200,{data,pagination:page});
};
