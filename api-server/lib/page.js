// Server-side meta injection + crawler prerender for UI routes.
// UI URL mirrors API: /villages/8191 here, /api/villages/8191 for JSON.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SITE='https://geo.jummania.com';
const TABLES={
 divisions:{file:'divisions',bn:'বিভাগ',en:'Division',pluralBn:'বিভাগসমূহ',pluralEn:'Divisions'},
 districts:{file:'districts',bn:'জেলা',en:'District',pluralBn:'জেলাসমূহ',pluralEn:'Districts'},
 upazilas:{file:'upazilas',bn:'উপজেলা',en:'Upazila',pluralBn:'উপজেলাসমূহ',pluralEn:'Upazilas'},
 unions:{file:'unions',bn:'ইউনিয়ন',en:'Union',pluralBn:'ইউনিয়নসমূহ',pluralEn:'Unions'},
 villages:{file:'villages',bn:'গ্রাম',en:'Village',pluralBn:'গ্রামসমূহ',pluralEn:'Villages'},
 'city-corporations':{file:'city_corporations',bn:'সিটি কর্পোরেশন',en:'City Corporation',pluralBn:'সিটি কর্পোরেশনসমূহ',pluralEn:'City Corporations'},
 'city-areas':{file:'city_areas',bn:'সিটি এলাকা',en:'City Area',pluralBn:'সিটি এলাকাসমূহ',pluralEn:'City Areas'},
 municipalities:{file:'municipalities',bn:'পৌরসভা',en:'Municipality',pluralBn:'পৌরসভাসমূহ',pluralEn:'Municipalities'},
 'municipality-areas':{file:'municipality_areas',bn:'পৌর এলাকা',en:'Municipality Area',pluralBn:'পৌর এলাকাসমূহ',pluralEn:'Municipality Areas'},
 'special-units':{file:'special_units',bn:'বিশেষ ইউনিট',en:'Special Unit',pluralBn:'বিশেষ ইউনিটসমূহ',pluralEn:'Special Units'},
 'mass-graves':{file:'mass_graves',bn:'গণকবর',en:'Mass Grave',pluralBn:'গণকবরসমূহ',pluralEn:'Mass Graves'},
 postcodes:{file:'postcodes',bn:'পোস্টকোড',en:'Postcode',pluralBn:'পোস্টকোডসমূহ',pluralEn:'Postcodes'},
 thanas:{file:'thanas',bn:'থানা',en:'Thana',pluralBn:'থানাসমূহ',pluralEn:'Thanas'},
};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
};
const cache={};
function load(name){
 if(cache[name])return cache[name];
 const dir=path.join(__dirname,'..','data');
 const parts=fs.readdirSync(dir).filter(f=>f.startsWith(name+'.json.gz.b64.part')).sort();
 const b64=parts.length?parts.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('')
   :fs.readFileSync(path.join(dir,name+'.json.gz.b64'),'utf8');
 const data=JSON.parse(zlib.gunzipSync(Buffer.from(b64,'base64')).toString('utf8'));
 cache[name]=data;return data;
}
let template=null;
function getTemplate(){
 if(!template)template=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
 return template;
}
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const byId=(table,id)=>id==null?null:load(TABLES[table].file).find(r=>r.id===Number(id))||null;
const nm=r=>r?(r.name_bn||r.name_en||('#'+r.id)):null;
const nmEn=r=>r?(r.name_en||r.name_bn||('#'+r.id)):null;

// Full parent chain, nearest first: [{table,row}]
function parents(table,row){
 const out=[];const seen=new Set();
 const add=(t,r)=>{if(r&&!seen.has(t+':'+r.id)){seen.add(t+':'+r.id);out.push({table:t,row:r});}};
 let cur={table,row};
 for(let i=0;i<8;i++){
   const r=cur.row;let next=null;
   if(r.village_id&&cur.table!=='villages')next=['villages',byId('villages',r.village_id)];
   else if(r.union_id&&cur.table!=='unions')next=['unions',byId('unions',r.union_id)];
   else if(r.city_corporation_id&&cur.table!=='city-corporations')next=['city-corporations',byId('city-corporations',r.city_corporation_id)];
   else if(r.municipality_id&&cur.table!=='municipalities')next=['municipalities',byId('municipalities',r.municipality_id)];
   else if(r.upazila_id&&cur.table!=='upazilas')next=['upazilas',byId('upazilas',r.upazila_id)];
   else if(r.district_id&&cur.table!=='districts')next=['districts',byId('districts',r.district_id)];
   else if(r.division_id&&cur.table!=='divisions')next=['divisions',byId('divisions',r.division_id)];
   if(!next||!next[1])break;
   add(next[0],next[1]);cur={table:next[0],row:next[1]};
 }
 return out;
}

const bnNum=n=>Number(n).toLocaleString('bn-BD');
const bnYear=y=>String(y).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
const SOURCES={
 postcodes:'তথ্যসূত্র: ifahimreza/bangladesh-geojson পোস্টকোড তালিকা।',
 thanas:'তথ্যসূত্র: বাংলা উইকিপিডিয়ার বাংলাদেশের থানার তালিকা।',
 'mass-graves':'তথ্যসূত্র: সংগ্রামের নোটবুক ও মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের গণকবর/বধ্যভূমির তালিকা।',
};
const TAB_OF={divisions:'browse',districts:'browse',upazilas:'browse',unions:'browse',villages:'browse','city-corporations':'city','city-areas':'city',municipalities:'municipality','municipality-areas':'municipality','mass-graves':'massgraves',postcodes:'postcodes',thanas:'thanas'};
const sourceLine=t=>SOURCES[t]||'তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।';
const locative=name=>{name=String(name||'');return /[া]$/.test(name)?name+'য়':/[নরলগ]$/.test(name)?name+'ে':name+'তে';};
const parentLoc=p=>{const n=nm(p.row),t=TABLES[p.table].bn;const norm=x=>x.replace(/\u09df/g,'\u09af\u09bc');return locative(norm(n).includes(norm(t))?n:n+' '+t);};
// Human sentence: "চতুল ইউনিয়নে এখন পর্যন্ত তালিকাভুক্ত ২৪টি গ্রাম:"
function listSentence(table,total,parentRow){
 const cfg=TABLES[table];
 const where=parentRow?locative(nm(parentRow)):'বাংলাদেশে';
 return `${where} এখন পর্যন্ত তালিকাভুক্ত ${bnNum(total)}টি ${cfg.bn}:`;
}

// Excel/API population totals for parent rows (computed from child rows).
function aggregate(table,row){
 if(row.population!=null)return null;
 let rows=null;
 const villages=()=>load('villages');
 if(table==='unions')rows=villages().filter(r=>r.union_id===row.id);
 else if(table==='special-units')rows=villages().filter(r=>r.special_unit_id===row.id);
 else if(table==='city-corporations')rows=load('city_areas').filter(r=>r.city_corporation_id===row.id);
 else if(table==='municipalities')rows=load('municipality_areas').filter(r=>r.municipality_id===row.id);
 else if(table==='upazilas'){const u=new Set(load('unions').filter(r=>r.upazila_id===row.id).map(r=>r.id));
   const m=new Set(load('municipalities').filter(r=>r.upazila_id===row.id).map(r=>r.id));
   rows=villages().filter(r=>u.has(r.union_id))
     .concat(load('municipality_areas').filter(r=>m.has(r.municipality_id)));}
 else if(table==='districts'){const up=new Set(load('upazilas').filter(r=>r.district_id===row.id).map(r=>r.id));
   const u=new Set(load('unions').filter(r=>up.has(r.upazila_id)).map(r=>r.id));
   const cc=new Set(load('city_corporations').filter(r=>r.district_id===row.id).map(r=>r.id));
   const m=new Set(load('municipalities').filter(r=>r.district_id===row.id).map(r=>r.id));
   rows=villages().filter(r=>u.has(r.union_id))
     .concat(load('city_areas').filter(r=>cc.has(r.city_corporation_id)))
     .concat(load('municipality_areas').filter(r=>m.has(r.municipality_id)));}
 else if(table==='divisions'){const d=new Set(load('districts').filter(r=>r.division_id===row.id).map(r=>r.id));
   const up=new Set(load('upazilas').filter(r=>d.has(r.district_id)).map(r=>r.id));
   const u=new Set(load('unions').filter(r=>up.has(r.upazila_id)).map(r=>r.id));
   const cc=new Set(load('city_corporations').filter(r=>d.has(r.district_id)).map(r=>r.id));
   const m=new Set(load('municipalities').filter(r=>d.has(r.district_id)).map(r=>r.id));
   rows=villages().filter(r=>u.has(r.union_id))
     .concat(load('city_areas').filter(r=>cc.has(r.city_corporation_id)))
     .concat(load('municipality_areas').filter(r=>m.has(r.municipality_id)));}
 if(!rows||!rows.length)return null;
 const sum=f=>rows.reduce((a,r)=>a+(Number(r[f])||0),0);
 return {population:sum('population'),households:sum('households'),
   population_male:sum('population_male'),population_female:sum('population_female'),
   population_hijra:sum('population_hijra')};
}
function describeParts(table,row,chain){
 const cfg=TABLES[table];
 let first=`${nm(row)} একটি ${cfg.bn}`;
 if(chain.length)first+=`, যা ${chain.map(p=>parentLoc(p)).join(', ')} অবস্থিত`;
 first+='।';
 const agg=aggregate(table,row);
 const pop=row.population!=null?row:agg;
 const facts=[];
 if(pop&&pop.population!=null)facts.push(`${agg?'মোট জনসংখ্যা':'জনসংখ্যা'} ${bnNum(pop.population)} জন`);
 if(pop&&pop.population_male!=null)facts.push(`পুরুষ ${bnNum(pop.population_male)} জন`);
 if(pop&&pop.population_female!=null)facts.push(`নারী ${bnNum(pop.population_female)} জন`);
 if(pop&&pop.population_hijra!=null)facts.push(`হিজড়া ${bnNum(pop.population_hijra)} জন`);
 if(pop&&pop.households!=null)facts.push(`খানা ${bnNum(pop.households)}টি`);
 if(row.postcode)facts.push(`পোস্টকোড ${row.postcode}`);
 if(row.formed_year)facts.push(`গঠিত ${bnYear(row.formed_year)} সালে`);
 if(row.latitude!=null&&row.longitude!=null)facts.push(`অবস্থান ${row.latitude}, ${row.longitude}`);
 return [first,facts.length?facts.join(', ')+'।':''];
}
function describe(table,row,chain){return describeParts(table,row,chain).filter(Boolean).join(' ');}
// Remaining useful Excel/API fields, shown once as a plain fact list.
function detailFacts(table,row){
 const items=[];
 const add=(label,value)=>{if(value!=null&&value!=='')items.push([label,String(value)]);};
 const typeBn={mass_grave:'গণকবর',boddhobhumi:'বধ্যভূমি',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন'};
 if(Array.isArray(row.type))add('ধরন',row.type.map(t=>typeBn[t]||t).join(', '));
 else if(row.type)add('ধরন',typeBn[row.type]||row.type);
 add('ধরন',row.type_bn);
 add('ওয়ার্ড',row.ward);add('ওয়ার্ড কোড',row.ward_code);
 add('থানা',row.thana_bn||row.thana_en);add('থানা কোড',row.thana_code);
 add('মৌজা',row.mauza_en||row.mouza);add('মৌজা কোড',row.mauza_code);
 add('গ্রাম কোড',row.village_code);
 add('BBS কোড',row.bbs_code);
 add('অবস্থান (বিবরণ)',row.location_text);
 add('তারিখ',row.date);
 add('দাগ নম্বর',row.dag_no);add('খতিয়ান নম্বর',row.khatian_no);
 if(!row.district_id)add('জেলা (সূত্র অনুযায়ী)',row.district_name_source);
 if(!row.upazila_id)add('উপজেলা (সূত্র অনুযায়ী)',row.upazila_name_source);
 if(!row.village_id)add('গ্রাম (সূত্র অনুযায়ী)',row.village_name_source);
 add('আইডি',row.id);
 let html='';
 if(items.length)html+='<dl class="facts">'+items.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')+'</dl>';
 if(row.description)html+=`<h3>বিবরণ</h3><p>${esc(row.description)}</p>`;
 if(row.source_url)html+=`<p><a href="${esc(row.source_url)}" target="_blank" rel="noopener">মূল সূত্র</a></p>`;
 if(row.wiki_title)html+=`<p><a href="https://bn.wikipedia.org/wiki/${encodeURIComponent(row.wiki_title.replace(/ /g,'_'))}" target="_blank" rel="noopener">উইকিপিডিয়ায় পড়ুন</a></p>`;
 return html;
}
function render(meta,prerender,status){
 let html=getTemplate();
 if(!meta.keepHome)html=html.replace(/<!--home-->[\s\S]*?<!--\/home-->/,'');
 const rep=(re,val)=>{html=html.replace(re,val);};
 rep(/<title>[^<]*<\/title>/,`<title>${esc(meta.title)}</title>`);
 rep(/(<meta name="description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 rep(/(<link rel="canonical" href=")[^"]*(")/,`$1${esc(meta.canonical)}$2`);
 rep(/(<meta property="og:title" content=")[^"]*(")/,`$1${esc(meta.title)}$2`);
 rep(/(<meta property="og:description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 rep(/(<meta property="og:url" content=")[^"]*(")/,`$1${esc(meta.canonical)}$2`);
 rep(/(<meta name="twitter:title" content=")[^"]*(")/,`$1${esc(meta.title)}$2`);
 rep(/(<meta name="twitter:description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 if(meta.noindex)rep(/(<meta name="robots" content=")[^"]*(")/,'$1noindex,follow$2');
 if(meta.tab)html=html.replace(`class="tab" data-tab="${meta.tab}"`,`class="tab active" data-tab="${meta.tab}" aria-current="page"`);
 if(meta.jsonld)html=html.replace('</head>',
   `<script type="application/ld+json">${JSON.stringify(meta.jsonld).replace(/</g,'\\u003c')}</script>\n</head>`);
 if(prerender)html=html.replace('</main>',prerender+'\n</main>');
 return {html,status:status||200};
}
function pageInfo(q,total){
 const perPage=Math.min(1000,Math.max(1,parseInt(q.perPage,10)||100));
 const totalPages=Math.max(1,Math.ceil(total/perPage));
 const page=Math.min(totalPages,Math.max(1,parseInt(q.page,10)||1));
 return {page,perPage,totalPages,offset:(page-1)*perPage};
}
function pagerHtml(basePath,params,pg){
 if(pg.totalPages<=1)return '';
 const href=p=>{const u=new URLSearchParams(params);
   if(p>1)u.set('page',p);else u.delete('page');
   if(pg.perPage!==100)u.set('perPage',pg.perPage);else u.delete('perPage');
   const s=u.toString();return basePath+(s?'?'+s:'');};
 const prev=pg.page>1?`<a href="${esc(href(pg.page-1))}" rel="prev">← আগের</a>`:'<span aria-disabled="true">← আগের</span>';
 const next=pg.page<pg.totalPages?`<a href="${esc(href(pg.page+1))}" rel="next">পরের →</a>`:'<span aria-disabled="true">পরের →</span>';
 return `<nav class="pager" aria-label="পৃষ্ঠা">${prev} <span>পৃষ্ঠা ${bnNum(pg.page)} / ${bnNum(pg.totalPages)}</span> ${next}</nav>`;
}
function linkList(table,rows,pg,basePath,params){
 if(!rows.length)return '';
 const slice=pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60);
 const start=pg?pg.offset+1:1;
 const info=r=>{const f=[];if(r.population!=null)f.push(`জনসংখ্যা ${bnNum(r.population)}`);if(r.households!=null)f.push(`খানা ${bnNum(r.households)}`);if(r.postcode)f.push(`পোস্টকোড ${r.postcode}`);if(r.formed_year)f.push(`গঠিত ${bnYear(r.formed_year)}`);return f.length?` <span class="c-info">— ${esc(f.join(' · '))}</span>`:'';};
 return `<ol class="plain-list" start="${start}">`+slice.map(r=>
  `<li><a href="/${table}/${r.id}">${esc(nm(r))}${r.name_en&&r.name_bn?' ('+esc(r.name_en)+')':''}</a>${info(r)}</li>`).join('')+'</ol>'
  +(pg?pagerHtml(basePath,params||{},pg)
      :(rows.length>60?`<p>মোট ${bnNum(rows.length)}টির মধ্যে প্রথম ${bnNum(60)}টি দেখানো হলো। সম্পূর্ণ তালিকা API-তে পাওয়া যাবে।</p>`:''));
}
function itemListLd(table,rows,total,name,pg){
 const slice=pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60);
 const start=pg?pg.offset:0;
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:start+i+1,
   name:nm(r),url:`${SITE}/${table}/${r.id}`}))};
}

const SOURCES_PAGE=`<section class="seo-prerender sources-page" aria-labelledby="page-title"><h2 id="page-title">তথ্যসূত্র</h2>
<p>Bangladesh Geo-র তথ্য ঠিক কোন কোন জায়গা থেকে সংগ্রহ করা হয়েছে, তার তালিকা নিচে দেওয়া হলো। প্রতিটি তথ্য যাচাই করে parent-এর সাথে যুক্ত করা হয়েছে; অনিশ্চিত তথ্য অনুমান করে বসানো হয়নি।</p>
<ol>
<li><strong>জনশুমারি ও গৃহগণনা ২০২২ — বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS)</strong><br>৬৪ জেলার Excel ফাইল থেকে গ্রাম, মহল্লা, সিটি ও পৌর এলাকার ইংরেজি নাম, কোড, খানা ও জনসংখ্যা (নারী, পুরুষ, হিজড়া) নেওয়া হয়েছে। মোট ৯০,০৪৯টি গ্রাম এই তালিকা থেকেই এসেছে।<br><a href="https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220" target="_blank" rel="noopener">BBS জনশুমারি ২০২২-এর পৃষ্ঠা</a></li>
<li><strong>BBS জিওকোড তালিকা ২০১৭ (PDF)</strong><br>৬৪ জেলার জিওকোড PDF থেকে গ্রাম ও ইউনিয়নের বাংলা নাম নেওয়া হয়েছে।<br><a href="https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d" target="_blank" rel="noopener">BBS জিওকোড তালিকার পৃষ্ঠা</a></li>
<li><strong>BBS GIS / ArcGIS</strong><br>গ্রাম ও এলাকার অবস্থান (অক্ষাংশ, দ্রাঘিমাংশ) এবং ১৯ অঙ্কের জিওকোড এখান থেকে যাচাই করে নেওয়া হয়েছে।<br><a href="https://gis.gov.bd/geoportal-map" target="_blank" rel="noopener">gis.gov.bd</a></li>
<li><strong>ইউনিয়ন পরিষদের সরকারি ওয়েবসাইট</strong><br>৪,৫৬৮টি ইউনিয়ন পরিষদের gov.bd সাইট থেকে গ্রামের বাংলা নাম সংগ্রহ ও যাচাই করা হয়েছে। বরিশালের ক্ষেত্রে Barisalpedia-ও ব্যবহার করা হয়েছে, আর সন্দেহজনক নাম Wikipedia ও সংবাদমাধ্যম দিয়ে যাচাই করা হয়েছে।</li>
<li><strong>বাংলা উইকিপিডিয়া — থানার তালিকা</strong><br>৬৩৮টি থানার নাম ও জেলা এখান থেকে নেওয়া হয়েছে।<br><a href="https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE" target="_blank" rel="noopener">বাংলাদেশের থানার তালিকা</a></li>
<li><strong>ifahimreza/bangladesh-geojson — পোস্টকোড</strong><br>১,৩৪৯টি পোস্টকোড ও পোস্ট অফিসের নাম এখান থেকে নেওয়া হয়েছে।<br><a href="https://github.com/ifahimreza/bangladesh-geojson" target="_blank" rel="noopener">GitHub repository</a></li>
<li><strong>সংগ্রামের নোটবুক ও মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয় — গণকবর</strong><br>২,৭৬৮টি গণকবর ও বধ্যভূমির নাম, বিবরণ ও অবস্থান এই দুই সূত্র থেকে নেওয়া হয়েছে।<br><a href="https://songramernotebook.com/killing-fields" target="_blank" rel="noopener">সংগ্রামের নোটবুক</a></li>
<li><strong>Jummania-র নিজস্ব সংগ্রহ</strong><br>বিভাগ, জেলা, উপজেলা ও ইউনিয়নের মূল কাঠামো, গঠনের বছর, ওয়েবসাইটের ঠিকানা এবং অবস্থান Jummania-র হাতে তৈরি ডাটাবেজ থেকে এসেছে।</li>
</ol>
<p>কোনো তথ্যে ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a>-তে জানালে যাচাই করে ঠিক করা হবে।</p></section>`;

module.exports=async(req,res)=>{
 const url=new URL(req.url,'http://x');
 let parts=(url.searchParams.get('path')||url.pathname.replace(/^\//,'')).split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);delete q.path;
 let out;
 try{
  if(parts[0]==='sources'){
    out=render({title:'তথ্যসূত্র — Bangladesh Geo',
      description:'Bangladesh Geo-র তথ্য কোথা থেকে সংগ্রহ করা হয়েছে: BBS জনশুমারি ২০২২, জিওকোড ২০১৭, GIS, ইউনিয়ন পরিষদের সাইট, উইকিপিডিয়া, পোস্টকোড ও গণকবরের সূত্র।',
      canonical:SITE+'/sources',
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:'তথ্যসূত্র',url:SITE+'/sources',inLanguage:'bn'}},
      SOURCES_PAGE);
  }else if(parts[0]==='search'){
    const term=(q.q||'').trim();
    let body=`<section class="seo-prerender" aria-labelledby="page-title"><h2 id="page-title">খোঁজা হয়েছে “${esc(term)}”</h2>`;
    if(term){
      const needle=term.toLowerCase();const hits=[];
      for(const [table,cfg] of Object.entries(TABLES)){
        for(const r of load(cfg.file)){
          const fields=[r.name_bn,r.name_en,r.postcode,r.thana_bn,r.thana_en].filter(Boolean).map(String);
          let rank=-1;
          for(const f of fields){const v=f.toLowerCase();
            if(v===needle)rank=Math.max(rank,3);else if(v.startsWith(needle))rank=Math.max(rank,2);else if(v.includes(needle))rank=Math.max(rank,1);}
          if(rank>0)hits.push({table,r,rank});
        }
      }
      hits.sort((a,b)=>b.rank-a.rank);
      const total=hits.length,pg=pageInfo(q,total);
      const pageHits=hits.slice(pg.offset,pg.offset+pg.perPage);
      body+=`<p>মোট ${bnNum(total)} ফলাফল</p>`;
      let lastTable=null;
      for(const h of pageHits){
        if(h.table!==lastTable){if(lastTable)body+='</ol>';lastTable=h.table;
          body+=`<h3>${esc(TABLES[h.table].bn)} (${bnNum(hits.filter(x=>x.table===h.table).length)})</h3><ol class="plain-list">`;}
        body+=`<li><a href="/${h.table}/${h.r.id}">${esc(nm(h.r))}${h.r.name_en&&h.r.name_bn?' ('+esc(h.r.name_en)+')':''}</a></li>`;
      }
      if(lastTable)body+='</ol>';
      if(!total)body+='<p>কিছু পাওয়া যায়নি।</p>';
      body+=pagerHtml('/search',{q:term},pg);
      body+=`<p class="source-line">${esc(sourceLine('villages'))} বিস্তারিত <a href="/sources">তথ্যসূত্র</a> পাতায়।</p>`;
    }
    body+=`<p><a href="/api/search?q=${encodeURIComponent(term)}">JSON API</a></p></section>`;
    out=render({title:`খুঁজুন: ${term} — Bangladesh Geo`,
      description:`বাংলাদেশের গ্রাম, ইউনিয়ন, উপজেলা, জেলা, থানা ও পোস্টকোড খুঁজুন।`,
      canonical:SITE+'/search',noindex:true},body);
  }else if(TABLES[parts[0]]&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    let rows=load(cfg.file);
    for(const f of ['division_id','district_id','upazila_id','union_id','city_corporation_id','municipality_id','postcode'])
      if(q[f]!==undefined)rows=rows.filter(r=>String(r[f])===String(q[f]));
    if(q.q){const needle=String(q.q).toLowerCase();
      rows=rows.filter(r=>[r.name_bn,r.name_en,r.postcode].filter(Boolean).some(v=>String(v).toLowerCase().includes(needle)));}
    const total=rows.length;
    const parentHint=['division_id','district_id','upazila_id','union_id'].filter(f=>q[f])
      .map(f=>{const t={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',union_id:'unions'}[f];
        const r=byId(t,q[f]);return r?nm(r):null;}).filter(Boolean).join(', ');
    const parentRow=['union_id','upazila_id','district_id','division_id','city_corporation_id','municipality_id']
      .filter(f=>q[f]).map(f=>byId({union_id:'unions',upazila_id:'upazilas',district_id:'districts',division_id:'divisions',city_corporation_id:'city-corporations',municipality_id:'municipalities'}[f],q[f]))[0]||null;
    const sentence=listSentence(table,total,parentRow);
    const title=`${cfg.pluralBn} (${cfg.pluralEn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`;
    const desc=`${sentence.replace(/:$/,'')}। বাংলা ও ইংরেজি নামসহ সম্পূর্ণ তালিকা ও তথ্যসূত্র এখানে দেওয়া আছে।`;
    const pg=pageInfo(q,total);
    const filterParams={};for(const f of ['division_id','district_id','upazila_id','union_id','city_corporation_id','municipality_id','postcode','q'])if(q[f]!==undefined)filterParams[f]=q[f];
    const canonParams=new URLSearchParams(filterParams);
    if(pg.page>1)canonParams.set('page',pg.page);
    if(pg.perPage!==100)canonParams.set('perPage',pg.perPage);
    const canonQuery=canonParams.toString();
    const jsonld={'@context':'https://schema.org','@graph':[
      {'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:'বাংলাদেশ জিও',item:SITE+'/'},
        {'@type':'ListItem',position:2,name:cfg.pluralBn,item:SITE+'/'+table}]},
      itemListLd(table,rows,total,sentence.replace(/:$/,''),pg)]};
    const hidden=Object.entries(filterParams).filter(([k])=>k!=='q').map(([k,v])=>`<input type="hidden" name="${k}" value="${esc(v)}">`).join('');
    const filterForm=`<form class="filter-form" role="search" method="get" action="/${table}">${hidden}<label class="sr-only" for="filter-q">এই তালিকায় খুঁজুন</label><input id="filter-q" type="search" name="q" value="${esc(q.q||'')}" placeholder="এই তালিকায় খুঁজুন…" aria-label="এই তালিকায় খুঁজুন"><button type="submit">খুঁজুন</button></form>`;
    out=render({title,description:desc,canonical:SITE+'/'+table+(canonQuery?'?'+canonQuery:''),jsonld,tab:TAB_OF[table]},
      `<section class="seo-prerender" aria-labelledby="page-title"><h2 id="page-title">${esc(cfg.pluralBn)}</h2><p>${esc(sentence)}</p>${filterForm}${linkList(table,rows,pg,'/'+table,filterParams)}<p class="source-line">${esc(sourceLine(table))}</p><p><a href="/api/${table}">JSON API</a></p></section>`);
  }else if(TABLES[parts[0]]&&parts.length===2){
    const table=parts[0],cfg=TABLES[table],row=byId(table,parts[1]);
    if(!row){
      out=render({title:'পাওয়া যায়নি — Bangladesh Geo',description:'এই তথ্যটি পাওয়া যায়নি।',
        canonical:SITE+'/'+table,noindex:true},
        `<section class="seo-prerender" aria-labelledby="page-title"><h2 id="page-title">পাওয়া যায়নি</h2><p><a href="/${table}">${esc(cfg.pluralBn)}</a></p></section>`,404);
    }else{
      const chain=parents(table,row);
      const chainBn=chain.map(p=>nm(p.row)).filter(Boolean).join(', ');
      const title=`${nm(row)}${row.name_en&&row.name_bn?' ('+row.name_en+')':''} — ${cfg.bn}${chainBn?', '+chainBn:''} | Bangladesh Geo`;
      const desc=describe(table,row,chain);
      const crumbs=[{table:null,row:null,label:'বাংলাদেশ জিও',href:'/'}]
        .concat(chain.slice().reverse().map(p=>({label:nm(p.row),href:`/${p.table}/${p.row.id}`})))
        .concat([{label:nm(row),href:`/${table}/${row.id}`}]);
      const jsonld={'@context':'https://schema.org','@graph':[
        {'@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.label,item:SITE+c.href}))},
        {'@type':'Place',name:nmEn(row),alternateName:nm(row),description:desc,url:`${SITE}/${table}/${row.id}`,
         ...(chain.length?{containedInPlace:chain.map(p=>({'@type':'Place',name:nm(p.row),url:`${SITE}/${p.table}/${p.row.id}`}))}:{}),
         ...(row.latitude!=null&&row.longitude!=null?{geo:{'@type':'GeoCoordinates',latitude:row.latitude,longitude:row.longitude}}:{})},
      ]};
      let childHtml='';
      const ch=CHILDREN[table];
      if(ch){const kids=load(TABLES[ch[0]].file).filter(r=>r[ch[1]]===row.id);
        if(kids.length){const cs=listSentence(ch[0],kids.length,row);
          const pg=pageInfo(q,kids.length);
          childHtml=`<h3>${esc(TABLES[ch[0]].pluralBn)}</h3><p>${esc(cs)}</p>`+linkList(ch[0],kids,pg,`/${table}/${row.id}`,{});
          jsonld['@graph'].push(itemListLd(ch[0],kids,kids.length,cs.replace(/:$/,''),pg));}}
      const prerender=`<section class="seo-prerender" aria-labelledby="page-title"><nav aria-label="breadcrumb">`
        +crumbs.map(c=>`<a href="${c.href}">${esc(c.label)}</a>`).join(' › ')
         +`</nav><h2 id="page-title">${esc(nm(row))}${row.name_en&&row.name_bn?' ('+esc(row.name_en)+')':''}</h2>`
        +(()=>{const parts=describeParts(table,row,chain);
          return `<p>${esc(parts[0])}${parts[1]?'<br>'+esc(parts[1]):''}</p>`;})()
        +detailFacts(table,row)
        +(row.subdomain?`<p><a href="https://${esc(row.subdomain)}" target="_blank" rel="noopener">এই ইউনিয়নের গভার্নমেন্ট সাইট</a></p>`:'')
        +(row.latitude!=null&&row.longitude!=null?`<div class="map-wrap"><iframe title="মানচিত্র" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${row.longitude-0.05}%2C${row.latitude-0.05}%2C${row.longitude+0.05}%2C${row.latitude+0.05}&layer=mapnik&marker=${row.latitude}%2C${row.longitude}"></iframe></div>`:'')
        +childHtml
        +`<p>${esc(sourceLine(table))}</p>`
        +`<p><a href="/api/${table}/${row.id}">JSON API</a> · <a href="/${table}">${esc(cfg.pluralBn)}</a></p></section>`;
      out=render({title,description:desc,canonical:`${SITE}/${table}/${row.id}`,jsonld,tab:TAB_OF[table]},prerender);
    }
  }else{
    const divs=load('divisions');
    out=render({title:'বাংলাদেশ জিও — Bangladesh Geo | ৯০,০৪৯ গ্রাম, বিভাগ, জেলা, উপজেলা, ইউনিয়ন',
      description:'Bangladesh Geo — বাংলাদেশের ৮ বিভাগ, ৬৪ জেলা, ৫০৩ উপজেলা, ৪,৫৮২ ইউনিয়ন ও ৯০,০৪৯ গ্রামের উন্মুক্ত তথ্য।',
      canonical:SITE+'/',tab:'browse',keepHome:true},
'');
  }
 }catch(e){
   // Never break the UI for SEO: fall back to plain shell.
   out={html:getTemplate(),status:200};
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(out.html);
};
