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
 'mass-graves':{file:'mass_graves',filters:['district_id','division_id','upazila_id','union_id','village_id','city_corporation_id']},
 postcodes:{file:'postcodes',filters:['division_id','district_id','upazila_id','postcode']},
 thanas:{file:'thanas',filters:['division_id','district_id','upazila_id']},
};
const cache={};
function norm(v){return String(v||'').normalize('NFC').trim().toLowerCase();}
const SEARCH_FIELDS=['name_bn','name_en','thana_en','thana_bn','upazila_en','postcode','wiki_title','mauza_en','ward','location_text'];
const PARENT_TABLES={division_id:'divisions',district_id:'districts',upazila_id:'upazilas'};
let parentNames=null;
function parentScore(row,term){
 if(!parentNames){parentNames={};for(const [f,t] of Object.entries(PARENT_TABLES)){parentNames[f]={};for(const r of load(t))parentNames[f][r.id]=[norm(r.name_bn),norm(r.name_en)];}}
 let best=null;
 for(const f of Object.keys(PARENT_TABLES)){
   const names=row[f]!=null&&parentNames[f][row[f]]; if(!names)continue;
   for(const v of names){ if(v&&v.includes(term)){const sc=v===term?3:4; if(best===null||sc<best)best=sc;} }
 }
 return best;
}
function score(row,term){
 let best=null;
 for(const f of SEARCH_FIELDS){
   const v=norm(row[f]); if(!v||!v.includes(term))continue;
   const name=(f==='name_bn'||f==='name_en');
   const s=v===term?0:v.startsWith(term)?(name?1:3):(name?2:4);
   if(best===null||s<best)best=s;
 }
 const ps=parentScore(row,term);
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
 const T={};const add=(t,id,r)=>{if(id==null)return;const k=t+':'+id;const o=T[k]||(T[k]={population_total:0,households_total:0,population_male_total:0,population_female_total:0,population_hijra_total:0});
  o.population_total+=Number(r.population)||0;o.households_total+=Number(r.households)||0;
  o.population_male_total+=Number(r.population_male)||0;o.population_female_total+=Number(r.population_female)||0;
  o.population_hijra_total+=Number(r.population_hijra)||0;};
 const unionUp={},muniUp={},upDist={},distDiv={},ccDist={};
 for(const u of load('upazilas'))upDist[u.id]=u.district_id;
 for(const d of load('districts'))distDiv[d.id]=d.division_id;
 for(const u of load('unions'))unionUp[u.id]=u.upazila_id;
 for(const m of load('municipalities'))muniUp[m.id]=m.upazila_id;
 for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
 const up=(upId,r)=>{if(upId==null)return;add('upazilas',upId,r);const d=upDist[upId];add('districts',d,r);add('divisions',distDiv[d],r);};
 for(const r of load('villages')){add('unions',r.union_id,r);add('special-units',r.special_unit_id,r);up(unionUp[r.union_id],r);}
 for(const r of load('city_areas')){add('city-corporations',r.city_corporation_id,r);const d=ccDist[r.city_corporation_id];add('districts',d,r);add('divisions',distDiv[d],r);}
 for(const r of load('municipality_areas')){add('municipalities',r.municipality_id,r);up(muniUp[r.municipality_id],r);}
 totalsCache=T;return T;
}
let parentCache=null;
function parents(){
 if(parentCache)return parentCache;
 const byId={};
 for(const [t,cfg] of Object.entries(TABLES)){byId[t]={};for(const r of load(cfg.file))byId[t][r.id]=r;}
 parentCache=byId;return byId;
}
// Add resolved ancestor ids/names so list tables can show dynamic columns
// (ইউনিয়ন/উপজেলা/জেলা/বিভাগ/সিটি কর্পোরেশন/পৌরসভা) without extra requests.
function enrich(table,row){
 if(!row)return row;
 const P=parents(),out={...row};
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
 const up=out.upazila_id?P.upazilas[out.upazila_id]:null;
 if(up&&out.district_id==null)out.district_id=up.district_id;
 const dist=out.district_id?P.districts[out.district_id]:null;
 if(dist&&out.division_id==null)out.division_id=dist.division_id;
 if(row.population==null){const t=totals()[table+':'+row.id];if(t)Object.assign(out,t);}
 return out;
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

function pagination(q,total){
 const perPage=Math.max(1,Math.min(parseInt(q.perPage||q.limit)||100,1000));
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
     endpoints:Object.keys(TABLES).map(t=>'/api/'+t).concat(['/api/search?q=তালশহর']),
     counts:Object.fromEntries(Object.entries(TABLES).map(([k,v])=>[k,load(v.file).length]))});
 }
 if(parts[0]==='search'){
   const term=norm(q.q);
   if(!term)return send(res,400,{error:'q parameter required'});
   const scored=[];
   for(const [table,cfg] of Object.entries(TABLES)){
     for(const row of load(cfg.file)){
       const s=score(row,term);
       if(s!==null)scored.push({s,table,row});
     }
   }
   scored.sort((a,b)=>a.s-b.s||nameLen(a.row)-nameLen(b.row));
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
   return send(res,200,{data:enrich(parts[0],row)});
 }
 let filtered=rows;
 for(const f of cfg.filters){
   if(q[f]!==undefined)filtered=filtered.filter(r=>String(r[f])===String(q[f]));
 }
 if(q.q){
   const term=norm(q.q);
   filtered=filtered.map(r=>({s:score(r,term),r})).filter(x=>x.s!==null)
     .sort((a,b)=>a.s-b.s||nameLen(a.r)-nameLen(b.r)).map(x=>x.r);
 }
 const page=pagination(q,filtered.length);
 const data=filtered.slice(page.offset,page.offset+page.perPage).map(r=>enrich(parts[0],r));
 return send(res,200,{data,pagination:page});
};
