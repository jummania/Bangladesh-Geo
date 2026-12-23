const fs=require('fs'),path=require('path'),zlib=require('zlib');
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
function load(name){
 if(cache[name])return cache[name];
 const dir=path.join(__dirname,'..','data');
 const parts=fs.readdirSync(dir).filter(f=>f.startsWith(name+'.json.gz.b64.part')).sort();
 const b64=parts.length?parts.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join(''):fs.readFileSync(path.join(dir,name+'.json.gz.b64'),'utf8');
 const data=JSON.parse(zlib.gunzipSync(Buffer.from(b64,'base64')).toString('utf8'));
 cache[name]=data;return data;
}
function send(res,code,obj){
 res.statusCode=code;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');
 res.end(JSON.stringify(obj));
}
module.exports=async(req,res)=>{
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
   const term=(q.q||'').trim().toLowerCase();
   if(!term)return send(res,400,{error:'q parameter required'});
   const limit=Math.min(parseInt(q.limit)||50,500);
   const results=[];
   for(const [table,cfg] of Object.entries(TABLES)){
     for(const row of load(cfg.file)){
       const bn=(row.name_bn||'').toLowerCase(),en=((row.name_en||'')+' '+(row.postcode||'')+' '+(row.upazila_en||'')+' '+(row.district_en||'')).toLowerCase();
       if(bn.includes(term)||en.includes(term)){results.push({table,...row});if(results.length>=limit)break;}
     }
     if(results.length>=limit)break;
   }
   return send(res,200,{data:results,count:results.length,q:q.q});
 }
 const cfg=TABLES[parts[0]];
 if(!cfg)return send(res,404,{error:'unknown endpoint',endpoints:Object.keys(TABLES)});
 const rows=load(cfg.file);
 const id=parts[1]||q.id;
 if(id){
   const row=rows.find(r=>String(r.id)===String(id));
   if(!row)return send(res,404,{error:'not found',id});
   return send(res,200,{data:row,count:1});
 }
 let filtered=rows;
 for(const f of cfg.filters){
   if(q[f]!==undefined)filtered=filtered.filter(r=>String(r[f])===String(q[f]));
 }
 if(q.q){
   const term=q.q.toLowerCase();
   filtered=filtered.filter(r=>(r.name_bn||'').toLowerCase().includes(term)||((r.name_en||'')+' '+(r.postcode||'')+' '+(r.upazila_en||'')+' '+(r.district_en||'')).toLowerCase().includes(term));
 }
 const total=filtered.length;
 const limit=Math.min(parseInt(q.limit)||100,1000);
 const offset=parseInt(q.offset)||0;
 const data=filtered.slice(offset,offset+limit);
 return send(res,200,{data,count:data.length,total,limit,offset});
};
