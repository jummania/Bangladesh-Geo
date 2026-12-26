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
 'mass-graves':{file:'mass_graves',bn:'বধ্যভূমি ও গণকবর',en:'Killing Field & Mass Grave',pluralBn:'বধ্যভূমি ও গণকবর',pluralEn:'Killing Fields & Mass Graves'},
 postcodes:{file:'postcodes',bn:'পোস্টকোড',en:'Postcode',pluralBn:'পোস্টকোডসমূহ',pluralEn:'Postcodes'},
 thanas:{file:'thanas',bn:'থানা',en:'Thana',pluralBn:'থানাসমূহ',pluralEn:'Thanas'},
 'tourist-places':{file:'tourist_places',bn:'ভ্রমণের জায়গা',en:'Tourist Place',pluralBn:'ভ্রমণের জায়গাসমূহ',pluralEn:'Tourist Places'},
 'post-offices':{file:'post_offices',bn:'পোস্ট অফিস',en:'Post Office',pluralBn:'পোস্ট অফিসসমূহ',pluralEn:'Post Offices'},
 haors:{file:'haors',bn:'হাওর',en:'Haor',pluralBn:'হাওরসমূহ',pluralEn:'Haors'},
 bils:{file:'bils',bn:'বিল',en:'Bil',pluralBn:'বিলসমূহ',pluralEn:'Bils'},
 islands:{file:'islands',bn:'দ্বীপ',en:'Island',pluralBn:'দ্বীপসমূহ',pluralEn:'Islands'},
 chars:{file:'chars',bn:'চর',en:'Char',pluralBn:'চরসমূহ',pluralEn:'Chars'},
 hills:{file:'hills',bn:'পাহাড়',en:'Hill',pluralBn:'পাহাড়সমূহ',pluralEn:'Hills'},
 waterfalls:{file:'waterfalls',bn:'ঝরনা',en:'Waterfall',pluralBn:'ঝরনাসমূহ',pluralEn:'Waterfalls'},
 forests:{file:'forests',bn:'বন ও জাতীয় উদ্যান',en:'Forest & National Park',pluralBn:'বন ও জাতীয় উদ্যানসমূহ',pluralEn:'Forests & National Parks'},
 rivers:{file:'rivers',bn:'নদী',en:'River',pluralBn:'নদীসমূহ',pluralEn:'Rivers'},
};
const TABLE_TAB={divisions:'browse',districts:'browse',upazilas:'browse',unions:'browse',villages:'browse',
 'city-corporations':'city','city-areas':'city',municipalities:'municipality','municipality-areas':'municipality',
 'special-units':'special','mass-graves':'massgraves',postcodes:'postcodes',thanas:'thanas','tourist-places':'tourist',rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',chars:'chars',hills:'hills',waterfalls:'waterfalls',forests:'forests','post-offices':'postcodes'};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
 rivers:['rivers','parent_river_id'],postcodes:['post-offices','postcode_id'],
};
const cache={};
const collator=new Intl.Collator('bn',{numeric:true});
const bnFmt=new Intl.NumberFormat('bn-BD');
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
 if(!template)template=fs.readFileSync(path.join(__dirname,'..','public','shell.html'),'utf8');
 return template;
}
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const idCache={};
const byId=(table,id)=>{if(id==null)return null;
 if(!idCache[table]){idCache[table]=new Map();for(const r of load(TABLES[table].file))idCache[table].set(r.id,r);}
 return idCache[table].get(Number(id))||null;};
const isEn=()=>currentLang==='en';
const L=(bn,en)=>isEn()?en:bn;
const langQ=()=>isEn()?'?lang=en':'';
const nm=r=>r?(isEn()?(r.name_en||r.name_bn||'—'):(r.name_bn||r.name_en||'—')):null;
const nmEn=r=>r?(r.name_en||r.name_bn||'—'):null;

// Full parent chain, nearest first: [{table,row}]
function parents(table,row){
 const out=[];const seen=new Set();
 const add=(t,r)=>{if(r&&!seen.has(t+':'+r.id)){seen.add(t+':'+r.id);out.push({table:t,row:r});}};
 let cur={table,row};
 if(!row.parent_river_id&&!row.upazila_id&&!row.district_id&&(row.upazila_ids||row.district_ids)){
   const uid=(row.upazila_ids||[])[0],did=(row.district_ids||[])[0],vid=(row.division_ids||[])[0];
   if(uid)add('upazilas',byId('upazilas',uid));
   if(did)add('districts',byId('districts',did));
   else if(uid){const u=byId('upazilas',uid);if(u)add('districts',byId('districts',u.district_id));}
   if(vid)add('divisions',byId('divisions',vid));
   return out;
 }
 for(let i=0;i<16;i++){
   const r=cur.row;let next=null;
   if(cur.table==='rivers'&&r.parent_river_id&&!seen.has('rivers:'+r.parent_river_id))next=['rivers',byId('rivers',r.parent_river_id)];
   else
   if(r.village_id&&cur.table!=='villages')next=['villages',byId('villages',r.village_id)];
   else if(r.union_id&&cur.table!=='unions'&&!seen.has('unions:'+r.union_id))next=['unions',byId('unions',r.union_id)];
   else if(row.thana_id&&cur.table!=='thanas'&&!seen.has('thanas:'+row.thana_id)&&(cur.table==='unions'||cur.table===table))next=['thanas',byId('thanas',row.thana_id)];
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

const enFmt=new Intl.NumberFormat('en-US');
const bnNum=n=>isEn()?enFmt.format(Number(n)):bnFmt.format(Number(n));
const bnYear=y=>isEn()?String(y):String(y).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
const SOURCES={
 postcodes:'তথ্যসূত্র: ifahimreza/bangladesh-geojson পোস্টকোড তালিকা।',
 thanas:'তথ্যসূত্র: বাংলা উইকিপিডিয়ার বাংলাদেশের থানার তালিকা।',
 'mass-graves':'তথ্যসূত্র: সংগ্রামের নোটবুক ও মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের বধ্যভূমি ও গণকবরের তালিকা।',
 'tourist-places':'তথ্যসূত্র: VromonGuide, Unseen Bangladesh, প্রত্নতত্ত্ব অধিদপ্তর, বাংলা উইকিপিডিয়া, উইকিভ্রমণ ও Goofly24-এর তালিকা মিলিয়ে।',
 'post-offices':'তথ্যসূত্র: ekdak.com (ডাক বিভাগ) পোস্ট অফিস তালিকা।',
 bils:'বিশেষ দ্রষ্টব্য: এই তালিকা DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD তথ্য) অনুযায়ী চিহ্নিত ২,৮৪৪টি বিল (Annexure 4-এর ২,৮২৫ + উইকিপিডিয়া ও আদার ব্যাপারী থেকে যাচাই করা ১৯) — দেশের সব বিল নয়; সরকারি হিসাবে বিলের সংখ্যা অনেক বেশি (হাওর অঞ্চলেই প্রায় ৬,৩০০, FAP 6 1994)।',
 haors:'বিশেষ দ্রষ্টব্য: এই তালিকা মৎস্য অধিদপ্তরের "হাওড় সংক্রান্ত তথ্য" ছক অনুযায়ী (হালনাগাদ ২৩ জুন ২০২৫, fisheries.gov.bd), ৭ জেলার ৩০৯টি হাওর, সঙ্গে হাওর বোর্ডের Master Plan (২০১২, DBHWD Dec 2016) থেকে সাম্প্রতিক অস্তিত্ব যাচাই করা আরও ৫টি — মোট ৩১৪টি। Master Plan অনুযায়ী হাওর ৩৭৩টি; দুই সরকারি তালিকার সংখ্যায় অমিল আছে, বাকিগুলো যাচাইাধীন।',
 islands:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) অনুযায়ী উপকূলীয় দ্বীপ — পুরোনো তথ্য, ভাঙন ও পলিতে দ্বীপ-চর বদলায়; দেশের সব দ্বীপ নয়।',
 chars:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory (Mar 2002) অনুযায়ী উপকূলীয় চর (বিচ্ছিন্ন ও সংলগ্ন) — পুরোনো তথ্য, চর ভাঙে ও গড়ে; অভ্যন্তরীণ নদীর চর এতে নেই, দেশের সব চর নয়।',
 hills:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ পাহাড়-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার পর্বতের তালিকা ও বিষয়শ্রেণী অনুযায়ী। উচ্চতা GPS-ভিত্তিক; সরকারিভাবে স্বীকৃত সর্বোচ্চ চূড়া তাজিং ডং (বিজয়), GPS মাপে সাকা হাফং সর্বোচ্চ।',
 waterfalls:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ ঝরনা-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার জলপ্রপাত বিষয়শ্রেণী অনুযায়ী, অবস্থান যাচাই করা।',
 forests:'বিশেষ দ্রষ্টব্য: স্থলভাগের সংরক্ষিত বনাঞ্চল — জাতীয় উদ্যান ১৯, বন্যপ্রাণী অভয়ারণ্য ১৯, ইকোপার্ক ১০, সাফারি পার্ক ২ ও অন্যান্য ৩; বন অধিদপ্তরের ঘোষণা অনুযায়ী (উইকিপিডিয়া তালিকা)। সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য এতে নেই।',
 rivers:'বিশেষ দ্রষ্টব্য: এই তালিকা সরকারি "বাংলাদেশের নদ-নদীর তালিকা" (১লা বৈশাখ ১৪৩২) অনুযায়ী — পানি সম্পদ মন্ত্রণালয়, নৌপরিবহন মন্ত্রণালয়, বাংলাদেশ পানি উন্নয়ন বোর্ড ও জাতীয় নদী রক্ষা কমিশনের যৌথ তালিকা, মোট ১,৪১৫টি নদী।',
};
const SOURCES_EN={
 postcodes:'Source: ifahimreza/bangladesh-geojson postcode list.',
 thanas:'Source: Bangla Wikipedia list of thanas of Bangladesh.',
 'mass-graves':'Source: Songramer Notebook and Ministry of Liberation War Affairs list of killing fields and mass graves.',
 'tourist-places':'Source: VromonGuide, Unseen Bangladesh, Department of Archaeology, Bengali Wikipedia, Wikivoyage and Goofly24 lists merged.',
 bils:'Note: 2,844 identified bils (2,825 from Annexure 4 + 19 verified from Wikipedia and Adar Bepari) from DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD data) — not all bils of the country; official estimates are far higher (about 6,300 in the haor region alone, FAP 6 1994).',
 haors:'Note: this list follows the Department of Fisheries haor table (updated 23 June 2025, fisheries.gov.bd) — 309 haors in 7 districts, plus 5 from the Haor Board Master Plan (2012, DBHWD Dec 2016) whose recent existence was verified — 314 total. The Master Plan counts 373; the two official lists differ and the rest remain under verification.',
 'post-offices':'Source: ekdak.com (Bangladesh Post Office) post office list.',
 islands:'Note: coastal islands from the PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) — old data; islands and chars change with erosion and accretion; not all islands of the country.',
 chars:'Note: coastal chars (detached and attached) from the PDO-ICZM/WARPO Inventory (Mar 2002) — old data; chars erode and form anew; inland river chars are not included; not all chars of the country.',
 hills:'Note: no official complete hill list exists; this follows Bengali Wikipedia peak list and categories. Heights are GPS-based; officially recognised highest is Tazing Dong (Bijoy), by GPS Saka Haphong is highest.',
 waterfalls:'Note: no official complete waterfall list exists; this follows the Bengali Wikipedia waterfall category with verified locations.',
 forests:'Note: terrestrial protected forests — 19 national parks, 19 wildlife sanctuaries, 10 ecoparks, 2 safari parks, 3 others; per Forest Department declarations (Wikipedia list). Marine protected areas and dolphin sanctuaries are not included.',
 rivers:'Note: this list follows the official "List of Rivers of Bangladesh" (1 Boishakh 1432), jointly prepared by the Ministry of Water Resources, Ministry of Shipping, BWDB and the National River Conservation Commission — 1,415 rivers.',
};
const sourceLine=t=>isEn()?(SOURCES_EN[t]||'Source: Population and Housing Census 2022, Bangladesh Bureau of Statistics (BBS); Bengali names from the BBS geocode list.')
 :(SOURCES[t]||'তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।');
const locative=name=>{name=String(name||'');return /[া]$/.test(name)?name+'য়':/[নরলগ]$/.test(name)?name+'ে':name+'তে';};
const parentLoc=p=>{const n=nm(p.row),t=TABLES[p.table].bn;const norm=x=>x.replace(/\u09df/g,'\u09af\u09bc');return locative(norm(n).includes(norm(t))?n:n+' '+t);};
// Human sentence: "চতুল ইউনিয়নে আমাদের কাছে তালিকাভুক্ত ২৪টি গ্রাম:" / "আমাদের কাছে তালিকাভুক্ত ১,৪১৫টি নদী:"
function listSentence(table,total,parentRow){
 const cfg=TABLES[table];
 if(isEn())return parentRow?`${bnNum(total)} ${total===1?cfg.en:cfg.pluralEn} listed with us so far in ${nm(parentRow)}:`:`${bnNum(total)} ${total===1?cfg.en:cfg.pluralEn} listed with us so far:`;
 const where=parentRow?locative(nm(parentRow))+' ':'';
 return `${where}আমাদের কাছে তালিকাভুক্ত ${bnNum(total)}টি ${cfg.bn}:`;
}
// Same sentence with the parent place name linked to its detail page.
function listSentenceHtml(table,total,parentRow,parentTable){
 const cfg=TABLES[table];
 if(isEn()){
   const where=parentRow&&parentTable
     ?` in <a href="/${parentTable}/${parentRow.id}?lang=en">${esc(nm(parentRow))}</a>`
     :(parentRow?' in '+esc(nm(parentRow)):'');
   return `<strong>${bnNum(total)}</strong> ${total===1?cfg.en:cfg.pluralEn} listed with us so far${where}:`;
 }
 const where=parentRow&&parentTable
   ?`<a href="/${parentTable}/${parentRow.id}">${esc(locative(nm(parentRow)))}</a> `
   :(parentRow?esc(locative(nm(parentRow)))+' ':'');
 return `${where}আমাদের কাছে তালিকাভুক্ত <strong>${bnNum(total)}টি</strong> ${cfg.bn}:`;
}

let totalsCache=null;
function totals(){
 if(totalsCache)return totalsCache;
 // Precomputed totals (data/totals.json.gz.b64, regenerate when data changes).
 try{const raw=load('totals');const T={};
   for(const [k,v] of Object.entries(raw))T[k]={population:v[0],households:v[1],
     population_male:v[2],population_female:v[3],population_hijra:v[4]};
   totalsCache=T;return T;}catch(e){/* fall through to compute */}
 const T={};const add=(t,id,r)=>{if(id==null)return;const k=t+':'+id;const o=T[k]||(T[k]={population:0,households:0,population_male:0,population_female:0,population_hijra:0});
  o.population+=Number(r.population)||0;o.households+=Number(r.households)||0;
  o.population_male+=Number(r.population_male)||0;o.population_female+=Number(r.population_female)||0;
  o.population_hijra+=Number(r.population_hijra)||0;};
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
function rowTotals(table,row){
 if(row.population!=null)return row;
 return totals()[table+':'+row.id]||null;
}
const parentEn=p=>{const n=nm(p.row),t=TABLES[p.table].en;
 return n.toLowerCase().includes(t.toLowerCase())?n:n+' '+t;};
function describeParts(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${nm(row)} is a ${cfg.en.toLowerCase()}`;
  if(table==='rivers'&&chain.length)first+=`, a distributary of the ${nm(chain[0].row)} River`;
  else if(chain.length)first+=`, located in ${chain.map(p=>parentEn(p)).join(', ')}`;
  first+='.';
  const agg=row.population==null?rowTotals(table,row):null;
  const pop=row.population!=null?row:agg;const facts=[];
  if(pop&&pop.population!=null)facts.push(`${agg?'total population':'population'} ${bnNum(pop.population)} people`);
  if(pop&&pop.population_male!=null)facts.push(`male ${bnNum(pop.population_male)} people`);
  if(pop&&pop.population_female!=null)facts.push(`female ${bnNum(pop.population_female)} people`);
  if(pop&&pop.population_hijra!=null)facts.push(`hijra ${bnNum(pop.population_hijra)} people`);
  if(pop&&pop.households!=null)facts.push(`households ${bnNum(pop.households)}`);
  if(row.postcode)facts.push(`postcode ${row.postcode}`);
  if(row.formed_year)facts.push(`formed in ${bnYear(row.formed_year)}`);
  if(row.latitude!=null&&row.longitude!=null)facts.push(`location ${row.latitude}, ${row.longitude}`);
  return [first,facts.length?facts.join(', ')+'.':''];
 }
 let first=`${nm(row)} একটি ${cfg.bn}`;
 if(table==='rivers'&&chain.length)first+=`, যা ${nm(chain[0].row)} নদীর শাখা নদী`;
 else if(chain.length)first+=`, যা ${chain.map(p=>parentLoc(p)).join(', ')} অবস্থিত`;
 first+='।';
 const agg=row.population==null?rowTotals(table,row):null;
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
// Detail sentence for the page body: every parent place name links to its
// own detail page (union/upazila/district/division/...). The numeric facts
// (population breakdown, households, location…) go in the structured
// facts table below instead of a comma-separated line.
function describeHtml(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${esc(nm(row))} is a ${cfg.en.toLowerCase()}`;
  if(table==='rivers'&&chain.length)first+=`, a distributary of the <a href="/rivers/${chain[0].row.id}?lang=en">${esc(nm(chain[0].row))} River</a>`;
  else if(chain.length)first+=`, located in ${chain.map(p=>`<a href="/${p.table}/${p.row.id}?lang=en">${esc(parentEn(p))}</a>`).join(', ')}`;
  first+='.';
  return `<p class="detail-sentence">${first}</p>`;
 }
 let first=`${esc(nm(row))} একটি ${cfg.bn}`;
 if(table==='rivers'&&chain.length)first+=`, যা <a href="/rivers/${chain[0].row.id}">${esc(nm(chain[0].row))} নদীর</a> শাখা নদী`;
 else if(chain.length)first+=`, যা ${chain.map(p=>`<a href="/${p.table}/${p.row.id}">${esc(parentLoc(p))}</a>`).join(', ')} অবস্থিত`;
 first+='।';
 return `<p class="detail-sentence">${first}</p>`;
}
// JS-on embedded map placeholder: empty with JS off (no heading, no iframe
// load); app.js fills it with the OSM embed like the old sidebar map.
// Own coordinates first, else nearest parent's as approximate location.
function detailMapPlaceholder(row,chain){
 const own=row.latitude!=null&&row.longitude!=null;
 const par=own?null:chain.find(p=>p.row.latitude!=null&&p.row.longitude!=null);
 const lat=own?row.latitude:(par?par.row.latitude:null);
 const lon=own?row.longitude:(par?par.row.longitude:null);
 if(lat==null||lon==null)return '<div class="detail-map" data-empty="1"></div>';
 return `<div class="detail-map" data-lat="${lat}" data-lon="${lon}"`
  +(par?` data-approx="1" data-approx-name="${esc(nm(par.row))}" data-approx-href="/${par.table}/${par.row.id}${langQ()}"`:'')
  +'></div>';
}

// Analysis page (/analysis): comparison tables only, all dynamic.
function areaStats(level){
 const divs=load('divisions'),dists=load('districts'),upas=load('upazilas'),
       unions=load('unions'),villages=load('villages'),tourist=load('tourist_places'),
       graves=load('mass_graves'),thanas=load('thanas'),postcodes=load('postcodes');
 const distDiv={},upaDist={},unionUpa={};
 for(const d of dists)distDiv[d.id]=d.division_id;
 for(const u of upas)upaDist[u.id]=u.district_id;
 for(const u of unions)unionUpa[u.id]=u.upazila_id;
 const upaDiv=id=>distDiv[upaDist[id]],unionDiv=id=>upaDiv(unionUpa[id]);
 const keyOf={
  division:{district:d=>d.division_id,upazila:u=>distDiv[u.district_id],union:u=>upaDiv(u.upazila_id),
    village:v=>unionDiv(v.union_id),tourist:t=>t.division_id,grave:g=>g.division_id,
    thana:t=>distDiv[t.district_id],postcode:t=>distDiv[t.district_id]},
  district:{district:d=>d.id,upazila:u=>u.district_id,union:u=>upaDist[u.upazila_id],
    village:v=>upaDist[unionUpa[v.union_id]],tourist:t=>t.district_id,grave:g=>g.district_id,
    thana:t=>t.district_id,postcode:t=>t.district_id}}[level];
 const count=(rows,fn)=>{const c={};for(const r of rows){const k=fn(r);if(k!=null)c[k]=(c[k]||0)+1;}return c;};
 const n={districts:count(dists,keyOf.district),upazilas:count(upas,keyOf.upazila),
   unions:count(unions,keyOf.union),villages:count(villages,keyOf.village),
   tourist:count(tourist,keyOf.tourist),graves:count(graves,keyOf.grave),
   thanas:count(thanas,keyOf.thana),postcodes:count(postcodes,keyOf.postcode)};
 const rows=level==='division'?divs:dists;
 const table=level==='division'?'divisions':'districts';
 return rows.map(d=>{const t=rowTotals(table,d)||{};
   const pop=t.population||0,hh=t.households||0;
   return {d,population:pop,households:hh,male:t.population_male||0,female:t.population_female||0,
     districts:n.districts[d.id]||0,upazilas:n.upazilas[d.id]||0,unions:n.unions[d.id]||0,
     villages:n.villages[d.id]||0,tourist:n.tourist[d.id]||0,graves:n.graves[d.id]||0,
     thanas:n.thanas[d.id]||0,postcodes:n.postcodes[d.id]||0,
     avgHousehold:hh?pop/hh:0,sexRatio:t.population_male?(t.population_female||0)/t.population_male*100:0,
     villagesPerUnion:n.unions[d.id]?(n.villages[d.id]||0)/n.unions[d.id]:0};});
}
function compareTable(stats,cols,sortKey,param,linkTable){
 const total=stats.reduce((a,r)=>a+r.population,0);
 for(const r of stats)r.share=total?r.population/total*100:0;
 if(!cols.some(c=>c[0]===sortKey))sortKey='population';
 const rows=[...stats].sort((a,b)=>b[sortKey]-a[sortKey]);
 const dec=k=>['share','avgHousehold','sexRatio','villagesPerUnion'].includes(k);
 const fmt=(k,v)=>dec(k)?(isEn()?v.toFixed(1):bnNum(Math.round(v*10)/10))+(k==='share'?'%':''):bnNum(v);
 const head='<tr><th>#</th><th>'+L('নাম','Name')+'</th>'+cols.map(([k,bn,en])=>
   `<th><a href="/analysis?${param}=${k}${isEn()?'&lang=en':''}">${esc(isEn()?en:bn)}</a></th>`).join('')+'</tr>';
 const body=rows.map((r,i)=>`<tr><td>${bnNum(i+1)}</td><td><a href="/${linkTable}/${r.d.id}${langQ()}">${esc(nm(r.d))}</a></td>`
   +cols.map(([k])=>`<td>${fmt(k,r[k]||0)}</td>`).join('')+'</tr>').join('');
 return `<div class="table-wrap"><table class="data-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function extremesHtml(){
 const dists=areaStats('district');
 const byPop=[...dists].sort((a,b)=>b.population-a.population);
 const upas=load('upazilas').map(u=>({d:u,population:(rowTotals('upazilas',u)||{}).population||0}))
   .sort((a,b)=>b.population-a.population);
 const vils=load('villages').filter(v=>v.population!=null)
   .sort((a,b)=>b.population-a.population);
 const oldest=(rows)=>rows.filter(r=>r.formed_year).sort((a,b)=>a.formed_year-b.formed_year)[0];
 const unionVillages={};for(const v of load('villages'))unionVillages[v.union_id]=(unionVillages[v.union_id]||0)+1;
 const topUnion=load('unions').map(u=>({d:u,n:unionVillages[u.id]||0})).sort((a,b)=>b.n-a.n)[0];
 const topGraves=[...dists].sort((a,b)=>b.graves-a.graves)[0];
 const link=(t,r)=>`<a href="/${t}/${r.id}${langQ()}">${esc(nm(r))}</a>`;
 const rows=[
  [L('সবচেয়ে জনবহুল জেলা','Most populous district'),link('districts',byPop[0].d),bnNum(byPop[0].population)],
  [L('সবচেয়ে কম জনসংখ্যার জেলা','Least populous district'),link('districts',byPop[byPop.length-1].d),bnNum(byPop[byPop.length-1].population)],
  [L('সবচেয়ে জনবহুল উপজেলা','Most populous upazila'),link('upazilas',upas[0].d),bnNum(upas[0].population)],
  [L('সবচেয়ে বড় গ্রাম','Largest village'),link('villages',vils[0]),bnNum(vils[0].population)],
  [L('সবচেয়ে পুরনো জেলা','Oldest district'),link('districts',oldest(load('districts'))),bnYear(oldest(load('districts')).formed_year)],
  [L('সবচেয়ে পুরনো উপজেলা','Oldest upazila'),link('upazilas',oldest(upas.map(u=>u.d))),bnYear(oldest(upas.map(u=>u.d)).formed_year)],
  [L('সবচেয়ে বেশি গ্রামের ইউনিয়ন','Union with most villages'),link('unions',topUnion.d),bnNum(topUnion.n)],
  [L('সবচেয়ে বেশি বধ্যভূমি ও গণকবরের জেলা','District with most killing fields and mass graves'),link('districts',topGraves.d),bnNum(topGraves.graves)],
 ];
 return `<h3>${L('সবচেয়ে বড়, ছোট ও পুরনো','Largest, smallest and oldest')}</h3>`
  +`<div class="table-wrap"><table class="data-table"><thead><tr><th>${L('বিষয়','Item')}</th><th>${L('নাম','Name')}</th><th>${L('মান','Value')}</th></tr></thead><tbody>`
  +rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')
  +'</tbody></table></div>';
}
function commonNamesHtml(){
 const counts={},districtsOf={};
 const unionUpa={},upaDist={};
 for(const u of load('upazilas'))upaDist[u.id]=u.district_id;
 for(const u of load('unions'))unionUpa[u.id]=u.upazila_id;
 for(const v of load('villages')){
   const name=(v.name_bn||'').trim();if(!name)continue;
   counts[name]=(counts[name]||0)+1;
   (districtsOf[name]=districtsOf[name]||new Set()).add(upaDist[unionUpa[v.union_id]]);
 }
 const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20);
 return `<h3>${L('একই নামের গ্রাম','Villages with the same name')}</h3>`
  +`<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>${L('গ্রামের নাম','Village name')}</th><th>${L('কয়টা গ্রাম','Villages')}</th><th>${L('কয়টা জেলায়','Districts')}</th></tr></thead><tbody>`
  +top.map(([name,n],i)=>`<tr><td>${bnNum(i+1)}</td><td><a href="/search?q=${encodeURIComponent(name)}${isEn()?'&lang=en':''}">${esc(name)}</a></td><td>${bnNum(n)}</td><td>${bnNum(districtsOf[name].size)}</td></tr>`).join('')
  +'</tbody></table></div>';
}
function formedDecadeHtml(){
 const decades={};
 const add=(rows,key)=>{for(const r of rows){if(!r.formed_year)continue;
   const d=Math.floor(r.formed_year/10)*10;(decades[d]=decades[d]||{})[key]=((decades[d]||{})[key]||0)+1;}};
 add(load('districts'),'districts');add(load('upazilas'),'upazilas');add(load('unions'),'unions');
 const rows=Object.keys(decades).map(Number).sort((a,b)=>a-b);
 return `<h3>${L('গঠিত বছর অনুযায়ী','By decade formed')}</h3>`
  +`<div class="table-wrap"><table class="data-table"><thead><tr><th>${L('দশক','Decade')}</th><th>${L('জেলা','Districts')}</th><th>${L('উপজেলা','Upazilas')}</th><th>${L('ইউনিয়ন','Unions')}</th></tr></thead><tbody>`
  +rows.map(d=>`<tr><td>${bnYear(d)}${L('–','-')}${bnYear(d+9)}</td><td>${bnNum(decades[d].districts||0)}</td><td>${bnNum(decades[d].upazilas||0)}</td><td>${bnNum(decades[d].unions||0)}</td></tr>`).join('')
  +'</tbody></table></div>';
}
const analysisNote=()=>`<p class="analysis-note"><strong>${L('বিশেষ দ্রষ্টব্য:','Note:')}</strong> ${L('এই তথ্যগুলো আমাদের ডাটাবেজে থাকা তথ্য অনুযায়ী হিসাব করা।','These figures are calculated from the data in our database.')}</p>`;
function analysisHtml(q){
 const divCols=[['population','জনসংখ্যা','Population'],['share','অংশ','Share'],
  ['households','খানা','Households'],['avgHousehold','গড় খানার আকার','Avg household size'],
  ['sexRatio','নারী (প্রতি ১০০ পুরুষে)','Females per 100 males'],
  ['districts','জেলা','Districts'],['upazilas','উপজেলা','Upazilas'],
  ['unions','ইউনিয়ন','Unions'],['villages','গ্রাম','Villages'],
  ['villagesPerUnion','প্রতি ইউনিয়নে গ্রাম','Villages per union'],
  ['graves','বধ্যভূমি ও গণকবর','Killing fields'],['thanas','থানা','Thanas'],
  ['postcodes','পোস্টকোড','Postcodes'],['tourist','ভ্রমণের জায়গা','Tourist places']];
 const distCols=divCols.filter(c=>c[0]!=='districts');
 return `<section class="seo-prerender"><h2>${L('বিশ্লেষণ','Analysis')}</h2>`
   +`<h3>${L('বিভাগীয় তুলনা','Divisional comparison')}</h3>`
   +compareTable(areaStats('division'),divCols,q.sort,'sort','divisions')
   +`<h3>${L('জেলার তুলনা','District comparison')}</h3>`
   +compareTable(areaStats('district'),distCols,q.dsort,'dsort','districts')
   +extremesHtml()+commonNamesHtml()+formedDecadeHtml()+analysisNote()
   +`<p>${esc(sourceLine('divisions'))}</p></section>`;
}
// All useful Excel/API fields, shown once as a structured table:
// population breakdown first, then the remaining fields.
function detailFacts(table,row,extraCounts){
 const items=[];
 const LABEL_EN={'মোট জনসংখ্যা':'Total population','জনসংখ্যা':'Population','পুরুষ':'Male','নারী':'Female','হিজড়া':'Hijra','খানা':'Households','পোস্টকোড':'Postcode','গঠিত':'Formed','অবস্থান':'Location','ধরন':'Type','ওয়ার্ড':'Ward','ওয়ার্ড কোড':'Ward code','থানা':'Thana','থানা কোড':'Thana code','মৌজা':'Mauza','মৌজা কোড':'Mauza code','গ্রাম কোড':'Village code','BBS কোড':'BBS code','অবস্থান (বিবরণ)':'Location (description)','অবস্থান':'Rank','বাপাউবো জোন':'BWDB zone','সীমান্ত নদী':'Border river','প্রবাহ':'Flow','মূল নদী':'Parent river','শাখা নদী':'Distributaries','দৈর্ঘ্য':'Length','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','আয়তন':'Area','তারিখ':'Date','দাগ নম্বর':'Dag no.','খতিয়ান নম্বর':'Khatian no.','জেলা (সূত্র অনুযায়ী)':'District (according to source)','উপজেলা (সূত্র অনুযায়ী)':'Upazila (according to source)','গ্রাম (সূত্র অনুযায়ী)':'Village (according to source)'};
 const add=(label,value)=>{if(value!=null&&value!=='')items.push([isEn()?(LABEL_EN[label]||label):label,esc(value)]);};
 const addHtml=(label,html)=>{if(html)items.push([isEn()?(LABEL_EN[label]||label):label,html]);};
 const agg=row.population==null?rowTotals(table,row):null;
 const pop=row.population!=null?row:agg;
 // Nonzero never rounds to 0%: small shares get more decimals / <0.01%
 const pct=v=>{
   if(!(pop&&pop.population>0&&v!=null))return '';
   const p=v/pop.population*100;
   const txt=v===0?bnNum(0)+'.'+bnNum(0)
     :p>=0.1?bnNum(p.toFixed(1))
     :p>=0.01?bnNum(p.toFixed(2))
     :'&lt;'+bnNum('0.01');
   return ` <span class="fact-pct">(${txt}%)</span>`;
 };
 if(pop&&pop.population!=null)add(agg?'মোট জনসংখ্যা':'জনসংখ্যা',`${bnNum(pop.population)} ${L('জন','people')}`);
 if(pop&&pop.population_male!=null)addHtml('পুরুষ',`${bnNum(pop.population_male)} ${L('জন','people')}${pct(pop.population_male)}`);
 if(pop&&pop.population_female!=null)addHtml('নারী',`${bnNum(pop.population_female)} ${L('জন','people')}${pct(pop.population_female)}`);
 if(pop&&pop.population_hijra!=null)addHtml('হিজড়া',`${bnNum(pop.population_hijra)} ${L('জন','people')}${pct(pop.population_hijra)}`);
 if(pop&&pop.households!=null)add('খানা',isEn()?bnNum(pop.households):`${bnNum(pop.households)}টি`);
 if(pop&&pop.population>0&&['divisions','districts','upazilas','unions','villages'].includes(table)){
   const rows=load(TABLES[table].file);
   let rank=1,country=0;
   for(const r of rows){const t=r.population!=null?r:rowTotals(table,r);
     if(t&&t.population!=null){country+=table==='villages'?0:t.population;
       if(t.population>pop.population)rank++;}}
   if(table==='villages')country=165158616;
   const share=country?pop.population/country*100:0;
   add('অবস্থান',L(`জনসংখ্যায় ${bnNum(rows.length)}টির মধ্যে ${bnNum(rank)} নম্বর, দেশের ${bnNum(Math.round(share*100)/100)}%`,
     `rank ${bnNum(rank)} of ${bnNum(rows.length)} by population, ${share.toFixed(2)}% of the country`));
 }
 if(row.postcode&&row.postcode_id){const pcd=byId('postcodes',row.postcode_id);addHtml('পোস্টকোড',`<a href="/postcodes/${row.postcode_id}${langQ()}">${esc(row.postcode)}${pcd?' ('+esc(nm(pcd))+')':''}</a>`);}
 else if(row.postcode)add('পোস্টকোড',row.postcode);
 if(row.formed_year)add('গঠিত',isEn()?`in ${bnYear(row.formed_year)}`:`${bnYear(row.formed_year)} সালে`);
 if(row.latitude!=null&&row.longitude!=null)addHtml('অবস্থান',
   `${row.latitude}, ${row.longitude} · <a href="https://www.openstreetmap.org/?mlat=${row.latitude}&amp;mlon=${row.longitude}#map=13/${row.latitude}/${row.longitude}" target="_blank" rel="noopener">${L('মানচিত্রে দেখুন','View on map')}</a>`);
 const typeBn={mass_grave:'গণকবর',boddhobhumi:'বধ্যভূমি',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached:'বিচ্ছিন্ন চর',attached:'সংলগ্ন চর'};
 const typeTxt=t=>isEn()?String(t).replace(/_/g,' '):(typeBn[t]||t);
 if(Array.isArray(row.type))add('ধরন',row.type.map(typeTxt).join(', '));
 else if(row.type)add('ধরন',typeTxt(row.type));
 if(!isEn())add('ধরন',row.type_bn);
 if(row.parent_river_id){const pr=byId('rivers',row.parent_river_id);if(pr)addHtml('মূল নদী',`<a href="/rivers/${pr.id}${langQ()}">${esc(nm(pr))}</a>`);}
 if(row.established_year)add('প্রতিষ্ঠিত',isEn()?String(row.established_year):bnYear(row.established_year)+' সালে');
 if(row.area_ha!=null)add('আয়তন',isEn()?bnNum(row.area_ha)+' hectares':bnNum(row.area_ha)+' হেক্টর');
 if(row.length_km!=null)add('দৈর্ঘ্য',isEn()?bnNum(row.length_km)+' km':bnNum(row.length_km)+' কিলোমিটার');
 if(row.source_mouth)add('উৎস মুখ',row.source_mouth);
 if(row.outfall_mouth)add('পতিত মুখ',row.outfall_mouth);
 if(row.local_name)add('স্থানীয় নাম',row.local_name);
 if(Array.isArray(row.district_ids)&&row.district_ids.length){const ds=load('districts');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত জেলা':'অবস্থিত জেলা',row.district_ids.map(id=>{const d=ds.find(x=>x.id===id);return d?`<a href="/districts/${id}">${esc(isEn()?(d.name_en||d.name_bn):d.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 if(Array.isArray(row.upazila_ids)&&row.upazila_ids.length){const us=load('upazilas');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত উপজেলা':'অবস্থিত উপজেলা',row.upazila_ids.map(id=>{const u=us.find(x=>x.id===id);return u?`<a href="/upazilas/${id}">${esc(isEn()?(u.name_en||u.name_bn):u.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 add('ওয়ার্ড',row.ward);add('ওয়ার্ড কোড',row.ward_code);
 add('থানা',isEn()?(row.thana_en||row.thana_bn):(row.thana_bn||row.thana_en));add('থানা কোড',row.thana_code);
 add('মৌজা',row.mauza_en||row.mouza);add('মৌজা কোড',row.mauza_code);
 add('গ্রাম কোড',row.village_code);
 add('BBS কোড',row.bbs_code);
 add('অবস্থান (বিবরণ)',row.location_text);
 add('তারিখ',row.date);
 add('দাগ নম্বর',row.dag_no);add('খতিয়ান নম্বর',row.khatian_no);
 if(!row.district_id)add('জেলা (সূত্র অনুযায়ী)',row.district_name_source);
 if(!row.upazila_id)add('উপজেলা (সূত্র অনুযায়ী)',row.upazila_name_source);
 if(!row.village_id)add('গ্রাম (সূত্র অনুযায়ী)',row.village_name_source);
 if(extraCounts)for(const [label,count] of extraCounts)if(count!=null)items.push([label,isEn()?bnNum(count):bnNum(count)+'টি']);
 let html='';
 if(items.length)html+='<div class="table-wrap"><table class="data-table facts-table"><tbody>'+items.map(([k,v])=>`<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`).join('')+'</tbody></table></div>';
 if(row.description)html+=`<h3>${L('বিবরণ','Description')}</h3><p>${esc(row.description)}</p>`;
 if(row.source_url)html+=`<p><a href="${esc(row.source_url)}" target="_blank" rel="noopener">${L('মূল সূত্র','Original source')}</a></p>`;
 if(row.wiki_title)html+=`<p><a href="https://bn.wikipedia.org/wiki/${encodeURIComponent(row.wiki_title.replace(/ /g,'_'))}" target="_blank" rel="noopener">${L('উইকিপিডিয়ায় পড়ুন','Read on Wikipedia')}</a></p>`;
 return html;
}
const EN_LABELS={title:'Bangladesh Geo',eyebrow:'Open Data · উন্মুক্ত তথ্য',
 heroTitle:'Every village of Bangladesh, in one place',
 heroSub:'Division to village — complete administrative data with population, households and location.',
 search:'Search',try:'Try:',browse:'Division',adminGroup:'Administration',natureGroup:'Nature & Water',placesGroup:'Places & Services',analysisTab:'Analysis',specialTab:'Special Unit',city:'City Corporation',
 municipality:'Municipality',massgraves:'Killing Field & Mass Grave',postcodesTab:'Post Office & Postcode',
 thanasTab:'Thana',postofficesTab:'Post Office & Postcode',haorsTab:'Haor',haorsTitle:'Haors',bilsTab:'Bil',islandsTab:'Island',charsTab:'Char',riversTab:'River',touristTab:'Tourist Place',touristTitle:'Tourist Places',massgravesTitle:'Killing Fields & Mass Graves',
 postcodesTitle:'Postcode',postofficesTitle:'Post Offices',thanasTitle:'Thana (Police Station)',
 'special-units':'Special Units',loadMore:'Load more',footer:'Sources'};
const EN_PH={searchPh:'Search village, union, upazila… e.g. Talshahar',
 filterPh:'Search this list…',postcodePh:'Search post office, upazila or code… e.g. 1000'};
let currentLang='bn',currentPath='/',currentQuery='';
function render(meta,prerender,status){
 let html=getTemplate();
 // Language button works JS-off too: it is a real link to ?lang=en / ?lang=bn
 // (server-rendered, preserving path + other query params), and the shell
 // labels follow the lang param. JS-on keeps its SPA language mode.
 const en=currentLang==='en';
 html=html.replace('<html lang="bn">',`<html lang="${en?'en':'bn'}">`);
 const lp=new URLSearchParams(currentQuery);
 if(en)lp.delete('lang');else lp.set('lang','en');
 const langHref=currentPath+(lp.toString()?'?'+lp.toString():'');
 html=html.replace(/<a id="langToggle"[^>]*>[^<]*<\/a>/,
   `<a id="langToggle" class="lang-btn" href="${esc(langHref)}" hreflang="${en?'bn':'en'}">${en?'বাংলা':'EN'}</a>`);
 if(en){
   html=html.replace(/data-i18n="([^"]+)">[^<]*/g,(m,k)=>EN_LABELS[k]?`data-i18n="${k}">${esc(EN_LABELS[k])}`:m);
   html=html.replace(/data-i18n-ph="([^"]+)" placeholder="[^"]*"/g,(m,k)=>EN_PH[k]?`data-i18n-ph="${k}" placeholder="${esc(EN_PH[k])}"`:m);
   html=html.replace(/<p class="hero-note">[\s\S]*?<\/p>/,
     '<p class="hero-note">Data on 90,049 villages, 4,582 unions, 503 upazilas, 64 districts and 8 divisions of Bangladesh. API: <a href="/api">/api</a> · <a href="/search?q=Talshahar&amp;lang=en">Search Talshahar</a></p>');
   html=html.replace('<small>Bangladesh Geo</small>','<small>বাংলাদেশ জিও</small>');
   html=html.replace(/<a class="chip" href="\/search\?q=[^"]*">[^<]*<\/a>/g,'');
   html=html.replace('<div class="quick">','<div class="quick">');
   html=html.replace(/(<span data-i18n="try">[^<]*<\/span>)/,
     '$1<a class="chip" href="/search?q=Talshahar&amp;lang=en">Talshahar</a><a class="chip" href="/search?q=Dhaka&amp;lang=en">Dhaka</a><a class="chip" href="/search?q=Sajek&amp;lang=en">Sajek</a><a class="chip" href="/search?q=Cox%27s+Bazar&amp;lang=en">Cox\'s Bazar</a>');
   html=html.replace('<form id="searchForm" class="searchbox" autocomplete="off" method="get" action="/search">',
     '<form id="searchForm" class="searchbox" autocomplete="off" method="get" action="/search"><input type="hidden" name="lang" value="en">');
   html=html.replace(/<a class="(tab|tab-sub)( active)?" data-tab="([^"]+)" href="([^"]+)"/g,
     (m,c,a,n,h)=>`<a class="${c}${a||''}" data-tab="${n}" href="${h}?lang=en"`);
   html=html.replace('<a class="brand" href="/" id="brandHome">','<a class="brand" href="/?lang=en" id="brandHome">');
   html=html.replace(/<p class="footer-links">[\s\S]*?<\/p>/,
     '<p class="footer-links"><a href="/divisions?lang=en">Division</a> · <a href="/districts?lang=en">District</a> · <a href="/upazilas?lang=en">Upazila</a> · <a href="/unions?lang=en">Union</a> · <a href="/villages?lang=en">Village</a> · <a href="/city-corporations?lang=en">City Corporation</a> · <a href="/municipalities?lang=en">Municipality</a> · <a href="/thanas?lang=en">Thana</a> · <a href="/mass-graves?lang=en">Killing Field & Mass Grave</a> · <a href="/tourist-places?lang=en">Tourist Place</a> · <a href="/post-offices?lang=en">Post Office &amp; Postcode</a> · <a href="/rivers?lang=en">River</a> · <a href="/haors?lang=en">Haor</a> · <a href="/special-units?lang=en">Special Unit</a> · <a href="/sources?lang=en">Sources</a></p>');
   html=html.replace('<a href="/sources" data-i18n="footer">','<a href="/sources?lang=en" data-i18n="footer">');
   const statEn=[['8','Division'],['64','District'],['503','Upazila'],['4,582','Union'],['90,049','Village'],['12','City Corporation'],['327','Municipality'],['3,048','Killing Field & Mass Grave'],['1,349','Postcode'],['638','Thana'],['2,027','Tourist Place'],['1,415','River'],['314','Haor'],['9,788','Post Office']];
   html=html.replace(/<div id="stats"[^>]*>[\s\S]*?<\/div>\s*<p class="hero-note">/,
     '<div id="stats" class="stats" aria-live="polite">'
     +statEn.map(([n,l])=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('')
     +'</div>\n    <p class="hero-note">');
 }
 // JS-off tab selected state follows the route, not always browse.
 const activeTab=meta.tab===undefined?'browse':meta.tab;
 const TAB_GROUP={browse:'admin',city:'admin',municipality:'admin',thanas:'admin',special:'admin',
   rivers:'nature',haors:'nature',bils:'nature',islands:'nature',chars:'nature',hills:'nature',waterfalls:'nature',forests:'nature',
   tourist:'places',postcodes:'places',massgraves:'places'};
 const activeGroup=TAB_GROUP[activeTab];
 html=html.replace(/<summary class="tab( active)?" data-group="([^"]+)"/g,
   (m,_,g)=>`<summary class="tab${g===activeGroup?' active':''}" data-group="${g}"`);
 html=html.replace(/<a class="(tab|tab-sub)( active)?" data-tab="([^"]+)"/g,
   (m,c,_,name)=>`<a class="${c}${name===activeTab?' active':''}"${name===activeTab?' aria-current="page"':''} data-tab="${name}"`);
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
 if(meta.jsonld)html=html.replace('</head>',
   `<script type="application/ld+json">${JSON.stringify(meta.jsonld).replace(/</g,'\\u003c')}</script>\n</head>`);
 html=html.replace(/<!--home-table-start-->[\s\S]*?<!--home-table-end-->/,'');
 if(prerender)html=html.replace('</main>',prerender+'\n</main>');
 return {html,status:status||200};
}
function pageInfo(q,total,pageParam){
 // 10 per page by default; ?perPage= adjusts it, minimum 5, maximum 100.
 const perPage=Math.min(100,Math.max(5,parseInt(q.perPage,10)||10));
 const totalPages=Math.max(1,Math.ceil(total/perPage));
 const page=Math.min(totalPages,Math.max(1,parseInt(q[pageParam||'page'],10)||1));
 return {page,perPage,totalPages,offset:(page-1)*perPage};
}
function pagerHtml(basePath,params,pg,pageParam){
 if(pg.totalPages<=1)return ''; // one page: no disabled buttons to click
 const pp=pageParam||'page';
 const href=p=>{const u=new URLSearchParams(params);
   if(p>1)u.set(pp,p);else u.delete(pp);
   if(pg.perPage!==10)u.set('perPage',pg.perPage);else u.delete('perPage');
   const s=u.toString();return basePath+(s?'?'+s:'');};
 const prevLabel=L('পূর্ববর্তী','Previous'),nextLabel=L('পরবর্তী','Next');
 const prev=pg.page>1?`<a href="${esc(href(pg.page-1))}" rel="prev">${prevLabel}</a>`:`<span aria-disabled="true">${prevLabel}</span>`;
 const next=pg.page<pg.totalPages?`<a href="${esc(href(pg.page+1))}" rel="next">${nextLabel}</a>`:`<span aria-disabled="true">${nextLabel}</span>`;
 return `<nav class="pager" aria-label="${L('পৃষ্ঠা','Page')}">${prev} <span>${L('পৃষ্ঠা','Page')} ${bnNum(pg.page)} / ${bnNum(pg.totalPages)}</span> ${next}</nav>`;
}
// Dynamic table columns: no generic "তথ্য" column — each table shows the
// fields it actually has, under their own names (মৌজা, গঠিত বছর, ওয়ার্ড…).
const TYPE_BN={mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',
 torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',
 forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন'};
const typeLabel=row=>isEn()
 ?((Array.isArray(row.type)?row.type.map(t=>String(t).replace(/_/g,' ')).join(', ')
   :(row.type?String(row.type).replace(/_/g,' '):null))||null)
 :(row.type_bn||(Array.isArray(row.type)
 ?row.type.map(t=>TYPE_BN[t]||t).join(', '):(TYPE_BN[row.type]||row.type))||null);
const placeCell=(table,id)=>{const r=byId(table,id);
 return r?`<a href="/${table}/${r.id}${langQ()}">${esc(nm(r))}</a>`:null;};
const textCell=v=>v?esc(v):null;
// Resolve ancestor ids through the parent chain (village -> union -> …).
function parentIds(row){
 let union_id=row.union_id,upazila_id=row.upazila_id,
     district_id=row.district_id,division_id=row.division_id;
 if(union_id&&!upazila_id){const u=byId('unions',union_id);if(u)upazila_id=u.upazila_id;}
 if(row.municipality_id&&!upazila_id){const m=byId('municipalities',row.municipality_id);
   if(m){upazila_id=m.upazila_id;district_id=district_id||m.district_id;}}
 if(row.city_corporation_id&&!district_id){const c=byId('city-corporations',row.city_corporation_id);
   if(c){district_id=c.district_id;division_id=division_id||c.division_id;}}
 if(upazila_id&&!district_id){const u=byId('upazilas',upazila_id);if(u)district_id=u.district_id;}
 if(district_id&&!division_id){const d=byId('districts',district_id);if(d)division_id=d.division_id;}
 return {union_id,upazila_id,district_id,division_id};
}
const formedCol=['গঠিত বছর',r=>r.formed_year?bnYear(r.formed_year):null,'formed_year'];
const upazilaCol=['উপজেলা',(r,p)=>placeCell('upazilas',p.upazila_id),'upazila'];
const districtCol=['জেলা',(r,p)=>placeCell('districts',p.district_id),'district'];
const divisionCol=['বিভাগ',(r,p)=>placeCell('divisions',p.division_id),'division'];
const mauzaCol=['মৌজা',r=>textCell(r.mauza_en||r.mouza),'mauza'];
const wardCol=['ওয়ার্ড',r=>textCell(r.ward),'ward'];
const typeCol=['ধরন',r=>textCell(typeLabel(r)),'type'];
const TABLE_COLS={
 divisions:[formedCol],
 districts:[divisionCol,formedCol],
 upazilas:[districtCol,formedCol],
 unions:[upazilaCol,districtCol],
 villages:[mauzaCol,['ইউনিয়ন',(r,p)=>placeCell('unions',p.union_id),'union'],upazilaCol,districtCol],
 'city-corporations':[districtCol,divisionCol,formedCol],
 'city-areas':[wardCol,['থানা',r=>textCell(isEn()?(r.thana_en||r.thana_bn):(r.thana_bn||r.thana_en)),'thana'],mauzaCol,
   ['সিটি কর্পোরেশন',r=>placeCell('city-corporations',r.city_corporation_id),'city_corporation']],
 municipalities:[upazilaCol,districtCol],
 'municipality-areas':[wardCol,mauzaCol,
   ['পৌরসভা',r=>placeCell('municipalities',r.municipality_id),'municipality']],
 'special-units':[typeCol,upazilaCol,districtCol],
 'mass-graves':[typeCol,['অবস্থান',r=>textCell(r.location_text),'location'],mauzaCol,upazilaCol,districtCol],
 postcodes:[['পোস্টকোড',r=>textCell(r.postcode),'postcode'],upazilaCol,districtCol],
 thanas:[typeCol,upazilaCol,districtCol],
 'tourist-places':[['ইউনিয়ন',(r,p)=>placeCell('unions',p.union_id),'union'],['থানা',r=>placeCell('thanas',r.thana_id),'thana'],upazilaCol,districtCol],
 'post-offices':[['পোস্টকোড',r=>r.postcode_id?`<a href="/postcodes/${r.postcode_id}${langQ()}">${esc(r.postcode)}</a>`:textCell(r.postcode),'postcode'],typeCol,['থানা',r=>placeCell('thanas',r.thana_id),'thana'],districtCol],
 haors:[['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 bils:[['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 islands:[['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 chars:[['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 hills:[['উচ্চতা (মিটার)',r=>textCell(r.height_m!=null?bnNum(r.height_m):'—'),'height_m']],
 waterfalls:[['উচ্চতা (মিটার)',r=>textCell(r.height_m!=null?bnNum(r.height_m):'—'),'height_m']],
 forests:[['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 rivers:[['মূল নদী',r=>placeCell('rivers',r.parent_river_id),'parent_river'],['দৈর্ঘ্য (কিমি)',r=>textCell(r.length_km!=null?bnNum(r.length_km):'—'),'length_km'],['উৎস মুখ',r=>textCell(r.source_mouth||'—'),'source_mouth'],['পতিত মুখ',r=>textCell(r.outfall_mouth||'—'),'outfall_mouth']],
};
// Tables with no population/households of their own get no such columns.
const NO_POP=new Set(['mass-graves','postcodes','thanas','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','post-offices']);
// Table sorting: ?sort=<column>&order=asc|desc, applied server-side before
// pagination so JS on/off show the same order. Header click toggles
// ছোট থেকে বড় (asc) <-> বড় থেকে ছোট (desc); missing values stay last.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','location','postcode','length_km','source_mouth','outfall_mouth','parent_river','area_ha','height_m']);
function sortState(params,sortParam,orderParam){
 const sp=sortParam||'sort',op=orderParam||'order';
 const sort=params&&SORT_KEYS.has(params[sp])?params[sp]:null;
 return {sort,order:params&&params[op]==='desc'?'desc':'asc'};
}
function sortValue(table,row,key){
 const p=parentIds(row);
 const place=(t,id)=>{const r=byId(t,id);return r?(r.name_bn||r.name_en):null;};
 switch(key){
  case 'name_bn':return row.name_bn||row.name_en||null;
  case 'name_en':return row.name_en||row.name_bn||null;
  case 'population':{const t=rowTotals(table,row);return t?t.population:null;}
  case 'households':{const t=rowTotals(table,row);return t?t.households:null;}
  case 'formed_year':return row.formed_year!=null?Number(row.formed_year):null;
  case 'division':return place('divisions',p.division_id);
  case 'district':return place('districts',p.district_id);
  case 'upazila':return place('upazilas',p.upazila_id);
  case 'union':return place('unions',p.union_id);
  case 'city_corporation':return place('city-corporations',row.city_corporation_id);
  case 'municipality':return place('municipalities',row.municipality_id);
  case 'mauza':return row.mauza_en||row.mouza||null;
  case 'ward':return row.ward||null;
  case 'thana':return row.thana_bn||row.thana_en||place('thanas',row.thana_id);
  case 'type':return typeLabel(row);
  case 'location':return row.location_text||null;
  case 'postcode':return row.postcode?Number(row.postcode):null;
  case 'length_km':return row.length_km!=null?Number(row.length_km):null;
  case 'source_mouth':return row.source_mouth||null;
  case 'outfall_mouth':return row.outfall_mouth||null;
  case 'parent_river':return place('rivers',row.parent_river_id);
  case 'area_ha':return row.area_ha!=null?Number(row.area_ha):null;
  case 'height_m':return row.height_m!=null?Number(row.height_m):null;
  default:return null;
 }
}
const sortCache=new WeakMap();
function sortRows(table,rows,params){
 const {sort,order}=sortState(params);
 if(!sort)return rows;
 const cacheKey=table+'|'+sort+'|'+order;
 let byKey=sortCache.get(rows);
 if(byKey&&byKey.has(cacheKey))return byKey.get(cacheKey);
 const dir=order==='desc'?-1:1;
 const sorted=rows.map((r,i)=>[r,i,sortValue(table,r,sort)]).sort((a,b)=>{
   const x=a[2],y=b[2];
   if(x==null&&y==null)return a[1]-b[1];
   if(x==null)return 1; // missing always last
   if(y==null)return -1;
   const c=(typeof x==='number'&&typeof y==='number')?x-y
     :collator.compare(String(x),String(y));
   return c!==0?c*dir:a[1]-b[1];
 }).map(x=>x[0]);
 if(!byKey){byKey=new Map();sortCache.set(rows,byKey);}
 byKey.set(cacheKey,sorted);
 return sorted;
}
function dataTable(table,rows,pg,basePath,params,opts){
 if(!rows.length)return `<p>${L('কিছু পাওয়া যায়নি।','Nothing found.')}</p>`;
 const cols=TABLE_COLS[table]||[];
 const pageParam=(opts&&opts.pageParam)||'page';
 if(!pg)pg=pageInfo(params||{},rows.length,pageParam);
 const slice=rows.slice(pg.offset,pg.offset+pg.perPage);
 const start=pg.offset+1;
 const en=currentLang==='en';
 if(en)params={...(params||{}),lang:'en'}; // sort/pager keep the language
 const body=slice.map((r,i)=>{const t=rowTotals(table,r),p=parentIds(r);
  return `<tr><td class="num">${bnNum(start+i)}</td>`
    +(en?`<td><a href="/${table}/${r.id}?lang=en">${esc(r.name_en||r.name_bn||'—')}</a></td>`
        +`<td>${esc(r.name_bn||r.name_en||'—')}</td>`
       :`<td><a href="/${table}/${r.id}">${esc(r.name_bn||r.name_en||'—')}</a></td>`
        +`<td>${esc(r.name_en||r.name_bn||'—')}</td>`)
   +(NO_POP.has(table)?''
     :`<td class="num">${t&&t.population!=null?bnNum(t.population):'—'}</td>`
      +`<td class="num">${t&&t.households!=null?bnNum(t.households):'—'}</td>`)
   +cols.map(([,fn])=>`<td>${fn(r,p)||'—'}</td>`).join('')
   +`</tr>`;}).join('');
 const sortParam=(opts&&opts.sortParam)||'sort',orderParam=(opts&&opts.orderParam)||'order';
 const st=sortState(params,sortParam,orderParam);
 const th=(label,key)=>{
   if(!key||!basePath)return `<th scope="col">${esc(label)}</th>`;
   const active=st.sort===key;
   const nextOrder=active&&st.order==='asc'?'desc':'asc';
   const u=new URLSearchParams(params||{});
   u.set(sortParam,key);u.set(orderParam,nextOrder);u.delete(pageParam);
   const arrow=active?(st.order==='asc'?' ↑':' ↓'):' ↕';
   const aria=active?` aria-sort="${st.order==='asc'?'ascending':'descending'}"`:'';
   const title=isEn()?(nextOrder==='asc'?'Sort ascending':'Sort descending'):(nextOrder==='asc'?'ছোট থেকে বড় সাজান':'বড় থেকে ছোট সাজান');
   return `<th scope="col"${aria}><a class="sort-link${active?' active':''}" href="${esc(basePath+'?'+u.toString())}" title="${title}">${esc(label)}<span aria-hidden="true">${arrow}</span></a></th>`;
 };
 return `<div class="table-wrap"><table class="data-table"><thead><tr>`
  +`<th scope="col">#</th>`+(en?th('Name (English)','name_en')+th('Name (Bengali)','name_bn')
                              :th('নাম (বাংলা)','name_bn')+th('নাম (English)','name_en'))
  +(NO_POP.has(table)?'':th(L('জনসংখ্যা','Population'),'population')+th(L('খানা','Households'),'households'))
  +cols.map(([label,,key])=>th(isEn()?({'গঠিত বছর':'Formed year','উপজেলা':'Upazila','জেলা':'District','বিভাগ':'Division','মৌজা':'Mauza','ওয়ার্ড':'Ward','ধরন':'Type','ইউনিয়ন':'Union','থানা':'Thana','সিটি কর্পোরেশন':'City Corporation','পৌরসভা':'Municipality','অবস্থান':'Location','পোস্টকোড':'Postcode','মূল নদী':'Parent river','দৈর্ঘ্য (কিমি)':'Length (km)','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','আয়তন (হেক্টর)':'Area (ha)'}[label]||label):label,key)).join('')
  +`</tr></thead>`
  +`<tbody>${body}</tbody></table></div>`
  +pagerHtml(basePath,params||{},pg,pageParam);
}
const linkList=dataTable;
// Table region: the only part re-fetched on SPA sort/pager/filter, so the
// rest of the page (hero, detail facts, embedded map) is never reloaded.
// One search per page: a single ?q= filters every table on the page at
// once (main list, combined table, all related tables on a detail page),
// so the UI stays simple — one box, all tables queried together.
function matchQ(rows,term){
 if(!term)return rows;
 const nt=String(term).normalize('NFC').trim().toLowerCase();
 if(!nt)return rows;
 return rows.filter(r=>['name_bn','name_en','postcode','mauza_en','ward','location_text','thana_bn','thana_en']
   .some(f=>String(r[f]||'').normalize('NFC').toLowerCase().includes(nt)));
}
function filterForm(action,param,value,hidden){
 // Distinct search section (Jumman, 2026-12-26): own heading + boxed
 // background, clearly separate from the first table below it — the one
 // search queries every table on the page, not just the first.
 return `<div class="page-search-section"><h3 class="page-search-title">${L('সব টেবিলে খুঁজুন','Search all tables')}</h3>`
  +`<form class="list-filter page-search" method="get" action="${action}">`
  +Object.entries(hidden||{}).filter(([k,v])=>v!==undefined&&v!==''&&k!==param)
    .map(([k,v])=>`<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
  +`<input type="search" name="${param}" value="${esc(value||'')}" placeholder="${L('এই পাতার সব টেবিলে খুঁজুন…','Search all tables on this page…')}" aria-label="${L('এই পাতার সব টেবিলে খুঁজুন','Search all tables on this page')}">`
  +`<button type="submit">${L('খুঁজুন','Search')}</button></form></div>`;
}
const TR=(name)=>`<!--table-region-start:${name||'main'}--><div class="table-region" data-region="${name||'main'}">`,TRE='</div><!--table-region-end-->';
function itemListLd(table,rows,total,name,pg){
 const slice=pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60);
 const start=pg?pg.offset:0;
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:start+i+1,
   name:nm(r),url:`${SITE}/${table}/${r.id}`}))};
}


// One combined tab: পোস্ট অফিস ও পোস্টকোড — each list page also carries
// the other table below, with its own page/sort params and fragment region.
function combinedPostHtml(table,q,filterParams,sortParams){
 if(table!=='post-offices'&&table!=='postcodes')return '';
 const other=table==='post-offices'?'postcodes':'post-offices';
 const ocfg=TABLES[other];
 let orows=load(ocfg.file);
 for(const f of ['division_id','district_id','upazila_id','postcode','postcode_id'])
   if(q[f]!==undefined&&orows.some(r=>f in r))orows=orows.filter(r=>String(r[f])===String(q[f]));
 orows=matchQ(orows,q.q);
 const pp='page_'+other,sp='sort_'+other,op='order_'+other;
 orows=sortRows(other,orows,{sort:q[sp],order:q[op]});
 const opg=pageInfo(q,orows.length,pp);
 const params={...filterParams,...sortParams,...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})};
 if(q.page&&q.page!=='1')params.page=q.page;
 if(q[pp]&&q[pp]!=='1')params[pp]=q[pp];
 if(sortState(q,sp,op).sort){params[sp]=q[sp];params[op]=sortState(q,sp,op).order;}
 return TR('rel-'+other)+`<h3>${esc(isEn()?ocfg.pluralEn:ocfg.pluralBn)}</h3>`
   +`<p>${listSentenceHtml(other,orows.length,null,null)}</p>`
   +dataTable(other,orows,opg,'/'+table,params,{pageParam:pp,sortParam:sp,orderParam:op})+TRE;
}
const SOURCES_PAGE=`<section class="seo-prerender sources-page"><h2>তথ্যসূত্র</h2>
<p>Bangladesh Geo-র তথ্য ঠিক কোন কোন জায়গা থেকে সংগ্রহ করা হয়েছে, তার তালিকা নিচে দেওয়া হলো। প্রতিটি তথ্য যাচাই করে parent-এর সাথে যুক্ত করা হয়েছে; অনিশ্চিত তথ্য অনুমান করে বসানো হয়নি।</p>
<ol>
<li><strong>জনশুমারি ও গৃহগণনা ২০২২ — বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS)</strong><br>৬৪ জেলার Excel ফাইল থেকে গ্রাম, মহল্লা, সিটি ও পৌর এলাকার ইংরেজি নাম, কোড, খানা ও জনসংখ্যা (নারী, পুরুষ, হিজড়া) নেওয়া হয়েছে। মোট <strong>৯০,০৪৯টি</strong> গ্রাম এই তালিকা থেকেই এসেছে।<br><a href="https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220" target="_blank" rel="noopener">BBS জনশুমারি ২০২২-এর পৃষ্ঠা</a></li>
<li><strong>BBS জিওকোড তালিকা ২০১৭ (PDF)</strong><br>৬৪ জেলার জিওকোড PDF থেকে গ্রাম ও ইউনিয়নের বাংলা নাম নেওয়া হয়েছে।<br><a href="https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d" target="_blank" rel="noopener">BBS জিওকোড তালিকার পৃষ্ঠা</a></li>
<li><strong>BBS GIS / ArcGIS</strong><br>গ্রাম ও এলাকার অবস্থান (অক্ষাংশ, দ্রাঘিমাংশ) এবং ১৯ অঙ্কের জিওকোড এখান থেকে যাচাই করে নেওয়া হয়েছে।<br><a href="https://gis.gov.bd/geoportal-map" target="_blank" rel="noopener">gis.gov.bd</a></li>
<li><strong>ইউনিয়ন পরিষদের সরকারি ওয়েবসাইট</strong><br><strong>৪,৫৬৮টি</strong> ইউনিয়ন পরিষদের gov.bd সাইট থেকে গ্রামের বাংলা নাম সংগ্রহ ও যাচাই করা হয়েছে। বরিশালের ক্ষেত্রে Barisalpedia-ও ব্যবহার করা হয়েছে, আর সন্দেহজনক নাম Wikipedia ও সংবাদমাধ্যম দিয়ে যাচাই করা হয়েছে।</li>
<li><strong>বাংলা উইকিপিডিয়া — থানার তালিকা</strong><br><strong>৬৩৮টি</strong> থানার নাম ও জেলা এখান থেকে নেওয়া হয়েছে।<br><a href="https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE" target="_blank" rel="noopener">বাংলাদেশের থানার তালিকা</a></li>
<li><strong>ifahimreza/bangladesh-geojson — পোস্টকোড</strong><br><strong>১,৩৪৯টি</strong> পোস্টকোড ও পোস্ট অফিসের নাম এখান থেকে নেওয়া হয়েছে।<br><a href="https://github.com/ifahimreza/bangladesh-geojson" target="_blank" rel="noopener">GitHub repository</a></li>
<li><strong>সংগ্রামের নোটবুক ও মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয় — বধ্যভূমি ও গণকবর</strong><br><strong>৩,০৪৮টি</strong> বধ্যভূমি ও গণকবরের নাম, বিবরণ ও অবস্থান এই দুই সূত্র থেকে নেওয়া হয়েছে।<br><a href="https://songramernotebook.com/killing-fields" target="_blank" rel="noopener">সংগ্রামের নোটবুক</a></li>
<li><strong>VromonGuide — ভ্রমণের জায়গা</strong><br>VromonGuide (৮৫৪টি), Unseen Bangladesh-এর ৬৪ জেলার তালিকা (১১৮টি), উইকিভ্রমণের জেলাওয়ারী তালিকা (৯৩২টি, ৬০ জেলা), Goofly24-এর ৬৪ জেলার তালিকা, প্রত্নতত্ত্ব অধিদপ্তরের সংরক্ষিত প্রত্নস্থল (২৩৩টি) ও বাংলা উইকিপিডিয়ার উল্লেখযোগ্য স্থান মিলিয়ে, duplicate বাদ দিয়ে মোট <strong>২,০২৭টি</strong>।<br><a href="https://vromonguide.com/" target="_blank" rel="noopener">vromonguide.com</a></li>
<li><strong>ekdak.com — পোস্ট অফিস</strong><br>ডাক বিভাগের ekdak.com থেকে <strong>৯,৭৮৮টি</strong> পোস্ট অফিস, পোস্টকোড ও বিভাগ/জেলা/থানা parent নেওয়া হয়েছে।<br><a href="https://ekdak.com/thikana/postcode/" target="_blank" rel="noopener">ekdak.com</a></li>
<li><strong>Jummania-র নিজস্ব সংগ্রহ</strong><br>বিভাগ, জেলা, উপজেলা ও ইউনিয়নের মূল কাঠামো, গঠনের বছর, ওয়েবসাইটের ঠিকানা এবং অবস্থান Jummania-র হাতে তৈরি ডাটাবেজ থেকে এসেছে।</li>
</ol>
<p>কোনো তথ্যে ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a>-তে জানালে যাচাই করে ঠিক করা হবে।</p></section>`;

const SOURCES_PAGE_EN=`<section class="seo-prerender sources-page"><h2>Sources</h2>
<p>Below is the list of exactly where Bangladesh Geo data was collected from. Every item was verified and linked to its parent; uncertain data was not filled in by guessing.</p>
<ol>
<li><strong>Population and Housing Census 2022 — Bangladesh Bureau of Statistics (BBS)</strong><br>English names, codes, households and population (female, male, hijra) of villages, mahallas, city and municipality areas were taken from the Excel files of 64 districts. A total of <strong>90,049</strong> villages came from this list.<br><a href="https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220" target="_blank" rel="noopener">BBS Census 2022 page</a></li>
<li><strong>BBS Geocode List 2017 (PDF)</strong><br>Bengali names of villages and unions were taken from the geocode PDFs of 64 districts.<br><a href="https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d" target="_blank" rel="noopener">BBS geocode list page</a></li>
<li><strong>BBS GIS / ArcGIS</strong><br>Locations (latitude, longitude) of villages and areas and the 19-digit geocode were verified and taken from here.<br><a href="https://gis.gov.bd/geoportal-map" target="_blank" rel="noopener">gis.gov.bd</a></li>
<li><strong>Union Parishad government websites</strong><br>Bengali village names were collected and verified from the gov.bd sites of <strong>4,568</strong> Union Parishads. Barisalpedia was also used for Barishal, and doubtful names were verified with Wikipedia and news media.</li>
<li><strong>Bangla Wikipedia — list of thanas</strong><br>Names and districts of <strong>638</strong> thanas were taken from here.<br><a href="https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE" target="_blank" rel="noopener">List of thanas of Bangladesh</a></li>
<li><strong>ifahimreza/bangladesh-geojson — postcodes</strong><br><strong>1,349</strong> postcodes and post office names were taken from here.<br><a href="https://github.com/ifahimreza/bangladesh-geojson" target="_blank" rel="noopener">GitHub repository</a></li>
<li><strong>Songramer Notebook and Ministry of Liberation War Affairs — killing fields and mass graves</strong><br>Names, descriptions and locations of <strong>3,048</strong> killing fields and mass graves were taken from these two sources.<br><a href="https://songramernotebook.com/killing-fields" target="_blank" rel="noopener">Songramer Notebook</a></li>
<li><strong>VromonGuide — tourist places</strong><br>VromonGuide (854), Unseen Bangladesh 64-district list (118), Wikivoyage district list (932, 60 districts), Goofly24 64-district list, Department of Archaeology protected sites (233) and Bengali Wikipedia notable places merged and deduplicated, for <strong>2,027</strong> total.<br><a href="https://vromonguide.com/" target="_blank" rel="noopener">vromonguide.com</a></li>
<li><strong>ekdak.com — post offices</strong><br><strong>9,788</strong> post offices with postcodes and division/district/thana parents were taken from Bangladesh Post Office's ekdak.com.<br><a href="https://ekdak.com/thikana/postcode/" target="_blank" rel="noopener">ekdak.com</a></li>
<li><strong>Jummania's own collection</strong><br>The main structure of divisions, districts, upazilas and unions, formed years, website addresses and locations came from Jummania's hand-made database.</li>
</ol>
<p>If you find an error in any data, let us know in the <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a> and it will be verified and corrected.</p></section>`;
const normCache=new WeakMap();
const SEARCH_FIELDS=['name_bn','name_en','thana_bn','thana_en','postcode','mauza_en','ward','location_text'];
function normEntry(row){
 let e=normCache.get(row);
 if(!e){const vals=SEARCH_FIELDS.map(f=>String(row[f]||'').normalize('NFC').trim().toLowerCase());
   e={vals,joined:vals.join('\n')};normCache.set(row,e);}
 return e;
}
module.exports=async(req,res)=>{
 const url=new URL(req.url,'http://x');
 let parts=(url.searchParams.get('path')||url.pathname.replace(/^\//,'')).split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);delete q.path;
 // Legacy per-table search links (?q_<table>=) fold into the one ?q=.
 if(!q.q){const lk=Object.keys(q).find(k=>k.startsWith('q_')&&q[k]);if(lk)q.q=q[lk];}
 for(const k of Object.keys(q))if(k.startsWith('q_'))delete q[k];
 currentLang=q.lang==='en'?'en':'bn';currentPath=url.pathname.startsWith('/api/page')?'/':url.pathname;
 const cq=new URLSearchParams(url.searchParams);cq.delete('path');currentQuery=cq.toString();
 let out;
 try{
  if(parts[0]==='analysis'){
    out=render({title:L('বিশ্লেষণ — Bangladesh Geo','Analysis — Bangladesh Geo'),
      description:L('বাংলাদেশের ৮ বিভাগের তুলনামূলক বিশ্লেষণ টেবিল: জনসংখ্যা, খানা, জেলা, উপজেলা, ইউনিয়ন ও গ্রাম।',
        'Comparative analysis table of the 8 divisions of Bangladesh: population, households, districts, upazilas, unions and villages.'),
      canonical:SITE+'/analysis',tab:'analysis',
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('বিশ্লেষণ','Analysis'),url:SITE+'/analysis',inLanguage:currentLang}},
      analysisHtml(q));
  }else if(parts[0]==='sources'){
    out=render({title:L('তথ্যসূত্র — Bangladesh Geo','Sources — Bangladesh Geo'),
      description:L('Bangladesh Geo-র তথ্য কোথা থেকে সংগ্রহ করা হয়েছে: BBS জনশুমারি ২০২২, জিওকোড ২০১৭, GIS, ইউনিয়ন পরিষদের সাইট, উইকিপিডিয়া, পোস্টকোড ও বধ্যভূমি ও গণকবরের সূত্র।',
        'Where Bangladesh Geo data was collected from: BBS Census 2022, geocode 2017, GIS, Union Parishad sites, Wikipedia, postcode and killing field and mass grave sources.'),
      canonical:SITE+'/sources',tab:null,
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('তথ্যসূত্র','Sources'),url:SITE+'/sources',inLanguage:currentLang}},
      isEn()?SOURCES_PAGE_EN:SOURCES_PAGE);
  }else if(parts[0]==='search'){
    const term=(q.q||'').trim();
    let body=`<section class="seo-prerender"><h2>${L('খোঁজা হয়েছে','Searched')}${term?' “'+esc(term)+'”':''}</h2>`;
    if(term){
      const norm=v=>String(v||'').normalize('NFC').trim().toLowerCase();
      const nt=norm(term);const scored=[];
      for(const [table,cfg] of Object.entries(TABLES)){
        for(const row of load(cfg.file)){
          const entry=normEntry(row);
          if(!nt.includes('\n')&&!entry.joined.includes(nt))continue;
          let best=null;
          for(let i=0;i<SEARCH_FIELDS.length;i++){
            const f=SEARCH_FIELDS[i],v=entry.vals[i];if(!v||!v.includes(nt))continue;
            const name=(f==='name_bn'||f==='name_en');
            const sc=v===nt?0:v.startsWith(nt)?(name?1:3):(name?2:4);
            if(best===null||sc<best)best=sc;
          }
          if(best!==null)scored.push({s:best,table,row});
        }
      }
      scored.sort((a,b)=>a.s-b.s);
      const groups={};for(const x of scored)(groups[x.table]=groups[x.table]||[]).push(x.row);
      const sortParams={q:term,...(isEn()?{lang:'en'}:{}),...(q.perPage?{perPage:q.perPage}:{})};
      for(const t of Object.keys(groups)){
        if(q['page_'+t])sortParams['page_'+t]=q['page_'+t];
        if(sortState(q,'sort_'+t,'order_'+t).sort){sortParams['sort_'+t]=q['sort_'+t];sortParams['order_'+t]=sortState(q,'sort_'+t,'order_'+t).order;}
      }
      body+=isEn()?`<p class="meta">Total <strong>${bnNum(scored.length)}</strong> results</p>`
        :`<p class="meta">মোট <strong>${bnNum(scored.length)}টি</strong> ফলাফল</p>`;
      for(const [table,rows] of Object.entries(groups)){
        const gpg=pageInfo(q,rows.length,'page_'+table);
        const grows=sortRows(table,rows,{sort:q['sort_'+table],order:q['order_'+table]});
        body+=TR('search-'+table)+`<h3>${esc(isEn()?TABLES[table].en:TABLES[table].bn)} (${bnNum(rows.length)})</h3>`
                    +dataTable(table,grows,gpg,'/search',sortParams,{pageParam:'page_'+table,sortParam:'sort_'+table,orderParam:'order_'+table})+TRE;
      }
      body+=`<p>${esc(sourceLine('villages'))}</p>`;
    }
    body+=`<p><a href="/api/search?q=${encodeURIComponent(term)}">JSON API</a></p></section>`;
    out=render({title:L(`খুঁজুন: ${term} — Bangladesh Geo`,`Search: ${term} — Bangladesh Geo`),
      description:L(`বাংলাদেশের গ্রাম, ইউনিয়ন, উপজেলা, জেলা, থানা ও পোস্টকোড খুঁজুন।`,
        `Search villages, unions, upazilas, districts, thanas and postcodes of Bangladesh.`),
      canonical:SITE+'/search',noindex:true,tab:null},body);
  }else if(TABLES[parts[0]]&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    let rows=load(cfg.file);
    for(const f of ['division_id','district_id','upazila_id','union_id','city_corporation_id','municipality_id','postcode','postcode_id','parent_river_id'])
      if(q[f]!==undefined)rows=rows.filter(r=>String(r[f])===String(q[f]));
    if(q.q){const nt=String(q.q).normalize('NFC').trim().toLowerCase();
      rows=rows.filter(r=>(nt.includes('\n')||normEntry(r).joined.includes(nt))
        &&['name_bn','name_en','postcode','mauza_en','ward','location_text']
        .some(f=>String(r[f]||'').normalize('NFC').toLowerCase().includes(nt)));}
    rows=sortRows(table,rows,q);
    const total=rows.length;
    const parentHint=['division_id','district_id','upazila_id','union_id'].filter(f=>q[f])
      .map(f=>{const t={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',union_id:'unions'}[f];
        const r=byId(t,q[f]);return r?nm(r):null;}).filter(Boolean).join(', ');
    const parentField=['union_id','upazila_id','district_id','division_id','city_corporation_id','municipality_id']
      .find(f=>q[f]);
    const parentTable=parentField?{union_id:'unions',upazila_id:'upazilas',district_id:'districts',division_id:'divisions',city_corporation_id:'city-corporations',municipality_id:'municipalities'}[parentField]:null;
    const parentRow=parentField?byId(parentTable,q[parentField]):null;
    const sentence=listSentence(table,total,parentRow);
    const title=isEn()
      ?`${cfg.pluralEn} (${cfg.pluralBn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`
      :`${cfg.pluralBn} (${cfg.pluralEn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`;
    const desc=isEn()
      ?`${sentence.replace(/:$/,'')}. The list with Bengali and English names and sources is given here.`
      :`${sentence.replace(/:$/,'')}। বাংলা ও ইংরেজি নামসহ তালিকা ও তথ্যসূত্র এখানে দেওয়া আছে।`;
    const pg=pageInfo(q,total);
    const filterParams={};for(const f of ['division_id','district_id','upazila_id','union_id','city_corporation_id','municipality_id','postcode','postcode_id','parent_river_id'])if(q[f]!==undefined)filterParams[f]=q[f];
    const sortParams=sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{};
    const canonParams=new URLSearchParams({...filterParams,...sortParams});
    if(pg.page>1)canonParams.set('page',pg.page);
    if(pg.perPage!==10)canonParams.set('perPage',pg.perPage);
    const canonQuery=canonParams.toString();
    const jsonld={'@context':'https://schema.org','@graph':[
      {'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:L('বাংলাদেশ জিও','Bangladesh Geo'),item:SITE+'/'},
        {'@type':'ListItem',position:2,name:isEn()?cfg.pluralEn:cfg.pluralBn,item:SITE+'/'+table}]},
      itemListLd(table,rows,total,sentence.replace(/:$/,''),pg)]};
    out=render({title,description:desc,canonical:SITE+'/'+table+(canonQuery?'?'+canonQuery:''),jsonld,tab:TABLE_TAB[table]},
      `<section class="seo-prerender"><h2>${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</h2><p>${listSentenceHtml(table,total,parentRow,parentTable)}</p>`
      +filterForm('/'+table,'q',q.q,{...filterParams,...sortParams,
        ...Object.fromEntries(Object.entries(q).filter(([k])=>/^(sort_|order_)/.test(k))),
        ...(isEn()?{lang:'en'}:{})})
      +(isEn()
        ?`<p class="meta">Total <strong>${bnNum(total)}</strong> · Page ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · Showing ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`
        :`<p class="meta">মোট <strong>${bnNum(total)}টি</strong> · পৃষ্ঠা ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · দেখানো হচ্ছে ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`)
      +TR()+`${linkList(table,rows,pg,'/'+table,{...filterParams,...sortParams,...(q.q?{q:q.q}:{}),...Object.fromEntries(Object.entries(q).filter(([k])=>/^(page_|sort_|order_)/.test(k))),...(q.perPage?{perPage:q.perPage}:{})})}${TRE}`
      +combinedPostHtml(table,q,filterParams,sortParams)
      +`<p>${esc(sourceLine(table))}</p><p><a href="/api/${table}">JSON API</a></p></section>`);
  }else if(TABLES[parts[0]]&&parts.length===2){
    const table=parts[0],cfg=TABLES[table],row=byId(table,parts[1]);
    if(!row){
      out=render({title:L('পাওয়া যায়নি — Bangladesh Geo','Not found — Bangladesh Geo'),
        description:L('এই তথ্যটি পাওয়া যায়নি।','This data was not found.'),
        canonical:SITE+'/'+table,noindex:true,tab:TABLE_TAB[table]},
        `<section class="seo-prerender"><h2>${L('পাওয়া যায়নি','Not found')}</h2><p><a href="/${table}${langQ()}">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</a></p></section>`,404);
    }else{
      const chain=parents(table,row);
      const chainBn=chain.map(p=>nm(p.row)).filter(Boolean).join(', ');
      const otherName=isEn()?row.name_bn:row.name_en;
      const title=`${nm(row)}${otherName&&nm(row)!==otherName?' ('+otherName+')':''} — ${isEn()?cfg.en:cfg.bn}${chainBn?', '+chainBn:''} | Bangladesh Geo`;
      const desc=describe(table,row,chain);
      const crumbs=[{table:null,row:null,label:L('বাংলাদেশ জিও','Bangladesh Geo'),href:'/'+langQ()}]
        .concat(chain.slice().reverse().map(p=>({label:nm(p.row),href:`/${p.table}/${p.row.id}${langQ()}`})))
        .concat([{label:nm(row),href:`/${table}/${row.id}${langQ()}`}]);
      const jsonld={'@context':'https://schema.org','@graph':[
        {'@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.label,item:SITE+c.href}))},
        {'@type':'Place',name:nmEn(row),alternateName:nm(row),description:desc,url:`${SITE}/${table}/${row.id}`,
         ...(chain.length?{containedInPlace:chain.map(p=>({'@type':'Place',name:nm(p.row),url:`${SITE}/${p.table}/${p.row.id}`}))}:{}),
         ...(row.latitude!=null&&row.longitude!=null?{geo:{'@type':'GeoCoordinates',latitude:row.latitude,longitude:row.longitude}}:{})},
      ]};
      // Every list that sits under this parent (direct foreign key):
      // child table first, then the rest — districts, upazilas, unions,
      // villages, city corporations/areas, municipalities/areas, thanas,
      // postcodes, killing fields and mass graves, special units, tourist places.
      let relatedHtml='';const extraCounts=[];
      const FK={divisions:'division_id',districts:'district_id',upazilas:'upazila_id',unions:'union_id',villages:'village_id',thanas:'thana_id','city-corporations':'city_corporation_id',municipalities:'municipality_id','special-units':'special_unit_id',postcodes:'postcode_id'};
      const fk=FK[table];
      const RELATED={
        division_id:['districts','city-corporations','municipalities','thanas','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests'],
        district_id:['upazilas','city-corporations','municipalities','thanas','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests'],
        upazila_id:['unions','municipalities','thanas','postcodes','post-offices','mass-graves','special-units','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests'],
        union_id:['villages','mass-graves','tourist-places'],
        village_id:['mass-graves'],
        thana_id:['post-offices','tourist-places'],
        postcode_id:['post-offices'],
        city_corporation_id:['city-areas','mass-graves'],
        municipality_id:['municipality-areas'],
        special_unit_id:['villages'],
      };
      const ch=CHILDREN[table];
      let relTables=fk?(RELATED[fk]||[]).filter(t=>t!==table):[];
      if(ch)relTables=[ch[0],...relTables.filter(t=>t!==ch[0])];
      const relData=relTables
        .map(t=>[t,load(TABLES[t].file).filter(r=>r[fk]===row.id||(Array.isArray(r[fk+'s'])&&r[fk+'s'].includes(row.id)))])
        .filter(([,rows])=>rows.length);
      for(const [t,rows] of relData)
        extraCounts.push([isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn,rows.length]);
      // Each related table paginates/sorts independently; child keeps the
      // plain ?page=&sort= names, tourist its touristPage/tsort names.
      const paramNames=t=>ch&&t===ch[0]?['page','sort','order']
        :t==='tourist-places'?['touristPage','tsort','torder']
        :['page_'+t,'sort_'+t,'order_'+t];
      const detailParams={};
      if(q.q)detailParams.q=q.q;
      if(q.perPage)detailParams.perPage=q.perPage;
      for(const [t] of relData){const [pp,sp,op]=paramNames(t);
        if(q[pp]&&q[pp]!=='1')detailParams[pp]=q[pp];
        if(sortState(q,sp,op).sort){detailParams[sp]=q[sp];detailParams[op]=sortState(q,sp,op).order;}}
      if(isEn())detailParams.lang='en';
      for(const [t,rows0] of relData){const [pp,sp,op]=paramNames(t);
        const rows=sortRows(t,matchQ(rows0,q.q),{sort:q[sp],order:q[op]});
        const pg=pageInfo(q,rows.length,pp);
        const region=ch&&t===ch[0]?'child':t==='tourist-places'?'tourist':'rel-'+t;
        relatedHtml+=TR(region)
          +`<h3>${esc(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn)}</h3>`
          +`<p>${listSentenceHtml(t,rows.length,row,table)}</p>`
          +dataTable(t,rows,pg,`/${table}/${row.id}`,detailParams,{pageParam:pp,sortParam:sp,orderParam:op})
          +TRE;
        if(ch&&t===ch[0])jsonld['@graph'].push(itemListLd(t,rows,rows.length,listSentence(t,rows.length,row).replace(/:$/,''),pg));
      }
      const prerender=`<section class="seo-prerender"><nav aria-label="breadcrumb">`
        +crumbs.map(c=>`<a href="${c.href}">${esc(c.label)}</a>`).join(' › ')
        +`</nav><h2>${esc(nm(row))}${otherName&&nm(row)!==otherName?' ('+esc(otherName)+')':''}</h2>`
        +describeHtml(table,row,chain)
        +detailFacts(table,row,extraCounts)
        +detailMapPlaceholder(row,chain)
        +(relData.length?filterForm(`/${table}/${row.id}`,'q',q.q,
          Object.fromEntries(Object.entries(detailParams).filter(([k])=>!/^(page|touristPage|page_)/.test(k)))):'')
        +relatedHtml
        +`<p>${esc(sourceLine(table))}</p>`
        +`<p><a href="/api/${table}/${row.id}">JSON API</a> · <a href="/${table}${langQ()}">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</a></p></section>`;
      out=render({title,description:desc,canonical:`${SITE}/${table}/${row.id}`,jsonld,tab:TABLE_TAB[table]},prerender);
    }
  }else{
    out=render({title:L('বাংলাদেশ জিও — Bangladesh Geo | ৯০,০৪৯ গ্রাম, বিভাগ, জেলা, উপজেলা, ইউনিয়ন',
        'Bangladesh Geo — বাংলাদেশ জিও | 90,049 villages, divisions, districts, upazilas, unions'),
      description:L('Bangladesh Geo — বাংলাদেশের ৮ বিভাগ, ৬৪ জেলা, ৫০৩ উপজেলা, ৪,৫৮২ ইউনিয়ন ও ৯০,০৪৯ গ্রামের উন্মুক্ত তথ্য।',
        'Bangladesh Geo — open data on 8 divisions, 64 districts, 503 upazilas, 4,582 unions and 90,049 villages of Bangladesh.'),
      canonical:SITE+'/'},
      `<section class="seo-prerender"><h2>${L('বিভাগসমূহ','Divisions')}</h2><p>${listSentenceHtml('divisions',matchQ(load('divisions'),q.q).length,null,null)}</p>`
      +filterForm('/','q',q.q,{...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(isEn()?{lang:'en'}:{})})
      +TR()+dataTable('divisions',sortRows('divisions',matchQ(load('divisions'),q.q),q),pageInfo(q,matchQ(load('divisions'),q.q).length),'/',{...(q.q?{q:q.q}:{}),...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(q.perPage?{perPage:q.perPage}:{})})
      +TRE+`<p>${esc(sourceLine('divisions'))}</p><p><a href="/api/divisions">JSON API</a></p></section>`);
  }
 }catch(e){
   // Never break the UI for SEO: fall back to plain shell.
   out={html:getTemplate(),status:200};
 }
 if(q.fragment==='table'){
   if(q.region==='all'){
     // One-search submit: every table region on the page, nothing else.
     const blocks=[...out.html.matchAll(/<!--table-region-start:[a-z-]+-->([\s\S]*?)<!--table-region-end-->/g)].map(m=>m[1]);
     out={html:blocks.join(''),status:blocks.length?200:404};
   }else{
     const name=(q.region||'').replace(/[^a-z-]/g,'');
     const re=name?new RegExp('<!--table-region-start:'+name+'-->([\\s\\S]*?)<!--table-region-end-->')
                  :/<!--table-region-start:[a-z-]+-->([\s\S]*?)<!--table-region-end-->/;
     const m=out.html.match(re);
     out={html:m?m[1]:'',status:m?200:404};
   }
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(out.html);
};
