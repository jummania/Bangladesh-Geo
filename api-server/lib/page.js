// Server-side meta injection + crawler prerender for UI routes.
// UI URL mirrors API: /villages/8191 here, /api/villages/8191 for JSON.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SITE='https://geo.jummania.com';
// Vercel CPU (2026-12-28): data only changes on redeploy and a new
// deployment purges the CDN cache, so CDN TTL can be long — every
// revalidation is a function invocation billed as Active CPU (Hobby
// 4h/month, 75% used). Browser max-age stays short (300s) so a fresh
// deploy is seen within minutes; revalidation then hits the CDN.
const CACHE_OK='public, max-age=300, s-maxage=2592000, stale-while-revalidate=604800';
// Deterministic per deployment (404/400/redirect): CDN-cache long,
// browser max-age=0 so no redirect/404 can stick in a browser.
const CACHE_CDN='public, max-age=0, s-maxage=2592000, stale-while-revalidate=604800';
// Data last-updated date (Jumman, 2026-12-26): shown as plain text in the
// footer so time-sensitive statuses (e.g. a port under construction) are
// not misleading later. Update this ONE constant when data changes;
// never render today's date automatically. shell.html/app.js carry the
// same text as fallback/JS-toggle mirror — keep them in sync.
const DATA_UPDATED='2026-12-31';
const lastUpdatedText=()=>{const [y,m,d]=DATA_UPDATED.split('-').map(Number);
 const bnM=['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
 const enM=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const bn=n=>String(n).replace(/\d/g,c=>'০১২৩৪৫৬৭৮৯'[c]);
 return isEn()?`Last updated: ${d} ${enM[m-1]} ${y}`:`সর্বশেষ হালনাগাদ: ${bn(d)} ${bnM[m-1]} ${bn(y)}`;};
// Commit version (Jumman, 2026-12-29, plain225; hash link plain232):
// footer shows the deployed commit hash, clickable to that commit on
// GitHub, so a stale LiteSpeed-cached page is recognisable at a
// glance. Read from the deployed clone's .git (repo root is one level
// above api-server/). Zip deploys have no .git: BUILD_VERSION
// fallback, bump it with each plainNNN commit. Cached 60s.
const BUILD_VERSION='plain257';
let versionCache={at:0,hash:''};
function deployedHash(){
 const now=Date.now();
 if(now-versionCache.at<60000)return versionCache.hash; // zip deploy (no .git): cache the empty hash too, else every page re-reads HEAD paths
 let hash='';
 for(const gitDir of [path.join(__dirname,'..','..','.git'),path.join(__dirname,'..','.git')]){
  try{
   const head=fs.readFileSync(path.join(gitDir,'HEAD'),'utf8').trim();
   if(/^[0-9a-f]{40}$/.test(head))hash=head;
   else if(head.startsWith('ref:')){
    const ref=head.slice(4).trim();
    try{hash=fs.readFileSync(path.join(gitDir,ref),'utf8').trim();}catch(e){
     const packed=fs.readFileSync(path.join(gitDir,'packed-refs'),'utf8');
     for(const line of packed.split('\n'))if(line.endsWith(' '+ref))hash=line.slice(0,40);
    }
   }
   if(/^[0-9a-f]{40}$/.test(hash))break;
   hash='';
  }catch(e){}
 }
 versionCache={at:now,hash};
 return hash;
}
const versionHtml=()=>{const hash=deployedHash();
 const label=isEn()?'Version':'ভার্সন';
 return hash?`${label}: <a href="https://github.com/jummania/Bangladesh-Geo/commit/${hash}" target="_blank" rel="noopener" title="${hash}">${hash.slice(0,7)}</a>`
  :`${label}: ${BUILD_VERSION}`;};
const TABLES={
 divisions:{file:'divisions',filters:['formed_year'],bn:'বিভাগ',en:'Division',pluralBn:'বিভাগসমূহ',pluralEn:'Divisions'},
 districts:{file:'districts',filters:['division_id','formed_year'],bn:'জেলা',en:'District',pluralBn:'জেলাসমূহ',pluralEn:'Districts'},
 upazilas:{file:'upazilas',filters:['district_id','division_id','formed_year'],bn:'উপজেলা',en:'Upazila',pluralBn:'উপজেলাসমূহ',pluralEn:'Upazilas'},
 unions:{file:'unions',filters:['upazila_id','district_id','division_id'],bn:'ইউনিয়ন',en:'Union',pluralBn:'ইউনিয়নসমূহ',pluralEn:'Unions'},
 villages:{file:'villages',filters:['mouza_id','union_id','special_unit_id','upazila_id','district_id','division_id'],bn:'গ্রাম',en:'Village',pluralBn:'গ্রামসমূহ',pluralEn:'Villages'},
 'city-corporations':{file:'city_corporations',filters:['district_id','division_id','formed_year'],bn:'সিটি কর্পোরেশন',en:'City Corporation',pluralBn:'সিটি কর্পোরেশনসমূহ',pluralEn:'City Corporations'},
 'city-areas':{file:'city_areas',filters:['mouza_id','city_corporation_id','district_id','division_id','ward'],bn:'সিটি এলাকা',en:'City Area',pluralBn:'সিটি এলাকাসমূহ',pluralEn:'City Areas'},
 municipalities:{file:'municipalities',filters:['upazila_id','district_id','division_id'],bn:'পৌরসভা',en:'Municipality',pluralBn:'পৌরসভাসমূহ',pluralEn:'Municipalities'},
 'municipality-areas':{file:'municipality_areas',filters:['mouza_id','municipality_id','upazila_id','district_id','division_id','ward'],bn:'পৌর এলাকা',en:'Municipality Area',pluralBn:'পৌর এলাকাসমূহ',pluralEn:'Municipality Areas'},
 'special-units':{file:'special_units',filters:['upazila_id','district_id','division_id','type'],bn:'বিশেষ ইউনিট',en:'Special Unit',pluralBn:'বিশেষ ইউনিটসমূহ',pluralEn:'Special Units'},
 'mass-graves':{file:'mass_graves',filters:['village_id','city_area_id','municipality_area_id','mouza_id','mouza_bn','mouza_en','union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type'],bn:'বধ্যভূমি ও গণকবর',en:'Killing Field & Mass Grave',pluralBn:'বধ্যভূমি ও গণকবর',pluralEn:'Killing Fields & Mass Graves'},
 postcodes:{file:'postcodes',filters:['upazila_id','district_id','division_id','postcode'],bn:'পোস্টকোড',en:'Postcode',pluralBn:'পোস্টকোডসমূহ',pluralEn:'Postcodes'},
 thanas:{file:'thanas',filters:['upazila_id','city_corporation_id','district_id','division_id','type_bn'],bn:'থানা',en:'Thana',pluralBn:'থানাসমূহ',pluralEn:'Thanas'},
 'post-offices':{file:'post_offices',filters:['thana_id','upazila_id','city_corporation_id','district_id','division_id','postcode_id','postcode','type'],bn:'পোস্ট অফিস',en:'Post Office',pluralBn:'পোস্ট অফিসসমূহ',pluralEn:'Post Offices'},
 'tourist-places':{file:'tourist_places',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type','tag'],bn:'ভ্রমণের জায়গা',en:'Tourist Place',pluralBn:'ভ্রমণের জায়গাসমূহ',pluralEn:'Tourist Places'},
 rivers:{file:'rivers',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','parent_river_id','length_km','source_mouth','outfall_mouth'],bn:'নদী',en:'River',pluralBn:'নদীসমূহ',pluralEn:'Rivers'},
 haors:{file:'haors',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha'],bn:'হাওর',en:'Haor',pluralBn:'হাওরসমূহ',pluralEn:'Haors'},
 bils:{file:'bils',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha'],bn:'বিল',en:'Bil',pluralBn:'বিলসমূহ',pluralEn:'Bils'},
 islands:{file:'islands',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','status','area_ha'],bn:'দ্বীপ',en:'Island',pluralBn:'দ্বীপসমূহ',pluralEn:'Islands'},
 chars:{file:'chars',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','type','area_ha'],bn:'চর',en:'Char',pluralBn:'চরসমূহ',pluralEn:'Chars'},
 hills:{file:'hills',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','height_m'],bn:'পাহাড়',en:'Hill',pluralBn:'পাহাড়সমূহ',pluralEn:'Hills'},
 waterfalls:{file:'waterfalls',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids'],bn:'ঝরনা',en:'Waterfall',pluralBn:'ঝরনাসমূহ',pluralEn:'Waterfalls'},
 forests:{file:'forests',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','type','area_ha','established_year'],bn:'বন ও জাতীয় উদ্যান',en:'Forest & National Park',pluralBn:'বন ও জাতীয় উদ্যানসমূহ',pluralEn:'Forests & National Parks'},
 'railway-stations':{file:'railway_stations',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','station_code','type','status_bn','train_count','platforms','tracks','parking','bicycle','disabled_access','line_en','line_bn','opened_year','closed_year'],bn:'রেলস্টেশন',en:'Railway Station',pluralBn:'রেলস্টেশনসমূহ',pluralEn:'Railway Stations'},
 airports:{file:'airports',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','type','operator_en','elevation_m','authority'],bn:'বিমানবন্দর',en:'Airport',pluralBn:'বিমানবন্দরসমূহ',pluralEn:'Airports'},
 ports:{file:'ports',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','union_ids','thana_id','thana_ids','municipality_id','municipality_ids','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','river_ids','type','status'],bn:'নদী-বন্দর',en:'River Port',pluralBn:'নদী-বন্দরসমূহ',pluralEn:'River Ports'},
 'health-facilities':{file:'health_facilities',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','code','type','type_bn','agency','is_private','beds'],bn:'স্বাস্থ্য প্রতিষ্ঠান',en:'Health Facility',pluralBn:'স্বাস্থ্য প্রতিষ্ঠানসমূহ',pluralEn:'Health Facilities'},
 'education-institutions':{file:'education_institutions',filters:['thana_id','upazila_id','district_id','division_id','eiin','type','level','management','is_mpo','post_office_en'],bn:'শিক্ষা প্রতিষ্ঠান',en:'Education Institution',pluralBn:'শিক্ষা প্রতিষ্ঠানসমূহ',pluralEn:'Education Institutions'},
 'primary-schools':{file:'primary_schools',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','code','type','teachers','students','cluster_en','cluster_bn'],bn:'সরকারি প্রাথমিক বিদ্যালয়',en:'Govt. Primary School',pluralBn:'সরকারি প্রাথমিক বিদ্যালয়সমূহ',pluralEn:'Govt. Primary Schools'},
 'power-plants':{file:'power_plants',filters:['union_id','thana_id','municipality_id','upazila_id','district_id','division_id','fuel','owner_en','ownership','status','capacity_mw'],bn:'বিদ্যুৎকেন্দ্র',en:'Power Plant',pluralBn:'বিদ্যুৎকেন্দ্রসমূহ',pluralEn:'Power Plants'},
 cantonments:{file:'cantonments',filters:['union_id','thana_id','upazila_id','district_id','division_id'],bn:'সেনানিবাস',en:'Cantonment',pluralBn:'সেনানিবাসসমূহ',pluralEn:'Cantonments'},
 hatbazars:{file:'hatbazars',filters:['union_id','upazila_id','district_id','division_id','lease_value_bdt','area_acres','chandina_viti_count'],bn:'হাটবাজার',en:'Hatbazar',pluralBn:'হাটবাজারসমূহ',pluralEn:'Hatbazars'},
 'fire-stations':{file:'fire_stations',filters:['union_id','thana_id','municipality_id','upazila_id','city_area_id','district_id','division_id','type'],bn:'ফায়ার স্টেশন',en:'Fire Station',pluralBn:'ফায়ার স্টেশনসমূহ',pluralEn:'Fire Stations'},
 'bus-terminals':{file:'bus_terminals',filters:['city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','district_id','division_id','type'],bn:'বাস টার্মিনাল',en:'Bus Terminal',pluralBn:'বাস টার্মিনালসমূহ',pluralEn:'Bus Terminals'},
 mouzas:{file:'mouzas',filters:['union_id','municipality_id','city_corporation_id','upazila_id','district_id','division_id','code','ward'],bn:'মৌজা',en:'Mouza',pluralBn:'মৌজাসমূহ',pluralEn:'Mouzas'},
 'bank-branches':{file:'bank_branches',filters:['thana_id','upazila_id','district_id','division_id','bank_en','bank_code','branch_code','is_head_office'],bn:'ব্যাংক শাখা',en:'Bank Branch',pluralBn:'ব্যাংক শাখাসমূহ',pluralEn:'Bank Branches'},
 'medical-colleges':{file:'medical_colleges',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type','seats'],bn:'মেডিকেল কলেজ',en:'Medical College',pluralBn:'মেডিকেল কলেজসমূহ',pluralEn:'Medical Colleges'},
 'gas-fields':{file:'gas_fields',filters:['union_id','thana_id','upazila_id','district_id','division_id','status','discovery_year'],bn:'গ্যাসক্ষেত্র',en:'Gas Field',pluralBn:'গ্যাসক্ষেত্রসমূহ',pluralEn:'Gas Fields'},
 'gi-products':{file:'gi_products',filters:['union_id','thana_id','upazila_id','district_id','division_id','application_year','certificate_year'],bn:'ভৌগোলিক নির্দেশক পণ্য',en:'GI Product',pluralBn:'ভৌগোলিক নির্দেশক পণ্যসমূহ',pluralEn:'GI Products'},
 'export-processing-zones':{file:'export_processing_zones',filters:['union_id','thana_id','upazila_id','district_id','division_id','type','status','established_year','area_acres'],bn:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল',en:'Export Processing Zone',pluralBn:'রপ্তানি প্রক্রিয়াকরণ অঞ্চলসমূহ',pluralEn:'Export Processing Zones'},
 'weather-stations':{file:'weather_stations',filters:['union_id','thana_id','upazila_id','district_id','division_id','established_year','altitude_m'],bn:'আবহাওয়া কেন্দ্র',en:'Weather Station',pluralBn:'আবহাওয়া কেন্দ্রসমূহ',pluralEn:'Weather Stations'},
 universities:{file:'universities',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','type','eiin','established_year'],bn:'বিশ্ববিদ্যালয়',en:'University',pluralBn:'বিশ্ববিদ্যালয়সমূহ',pluralEn:'Universities'},
};
const TABLE_TAB={divisions:'browse',districts:'districts',upazilas:'upazilas',unions:'unions',villages:'villages',
 'city-corporations':'city','city-areas':'city-areas',municipalities:'municipality','municipality-areas':'municipality-areas',
 'special-units':'special','mass-graves':'massgraves',postcodes:'postcodes',thanas:'thanas','post-offices':'postcodes','tourist-places':'tourist',rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',chars:'chars',hills:'hills',waterfalls:'waterfalls',forests:'forests','railway-stations':'railway-stations',airports:'airports',ports:'ports',universities:'universities','health-facilities':'health-facilities','medical-colleges':'medical-colleges','gas-fields':'gas-fields','gi-products':'gi-products','export-processing-zones':'export-processing-zones','weather-stations':'weather-stations','education-institutions':'education-institutions','primary-schools':'primary-schools','bank-branches':'bank-branches',cantonments:'cantonments','power-plants':'power-plants',mouzas:'mouzas',hatbazars:'hatbazars','fire-stations':'fire-stations','bus-terminals':'bus-terminals'};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
 mouzas:['villages','mouza_id'],
};
const dataStore=require('./data-store');
const touristType=require('./tourist-type');
// Lightweight (2026-12-28): detail related lists filter ~38 tables
// (287k rows) per request. Data only changes on redeploy (new
// process), so memoize per detail page, capped; rows are references
// into the already-loaded tables, sort/filter never mutate them.
const relCache=new Map();
const collator=new Intl.Collator('bn',{numeric:true});
const bnFmt=new Intl.NumberFormat('bn-BD');
// Shared with lib/handler.js in one process (shared hosting):
// read-only SQLite via lib/data-store.js (plain256).
function load(name){return dataStore.load(name,hydrate);}
function loadRows(name,ids){return dataStore.loadRows(name,ids,hydrate);}
// Field order (Jumman, 2026-12-27): id first, then parent ids
// smallest-to-largest (village/city-area/municipality-area -> union/
// thana/municipality -> upazila -> city corporation -> district ->
// division), then name_bn/name_en and the rest. Stored JSON/CSV/SQL
// already follow it; derived/enriched fields are placed by this too.
const FIELD_ORDER=['id','village_id','city_area_id','municipality_area_id','mouza_id','union_id','union_bn','union_en','union_ids','thana_id','thana_bn','thana_en','thana_ids','thana_resolved_id','municipality_id','municipality_bn','municipality_en','municipality_ids','special_unit_id','upazila_id','upazila_bn','upazila_en','upazila_ids','city_corporation_id','city_corporation_bn','city_corporation_en','district_id','district_bn','district_en','district_ids','division_id','division_bn','division_en','division_ids','parent_river_id','parent_river_bn','parent_river_en','river_id','river_ids','rivers','postcode_id','postcode','name_bn','name_en','registered_name_bn','registered_name_en','type','type_bn','type_en','tags','tags_bn','tags_en'];
const FIELD_RANK={};FIELD_ORDER.forEach((k,i)=>FIELD_RANK[k]=i);FIELD_RANK.nearest_parent=1000;
function reorderRow(row){
 // Stored rows already follow the order; sorting 90k villages on
 // every cold load was pure waste. Stable sort would keep a
 // rank-sorted row as-is, so skipping is identical.
 const keys=Object.keys(row);
 let prev=-1,ordered=true;
 for(const k of keys){const r=FIELD_RANK[k]??100;if(r<prev){ordered=false;break;}prev=r;}
 if(ordered)return row;
 const entries=keys.map(k=>[FIELD_RANK[k]??100,k,row[k]]).sort((a,b)=>a[0]-b[0]);
 for(const k of keys)delete row[k];
 for(const [,k,v] of entries)row[k]=v;
 return row;
}
// Parent-derivable fields are not stored in the data files (Jumman,
// 2026-12-27): division_id where district_id is stored, district_id
// where upazila/city-corporation determines it, *_ids arrays (the 37
// junction tables are canonical), post_offices.postcode (via
// postcode_id) and ports type_bn/type_en (via type). They are derived
// here at load so API/UI/search/detail keep the same fields; raw
// JSON/CSV/SQL carry only the smallest parent + junction rows.
const JUNCTION_ENTITY={airports:'airport',bils:'bil',chars:'char',forests:'forest',haors:'haor',hills:'hill',islands:'island',ports:'port',railway_stations:'railway_station',rivers:'river',universities:'university',waterfalls:'waterfall'};
const PORT_TYPE_LABEL={sea:['সমুদ্রবন্দর','Sea port'],river:['নদীবন্দর','River port'],land:['স্থলবন্দর','Land port']};
function hydrate(name,data){
 if(!Array.isArray(data))return data;
 const sing=JUNCTION_ENTITY[name];
 if(sing){
  for(const level of ['division','district','upazila']){
   const map=new Map();
   for(const j of load(`${sing}_${level}s`)){
    if(!map.has(j[sing+'_id']))map.set(j[sing+'_id'],[]);
    map.get(j[sing+'_id']).push(j[level+'_id']);}
   for(const r of data)r[level+'_ids']=map.get(r.id)||[];
  }
  if(name==='ports'){
   const map=new Map();
   for(const j of load('port_rivers')){
    if(!map.has(j.port_id))map.set(j.port_id,[]);
    map.get(j.port_id).push(j.river_id);}
   for(const r of data){
    r.river_ids=map.get(r.id)||[];
    r.municipality_ids=r.municipality_id?[r.municipality_id]:[];
    const lab=PORT_TYPE_LABEL[r.type];r.type_bn=lab?lab[0]:null;r.type_en=lab?lab[1]:null;}
  }
 }
 if(['city_corporations','municipalities','thanas','post_offices','postcodes','mass_graves','tourist_places'].includes(name)){
  if(name==='municipalities'||name==='thanas'){
   const up=new Map(load('upazilas').map(r=>[r.id,r]));
   const cc=name==='thanas'?new Map(load('city_corporations').map(r=>[r.id,r])):null;
   for(const r of data)r.district_id=(r.upazila_id&&up.get(r.upazila_id)?.district_id)
    ||(cc&&r.city_corporation_id&&cc.get(r.city_corporation_id)?.district_id)||null;
  }
  const dist=new Map(load('districts').map(r=>[r.id,r]));
  for(const r of data)r.division_id=r.district_id?dist.get(r.district_id)?.division_id??null:null;
 }
 if(name==='post_offices'){
  const pc=new Map(load('postcodes').map(r=>[r.id,r]));
  for(const r of data)r.postcode=pc.get(r.postcode_id)?.postcode??null;
 }
 if(name==='tourist_places'){
  // Type from the name keyword only (lib/tourist-type.js); stored in
  // JSON/CSV too, re-derived here so an older bundle still filters.
  for(const r of data){r.type=touristType.classify(r.name_bn);
   const lab=touristType.LABELS[r.type];
   r.type_bn=lab?lab[0]:null;r.type_en=lab?lab[1]:null;
   // Special tags (plain206): six overlapping categories, derived
   // from name/type/description evidence in lib/tourist-type.js.
   r.tags=touristType.classifyTags(r,r.type);
   r.tags_bn=r.tags.map(t=>touristType.TAG_LABELS[t][0]);
   r.tags_en=r.tags.map(t=>touristType.TAG_LABELS[t][1]);}
 }
 // No reorder pass here (plain250): derived fields append at the
 // end, but every consumer reads fields by name and API enrich()
 // reorders its output copy — re-sorting every row of post_offices/
 // tourist/mass-graves/junction tables on cold load cost ~330ms
 // of a district detail for no visible difference (verified
 // byte-identical page/API output).
 return data;
}

let template=null;
function getTemplate(){
 if(!template)template=fs.readFileSync(path.join(__dirname,'..','public','shell.html'),'utf8');
 return template;
}
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Bounded LRU caches (plain250): singleCache/idCache grew forever —
// a crawler walking village/mouza detail pages pinned every row it
// touched, outside the data-store cache and its stats.
const singleCache=new Map();
const lruSet=(map,key,value,cap)=>{if(map.has(key))map.delete(key);
 map.set(key,value);while(map.size>cap)map.delete(map.keys().next().value);return value;};
// SQLite by-id for every table (plain256): one indexed row, never a
// whole-table id map. LRU keeps repeat parent lookups off disk.
const byId=(table,id)=>{if(id==null||!TABLES[table])return null;id=Number(id);
 const key=table+':'+id;
 if(singleCache.has(key)){const v=singleCache.get(key);
   singleCache.delete(key);singleCache.set(key,v);return v;}
 return lruSet(singleCache,key,dataStore.rowById(TABLES[table].file,id,hydrate),1024);};
// Detail URL slug (Jumman, 2026-12-28; everywhere 2026-12-29
// plain222): /<table>/<id>/<slug> on EVERY detail page. The id
// stays the identity (same-name places never collide). Slug source,
// in order: stored name_en (lowercased, hyphenated); else the
// stored Bengali name itself as a Bengali slug (পদ্মা, বর্ডার-হাট-কসবা)
// — never a guessed transliteration; else local_name; else the
// table's own name (23 rows carry no name at all). Bengali slugs
// are percent-encoded in the path so canonical comparison and the
// 301 Location header stay ASCII. Any wrong/missing/extra slug
// 301s to the one canonical form; the JSON API URL is unchanged.
const slugifyEn=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .toLowerCase().replace(/&/g,' and ').replace(/['\u2019]/g,'')
 .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const slugifyBn=v=>String(v).normalize('NFC').toLowerCase()
 .replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'');
const slugOf=(row,table)=>{
 if(!row)return null;
 return (row.name_en&&slugifyEn(row.name_en))
  ||(row.name_bn&&slugifyBn(row.name_bn))
  ||(row.local_name&&slugifyBn(row.local_name))
  ||(table&&TABLES[table]&&slugifyEn(TABLES[table].en))
  ||'record';};
const detailPath=(table,row)=>row?'/'+table+'/'+row.id+'/'+encodeURIComponent(slugOf(row,table)):null;
const detailPathById=(table,id)=>{const r=byId(table,id);
 return r?detailPath(table,r):'/'+table+'/'+id;};
// Copy-link button for every table section (Jumman, 2026-12-28): a plain
// anchor link to this section's URL (current path+query, fragment-fetch
// params stripped) — JS-off it jumps to the section with the URL in the
// address bar; JS-on app.js intercepts and copies it to the clipboard.
const copyLinkHtml=anchor=>{
 const p=new URLSearchParams(currentQuery);
 p.delete('fragment');p.delete('region');
 const url=currentPath+(p.toString()?'?'+p.toString():'')+'#'+anchor;
 return `<a class="copy-link" href="${esc(url)}" data-copy-link>${L('লিংক কপি করুন','Copy link')}</a>`;};
// Small copy button on the section heading's own row, right-aligned,
// heading left (Jumman, 2026-12-28) — never its own full-width row.
// kind 'sentence' pairs it with the list/detail sentence where the
// section has no h3 of its own (main list, home, detail facts).
const sectionHead=(headingHtml,anchor,kind)=>
 `<div class="section-head${kind?' section-head-'+kind:''}">${headingHtml}${copyLinkHtml(anchor)}</div>`;

// Derived parent filters (round 23, mirrors handler.js): UI URL mirrors
// API, so /villages?upazila_id= must resolve village -> union/special
// unit -> upazila -> district -> division instead of matching a stored
// field villages do not carry (it silently showed 0). Singular
// district_id also matches district_ids arrays. Only geographic parent
// links are followed, never river/entity links.
const CHAIN_LINKS={village_id:'villages',city_area_id:'city-areas',
 municipality_area_id:'municipality-areas',mouza_id:'mouzas',union_id:'unions',
 special_unit_id:'special-units',municipality_id:'municipalities',
 city_corporation_id:'city-corporations',thana_id:'thanas',
 upazila_id:'upazilas',district_id:'districts',postcode_id:'postcodes',
 union_ids:'unions',thana_ids:'thanas',municipality_ids:'municipalities'};
const CHAIN_ENTRIES=Object.entries(CHAIN_LINKS); // hoisted: villages filter scans 90,049 rows
const PLURAL_FIELD={division_id:'division_ids',district_id:'district_ids',
 upazila_id:'upazila_ids',union_id:'union_ids',thana_id:'thana_ids',
 municipality_id:'municipality_ids'};
// Ancestor sets (plain250, root fix for the mouza_id regression):
// the old matchesParent walked row -> mouza -> union -> ... per row,
// and each distinct mouza/village lookup was a loadRows scan over
// the 17MB/44MB raw text — union/upazila/district/division detail
// and /villages?district_id=29 ran >15s to >180s cold. Now one
// context per field=value precomputes, lazily per table, the set of
// ids that match (small tables from parsed rows; big tables from a
// raw parent-field header scan, no full parse), and each row test
// is a few Set lookups. Semantics are the old chain exactly,
// including the mouza_id link handler.js lacks and the
// smallest-parent restrictions below; verified counts identical.
const CHAIN_ONLY={mouza_id:1,village_id:1,city_area_id:1,municipality_area_id:1,special_unit_id:1};
const SMALL_LINKS=new Set(['village_id','city_area_id','municipality_area_id','mouza_id']);
// Cheap/small links first so a union match never builds the mouza set.
const CHAIN_TEST_ORDER=[...CHAIN_ENTRIES].sort((a,b)=>
  (SMALL_LINKS.has(a[0])?1:0)-(SMALL_LINKS.has(b[0])?1:0));
const SCAN_TABLES=new Set(['villages','mouzas','city-areas','municipality-areas',
 'primary-schools','health-facilities','education-institutions']);
const ancestorCache=new Map();
function ancestorCtx(field,value){
 const key=field+'='+value;
 const hit=ancestorCache.get(key);
 if(hit){ancestorCache.delete(key);ancestorCache.set(key,hit);return hit;}
 const sets=new Map(),building=new Set();
 const ctx={field,value:String(value),num:Number(value),
  test(fields){
   const direct=fields[field];
   if(direct!=null&&(direct===ctx.num||String(direct)===ctx.value))return true;
   const plural=PLURAL_FIELD[field]&&fields[PLURAL_FIELD[field]];
   if(Array.isArray(plural)&&(plural.includes(ctx.num)||plural.map(String).includes(ctx.value)))return true;
   for(const [link,table] of CHAIN_TEST_ORDER){
     const v=fields[link];
     if(link===field||v==null)continue;
     if(CHAIN_ONLY[field]&&!SMALL_LINKS.has(link))continue;
     if(field==='union_id'&&link!=='village_id'&&link!=='mouza_id')continue;
     const set=sets.get(table)||ctx.setFor(table);
     if(Array.isArray(v)){for(const id of v)if(set.has(Number(id)))return true;}
     else if(set.has(Number(v)))return true;
   }
   return false;
  },
  setFor(table){
   if(sets.has(table))return sets.get(table);
   if(building.has(table))return new Set();
   building.add(table);
   const file=TABLES[table].file;
   // SQLite ancestor query (plain256): direct/plural/junction/chain
   // links as indexed SQL instead of scanning 90k headers in JS.
   const chain=[];
   for(const [link,linkTable] of CHAIN_TEST_ORDER){
     if(link===field)continue;
     // Only links this table actually carries (plain258): building
     // every link set for every table created cycles (health ->
     // unions -> upazilas -> thanas, with upazilas still building),
     // and the partial thana set was cached, silently dropping
     // thana-only rows from division filters/search prefilter.
     if(!dataStore.hasColumn(file,link))continue;
     if(CHAIN_ONLY[field]&&!SMALL_LINKS.has(link))continue;
     if(field==='union_id'&&link!=='village_id'&&link!=='mouza_id')continue;
     chain.push({link,ids:sets.get(linkTable)||ctx.setFor(linkTable)});
   }
   let set=dataStore.idsMatching(file,field,PLURAL_FIELD[field],ctx.num,chain);
   if(!set){
     if(SCAN_TABLES.has(table)&&!dataStore.peek(file)){
       const needed=[field,PLURAL_FIELD[field],...CHAIN_ENTRIES.map(([l])=>l)].filter(Boolean);
       set=dataStore.scanHeaders(file,f=>ctx.test(f),needed);
     }else{
       set=new Set();
       for(const r of load(file))if(ctx.test(r))set.add(r.id);
     }
   }
   building.delete(table);
   sets.set(table,set);
   return set;
  }};
 return lruSet(ancestorCache,key,ctx,16);
}
function matchesParent(row,field,value){
 return ancestorCtx(field,value).test(row);
}

// UI filter validation (round 24, mirrors handler.js round 22/23): the
// list branch used to apply a hardcoded 9 fields to every table and
// ignore the rest, so /postcodes?city_corporation_id=1 silently showed
// 0 and /ports?type=sea silently showed all 84. Filters now mirror the
// API per table; a known filter this table does not support, an empty
// filter value, an unknown sort/order or an over-long q is a 400 error
// page instead of a misleading list. Unknown non-filter params (utm_*
// from shared links) stay ignored, unlike the strict API.
const ALL_FILTERS=new Set(Object.values(TABLES).flatMap(c=>c.filters));
const PARENT_FILTERS=new Set(['division_id','district_id','upazila_id',
 'union_id','thana_id','city_corporation_id','municipality_id',
 'village_id','city_area_id','municipality_area_id','mouza_id','special_unit_id']);
// Round 61 (mirrors handler.js): type/status filters exist on every
// table carrying the field and match exact category labels/aliases
// (round 60 search semantics), not raw-string equality -- ?type=
// সরকারি/public/Public all mean the same 61 universities, and a
// known-but-unsupported category param is now a 400 instead of the
// silent unfiltered list (?status= on islands showed all 108).
// Tourist ধরন filter groups (plain226, mirrors handler.js): the
// select dropdown filters merged groups (?type=zamindar_rajbari,
// ?type=other, ?type=none for the 561 untyped rows); a group key or
// its BN/EN label matches every fine type in it. A single fine type
// (?type=memorial, old links and ধরন column cells) still matches
// only itself through the category path below.
const touristGroupKey=value=>{
 const term=String(value).normalize('NFC').trim().toLowerCase(),ft=foldTerm(term);
 const g=touristType.GROUPS.find(([key,bn,en])=>[key,key.replace(/_/g,' '),bn,en]
  .some(v=>{const n=v.normalize('NFC').trim().toLowerCase();
   return n===term||(ft&&foldBn(n)===ft);}));
 return g?g[0]:null;};
const applyFilter=(rows,f,value,table)=>{
 if(table==='tourist-places'&&f==='type'){
   const g=touristGroupKey(value);
   if(g)return rows.filter(r=>touristType.groupOf(r.type)===g);
 }
 if(CATEGORY_FIELDS.has(f)||f==='tag'){
   const term=String(value).normalize('NFC').trim().toLowerCase(),ft=foldTerm(term);
   return rows.filter(r=>{const v=categoryVals(r,f==='tag'?'tags':f);
     return v.split('\n').includes(term)
       ||(ft&&v.split('\n').map(foldBn).includes(ft));});
 }
 return rows.filter(r=>PARENT_FILTERS.has(f)
  ?matchesParent(r,f,value)
  :Array.isArray(r[f])?r[f].map(String).includes(String(value))
  :String(r[f])===String(value));
};

// Numeric range filters (round 62): ?min_population=&max_population=,
// ?min_formed_year=, ?max_length_km= ... Bounds are inclusive; a row
// whose value is null never matches a range. Population/households use
// the same derived totals the list shows (divisions/districts/... carry
// no stored population). Bengali digits and thousand commas are accepted.
// An inapplicable, non-numeric, empty or inverted (min>max) range is a
// 400, never a silently unfiltered list.
const RANGE_FIELDS={
 divisions:['population','households','formed_year'],
 districts:['population','households','formed_year'],
 upazilas:['population','households','formed_year'],
 unions:['population','households'],
 villages:['population','households'],
 'city-corporations':['population','households','formed_year'],
 'city-areas':['population','households'],
 municipalities:['population','households','formed_year'],
 'municipality-areas':['population','households'],
 'special-units':['population','households'],
 mouzas:['population','households'],
 rivers:['length_km'],haors:['area_ha'],bils:['area_ha'],
 islands:['area_ha'],chars:['area_ha'],hills:['height_m'],
 waterfalls:['height_m'],forests:['area_ha','established_year'],
 'railway-stations':['opened_year','closed_year','train_count'],
 airports:['opened_year','elevation_m'],ports:['opened_year'],
 universities:['established_year'],'primary-schools':['teachers','students']};
const rangeParams=table=>(RANGE_FIELDS[table]||[]).flatMap(f=>['min_'+f,'max_'+f]);
const parseRangeValue=raw=>{
 const s=String(raw).replace(/[০-৯]/g,d=>'0123456789'['০১২৩৪৫৬৭৮৯'.indexOf(d)]).replace(/[,\s]/g,'');
 return /^-?\d+(\.\d+)?$/.test(s)?Number(s):null;};
function rangeValue(table,row,f){
 if(f==='population'||f==='households'){
   if(row[f]!=null)return Number(row[f]);
   const t=rowTotals(table,row);return t?t[f]:null;}
 return row[f]!=null?Number(row[f]):null;}
function validateRanges(table,q){
 for(const f of RANGE_FIELDS[table]||[]){
   const lo=q['min_'+f],hi=q['max_'+f];
   for(const [k,v] of [['min_'+f,lo],['max_'+f,hi]])
     if(v!==undefined&&parseRangeValue(v)===null)
       return {error:'invalid range value',parameter:k,value:v};
   if(lo!==undefined&&hi!==undefined&&parseRangeValue(lo)>parseRangeValue(hi))
     return {error:'min greater than max',parameters:['min_'+f,'max_'+f]};}
 return null;}
function applyRanges(table,rows,q){
 for(const f of RANGE_FIELDS[table]||[]){
   const lo=q['min_'+f]!==undefined?parseRangeValue(q['min_'+f]):null;
   const hi=q['max_'+f]!==undefined?parseRangeValue(q['max_'+f]):null;
   if(lo===null&&hi===null)continue;
   rows=rows.filter(r=>{const v=rangeValue(table,r,f);
     return v!==null&&(lo===null||v>=lo)&&(hi===null||v<=hi);});}
 return rows;}
const ALL_RANGE_PARAMS=new Set(Object.keys(RANGE_FIELDS).flatMap(rangeParams));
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
 // Many-to-many rows (rivers, haors, bils, islands, chars, hills,
 // waterfalls): parent chain from first upazila/district/division.
 if(!row.upazila_id&&!row.district_id&&(row.upazila_ids||row.district_ids)){
   // Smallest parent first (Jumman, 2026-12-26): village/city area ->
   // union/thana -> upazila -> district -> division.
   if(row.village_id)add('villages',byId('villages',row.village_id));
   if(row.municipality_area_id)add('municipality-areas',byId('municipality-areas',row.municipality_area_id));
   if(row.city_area_id)add('city-areas',byId('city-areas',row.city_area_id));
   if(row.mouza_id)add('mouzas',byId('mouzas',row.mouza_id));
   if(row.union_id)add('unions',byId('unions',row.union_id));
   if(row.municipality_id)add('municipalities',byId('municipalities',row.municipality_id));
   if(row.thana_id)add('thanas',byId('thanas',row.thana_id));
   if(row.city_corporation_id)add('city-corporations',byId('city-corporations',row.city_corporation_id));
   const uid=(row.upazila_ids||[])[0];
   if(uid)add('upazilas',byId('upazilas',uid));
   // Sentence district must be the first upazila's own district, not
   // district_ids[0] (58 rivers differed, e.g. sentence said one
   // district while its upazila sits in another). Division likewise.
   const u0=uid?byId('upazilas',uid):null;
   const did=(u0&&u0.district_id)||(row.district_ids||[])[0];
   if(did)add('districts',byId('districts',did));
   const d0=did?byId('districts',did):null;
   const vid=(d0&&d0.division_id)||(row.division_ids||[])[0];
   if(vid)add('divisions',byId('divisions',vid));
   return out;
 }
 for(let i=0;i<8;i++){
   const r=cur.row;let next=null;
   if(r.village_id&&cur.table!=='villages')next=['villages',byId('villages',r.village_id)];
   else if(r.municipality_area_id&&cur.table!=='municipality-areas'&&!seen.has('municipality-areas:'+r.municipality_area_id))next=['municipality-areas',byId('municipality-areas',r.municipality_area_id)];
   else if(r.city_area_id&&cur.table!=='city-areas')next=['city-areas',byId('city-areas',r.city_area_id)];
   else if(r.mouza_id&&cur.table!=='mouzas'&&!seen.has('mouzas:'+r.mouza_id))next=['mouzas',byId('mouzas',r.mouza_id)];
   else if(r.union_id&&cur.table!=='unions'&&!seen.has('unions:'+r.union_id))next=['unions',byId('unions',r.union_id)];
   else if(r.special_unit_id&&cur.table!=='special-units'&&!seen.has('special-units:'+r.special_unit_id))next=['special-units',byId('special-units',r.special_unit_id)];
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
// Fixed decimals in both languages: bnNum(2.0) drops the trailing zero
// (BN analysis showed ২% where EN showed 2.0%).
const _fmtDecCache=new Map();
const fmtDec=(v,d)=>{const k=(isEn()?'en':'bn')+d;let f=_fmtDecCache.get(k);
 if(!f){f=new Intl.NumberFormat(isEn()?'en-US':'bn-BD',{minimumFractionDigits:d,maximumFractionDigits:d});_fmtDecCache.set(k,f);}
 return f.format(Number(v));};
// Nonzero share never rounds to 0%: below 0.01% it reads <0.01%
// (89,051 of 90,049 villages showed দেশের ০% / 0.00% before).
const sharePct=v=>v>0&&v<0.01?'<'+fmtDec(0.01,2):fmtDec(v,2);
const SOURCES={
 postcodes:'তথ্যসূত্র: বাংলাদেশ ডাক বিভাগ (bdpost.gov.bd) ও ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম একডাক (ekdak.com) তালিকার সঙ্গে যাচাই করা পোস্টকোড; আনুমানিক অক্ষাংশ-দ্রাঘিমাংশ GeoNames (CC BY 4.0, geonames.org) থেকে যাচাই করে।',
 thanas:'তথ্যসূত্র: নতুন থানা NICAR অনুমোদন অনুযায়ী (সরকারি); মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া — সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত পাওয়া যায়নি।',
 'post-offices':'তথ্যসূত্র: একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্মের পোস্ট অফিস তালিকা (৯,৭৮৮টি); বাংলা নাম যাচাই করা সূত্র থেকে; যাচাই হয়নি এমন নাম জানা নেই।',
 'mass-graves':'তথ্যসূত্র: মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের বধ্যভূমি ও গণকবরের তালিকা (সরকারি); সহায়ক সংগ্রামের নোটবুক।',
 'tourist-places':'তথ্যসূত্র: বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর ও Beautiful Bangladesh (সরকারি); সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24 ও TravelerBD। ধরন নামের শব্দ থেকে নির্ধারিত (যেমন নামে জাদুঘর থাকলে জাদুঘর); নামে ধরনের শব্দ না থাকলে ধরন ফাঁকা। বিশেষ filter (মুক্তিযুদ্ধের স্মৃতিস্তম্ভ, ঐতিহাসিক দুর্গ, প্রত্নতাত্ত্বিক জাদুঘর, ঐতিহ্যবাহী স্থাপনা, ধর্মীয় তীর্থস্থান, সাংস্কৃতিক কেন্দ্র) নাম, ধরন ও বিবরণের স্পষ্ট উল্লেখ থেকে নির্ধারিত; প্রমাণ না থাকলে কোনো বিশেষ চিহ্ন নয়। জল filter (হ্রদ, দীঘি, পুকুর ও জলাশয়) নামের শব্দ থেকে; জলাধার শুধু যাদের বিবরণে কৃত্রিম হ্রদ/লেক, জলাধার বা সেচ প্রকল্পের স্পষ্ট উল্লেখ আছে।',
 haors:'বিশেষ দ্রষ্টব্য: এই তালিকা মৎস্য অধিদপ্তরের "হাওড় সংক্রান্ত তথ্য" ছক অনুযায়ী (হালনাগাদ ২৩ জুন ২০২৫, fisheries.gov.bd), ৭ জেলার ৩০৯টি হাওর, সঙ্গে হাওর বোর্ডের Master Plan (২০১২, DBHWD Dec 2016) থেকে সাম্প্রতিক অস্তিত্ব যাচাই করা আরও ৫টি — মোট ৩১৩টি। Master Plan অনুযায়ী হাওর ৩৭৩টি; দুই সরকারি তালিকার সংখ্যায় অমিল আছে, বাকিগুলো যাচাইাধীন।',
 bils:'বিশেষ দ্রষ্টব্য: এই তালিকা DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD তথ্য) অনুযায়ী চিহ্নিত ২,৮৪৪টি বিল (Annexure 4-এর ২,৮২৫ + উইকিপিডিয়া ও আদার ব্যাপারী থেকে যাচাই করা ১৯) — দেশের সব বিল নয়; সরকারি হিসাবে বিলের সংখ্যা অনেক বেশি (হাওর অঞ্চলেই প্রায় ৬,৩০০, FAP 6 1994)।',
 islands:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) অনুযায়ী উপকূলীয় দ্বীপ — পুরোনো তথ্য, ভাঙন ও পলিতে দ্বীপ-চর বদলায়; দেশের সব দ্বীপ নয়; একটি বিলীন দ্বীপ (পূর্বাশা) detail-এ চিহ্নিত আছে।',
 chars:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory (Mar 2002) অনুযায়ী উপকূলীয় চর (বিচ্ছিন্ন ও সংলগ্ন) — পুরোনো তথ্য, চর ভাঙে ও গড়ে; অভ্যন্তরীণ নদীর চর এতে নেই, দেশের সব চর নয়।',
 hills:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ পাহাড়-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার পর্বতের তালিকা ও বিষয়শ্রেণী অনুযায়ী। উচ্চতা GPS-ভিত্তিক; সরকারিভাবে স্বীকৃত সর্বোচ্চ চূড়া তাজিং ডং (বিজয়), GPS মাপে সাকা হাফং সর্বোচ্চ।',
 waterfalls:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ ঝরনা-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার জলপ্রপাত বিষয়শ্রেণী অনুযায়ী, অবস্থান যাচাই করা।',
 forests:'বিশেষ দ্রষ্টব্য: স্থলভাগের সংরক্ষিত বনাঞ্চল — জাতীয় উদ্যান ১৯, বন্যপ্রাণী অভয়ারণ্য ১৯, ইকোপার্ক ১০, সাফারি পার্ক ২ ও অন্যান্য ৩; বন অধিদপ্তরের ঘোষণা অনুযায়ী (উইকিপিডিয়া তালিকা)। সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য এতে নেই। সাধারণ সংরক্ষিত বনও এতে নেই; সুন্দরবন (রিজার্ভ ফরেস্ট) বিশেষ ইউনিট তালিকায় আছে।',
 'railway-stations':'বিশেষ দ্রষ্টব্য: ট্রেন সংখ্যা বাংলাদেশ রেলওয়ের app.rail.bd (সরকারি) থেকে; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD মিলিয়ে ৫৭১টি — সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা প্রকাশিত নেই; নিষ্ক্রিয়/বন্ধ স্টেশনও তালিকায় আছে, অবস্থা detail-এ চিহ্নিত।',
 airports:'বিশেষ দ্রষ্টব্য: বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) অনুযায়ী; আন্তর্জাতিক ৩, অভ্যন্তরীণ চালু ৫, পূর্বানুমতি ৩, সেবা নেই ৩, প্রস্তাবিত ১।',
 ports:'বিশেষ দ্রষ্টব্য: সমুদ্রবন্দর ৪, স্থলবন্দর ২৪ (ঘোষিত; চিলাহাটি, দৌলতগঞ্জ ও তেগামুখ বন্ধ, বাল্লা স্থগিত — অবস্থা কলামে চিহ্নিত), নদীবন্দর ৫৬ — সংশ্লিষ্ট কর্তৃপক্ষের তালিকা অনুযায়ী।',
 'education-institutions':'তথ্যসূত্র: বাংলাদেশ শিক্ষাতথ্য ও পরিসংখ্যান ব্যুরো (BANBEIS) শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ (banbeis.gov.bd) — স্কুল ১৯,৭১৮, মাদ্রাসা ৯,২৫৯, কলেজ ৩,৩৬২, স্কুল ও কলেজ ১,৫১৪, কারিগরি ২,৩৫৩, প্রফেশনাল ১৭৩, সরকারি বিশ্ববিদ্যালয় ৪৭, বেসরকারি বিশ্ববিদ্যালয় ১০৮; EIIN duplicate ৩২৮ বাদে মোট ৩৬,৫৩৪টি। নাম শুধু ইংরেজিতে (BANBEIS-এ বাংলা নাম নেই), email প্রকাশ করা হয়নি; parent থানা/উপজেলা নাম মিলিয়ে (থানা ৩৩,৬২১, উপজেলা ২,৭৯৫, শুধু জেলা ১১৮)। প্রাথমিক বিদ্যালয়ের আলাদা তালিকা BANBEIS Excel-এ নেই। বিশ্ববিদ্যালয়ের হালনাগাদ তালিকা UGC অনুযায়ী বিশ্ববিদ্যালয়সমূহে (১৮১টি)। সরকারি প্রাথমিক বিদ্যালয়ের তালিকা সরকারি প্রাথমিক বিদ্যালয়সমূহে (৬৫,৫৬৯টি, IPEMIS)।',
 'primary-schools':'তথ্যসূত্র: প্রাথমিক শিক্ষা অধিদপ্তরের IPEMIS বিদ্যালয় তালিকা (ipemis.dpe.gov.bd/search-school), ২৮ ডিসেম্বর ২০২৬ সংগৃহীত — সরকারি প্রাথমিক বিদ্যালয় ৩৯,১৬০, সদ্য জাতীয়করণকৃত বিদ্যালয় ২৬,৩৪৪, পরীক্ষণ বিদ্যালয় ৬৫; মোট ৬৫,৫৬৯টি। শিক্ষক ৩,৭২,৯৮০ জন, শিক্ষার্থী ১,০০,০২,২০৪ জন (১০টি বিদ্যালয়ে শিক্ষার্থী সংখ্যা নেই) — IPEMIS-এর সরকারি মোটের সঙ্গে মিলেছে। বেসরকারি ও কিন্ডারগার্টেন বিদ্যালয় এই তালিকায় নেই। parent সবচেয়ে ছোট মিলানো স্তর (ইউনিয়ন ৫৫,১২৫, পৌরসভা ৩,৫২১, থানা ৬১৯, সিটি কর্পোরেশন ৮৩৬, উপজেলা ৫,২৭৪, শুধু জেলা ১৯৪)।',
 'power-plants':'তথ্যসূত্র: বাংলাদেশ বিদ্যুৎ উন্নয়ন বোর্ডের (BPDB) দৈনিক বিদ্যুৎ উৎপাদন প্রতিবেদন, ২১ নভেম্বর ২০২৬ — “Plants in operation” তালিকা মূল সূত্র। আমাদের কাছে তালিকাভুক্ত ১৩৬টি বিদ্যুৎকেন্দ্র/ব্লক (চালু ১৩৫টি, রূপপুর পারমাণবিক বিদ্যুৎ কেন্দ্রের প্রথম ইউনিট পরীক্ষামূলক চালু), মোট স্থাপিত ক্ষমতা ২৭,৬৪৫ মেগাওয়াট। এক সারি = BPDB রেজিস্টারের একটি এন্ট্রি/ব্লক; একই ক্রমিকের a/b উপ-ইউনিট একত্র করা হয়েছে। আমদানি করা বিদ্যুৎ (আদানি গোড্ডা, ভারত; ভেড়ামারা HVDC; ত্রিপুরা; নেপাল), ক্যাপটিভ কেন্দ্র (মালঞ্চ), কমিশনিং পর্যায়ের রূপসা ৮০০ মেগাওয়াট এবং চুক্তি-মেয়াদোত্তীর্ণ কেন্দ্র (মেঘনাঘাট MPL ৪৫০, সিরাজগঞ্জ ২ মেগাওয়াট বায়ু) ধরা হয়নি। বাংলা নাম শুধু যাচাই করা ক্ষেত্রে দেওয়া, বাকিগুলোতে নেই। অবস্থান (সবচেয়ে ছোট parent) সহায়ক সূত্রে যাচাই করা; যেখানে উপজেলার নিচে যাচাই হয়নি সেখানে জেলাই parent।',
 cantonments:'তথ্যসূত্র: বাংলাদেশ সেনাবাহিনীর অফিসিয়াল Cantonment Locations তালিকা (join.army.mil.bd) মূল সূত্র — ২৭টি; সেখানে না থাকা যমুনা, মিঠামইন, বরিশাল ও পদ্মা সেনানিবাস প্রতিরক্ষা মন্ত্রণালয়ের ১২ মার্চ ২০২৫ নাম-পরিবর্তন প্রজ্ঞাপন অনুযায়ী (পূর্বনামসহ), লালমনিরহাট ও সিলেট সেনানিবাস ISPR-এর সরকারি প্রকাশনা অনুযায়ী এবং গুইমারা সেনানিবাস সহায়ক সূত্রে যাচাই করে যোগ করা — আমাদের কাছে তালিকাভুক্ত মোট ৩৪টি। সেনাবাহিনীর তালিকাটি পুরনো (নতুন সেনানিবাসগুলো নেই), তাই তালিকা সম্পূর্ণ বলে দাবি করা হচ্ছে না; বাংলাদেশ সামরিক একাডেমি (ভাটিয়ারী) শিক্ষাপ্রতিষ্ঠান বলে সেনানিবাস হিসেবে ধরা হয়নি। বরিশাল সেনানিবাস মূলত বাকেরগঞ্জ উপজেলার লেবুখালীতে, অংশ দুমকি-মির্জাগঞ্জ দিকেও বিস্তৃত।',
 mouzas:'তথ্যসূত্র: BBS GIS/ArcGIS মৌজা সীমানা তালিকা — আমাদের কাছে তালিকাভুক্ত ৬৩,২৩৮টি মৌজা (একই মৌজা একাধিক ইউনিয়ন/ওয়ার্ডে বিস্তৃত হলে (Part) আলাদা সারি); parent ইউনিয়ন ৫৫,৫৮৬, পৌরসভা ৫,৫৯০, সিটি কর্পোরেশন ১,২৮০, উপজেলা ৭৮২। সোর্সে বাংলা নাম নেই — ৫৪,১৭৮টির বাংলা নাম একই নামের গ্রাম/সিটি এলাকা/পৌর এলাকা বা parent এলাকার বাংলা নাম থেকে মিলিয়ে বসানো, বাকি ৯,০৬০টি dash (অনুমান করা হয়নি)। গ্রাম/সিটি এলাকা/পৌর এলাকা BBS কোড দিয়ে মৌজার সঙ্গে যুক্ত (গ্রাম ৮৯,৮৪৮, সিটি এলাকা ৪,৫১৪, পৌর এলাকা ১০,৬২০; বাকিগুলোতে মিল অনিশ্চিত বলে সংযোগ নেই) — মৌজার জনসংখ্যা/খানা তার অধীন এলাকাগুলোর যোগফল (মোট ১৬,৪৭,৭৬,৫১৩ জন; ২,৮৯৫টি মৌজায় যুক্ত এলাকা নেই)।',
 'bank-branches':'তথ্যসূত্র: বাংলাদেশ ব্যাংক, Banking Statistics Division — List of Reporting Branches and their Code Numbers of All Scheduled Banks in Bangladesh as on 31 August 2026 (bb.org.bd/econdata/bs/geo_bank.pdf) — ৬১টি তফসিলি ব্যাংকের ১১,৫৩৩টি reporting branch, প্রধান কার্যালয় ৬০টি এর অন্তর্ভুক্ত। নাম শুধু ইংরেজিতে (সোর্সে বাংলা নাম নেই); sub-branch ও agent outlet এই তালিকায় নেই। parent থানা/উপজেলা নাম মিলিয়ে (থানা ১১,২২৭, উপজেলা ৩০৪, শুধু জেলা ২)।',
 'medical-colleges':'তথ্যসূত্র: স্বাস্থ্য শিক্ষা অধিদপ্তর (DGME) পোর্টালের সরকারি ও বেসরকারি মেডিকেল কলেজ তালিকা — সরকারি ৪০, বেসরকারি ৬৮, সশস্ত্র বাহিনী ৭, মোট ১১৫টি; আসন DGME তালিকা অনুযায়ী (৮টি সরকারি কলেজে ডেন্টাল ইউনিটের আসনসহ); বাংলা নাম সহায়ক বাংলা উইকিপিডিয়া থেকে; সর্বনিম্ন প্যারেন্ট যাচাই করা ঠিকানা থেকে (ইউনিয়ন ৮, থানা ৫০, পৌরসভা ১৫, উপজেলা ৩০, সিটি কর্পোরেশন ১১, শুধু জেলা ১)।',
 'gas-fields':'তথ্যসূত্র: বাংলাদেশ অর্থনৈতিক সমীক্ষা ২০২৪-ভিত্তিক NCTB পাঠ্যবইয়ের ২৯টি গ্যাসক্ষেত্রের তালিকা (উৎপাদন চলছে ২০, শুরু হয়নি ৪, স্থগিত ৫); আবিষ্কারের বছর ও সর্বনিম্ন অবস্থান সহায়ক সূত্র থেকে যাচাই করা; ছাতকের মূল অবস্থান দোয়ারাবাজার উপজেলার টেংরাটিলা; কুতুবদিয়া ও সাঙ্গু বঙ্গোপসাগরে সমুদ্রভিত্তিক ক্ষেত্র বলে নিকটবর্তী জেলাই parent, বিবরণে offshore অবস্থান দেওয়া।',
 'gi-products':'তথ্যসূত্র: পেটেন্ট, ডিজাইন ও ট্রেডমার্ক অধিদপ্তর (DPDT)-এর মঞ্জুরকৃত ভৌগোলিক নির্দেশক (GI) পণ্যের তালিকা — নিবন্ধন নং ১–৬৭; আবেদনের বছর DPDT অনুযায়ী, সনদের বছর সহায়ক বাংলা উইকিপিডিয়া থেকে; সবচেয়ে ছোট যাচাই করা parent: ইউনিয়ন ২, থানা ১, উপজেলা ১৩, জেলা ৪২, বিভাগ ৪; দেশব্যাপী ৫টি পণ্যের parent নেই; নামে শুধু পণ্য, জায়গা এলাকা/জেলা কলামে — পূর্ণ নিবন্ধিত নাম detail-এ।',
 'export-processing-zones':'তথ্যসূত্র: বাংলাদেশ রপ্তানি প্রক্রিয়াকরণ অঞ্চল কর্তৃপক্ষ (BEPZA) — চালু ৮টি EPZ ও ২টি BEPZA অর্থনৈতিক অঞ্চল; নির্মাণাধীন ও প্রস্তাবিত অঞ্চল এই তালিকায় নেই।',
 'weather-stations':'তথ্যসূত্র: বাংলাদেশ আবহাওয়া অধিদপ্তর (BMD), Changing Climate of Bangladesh (২০২৪) সারণি ১.১ (৩৫টি) ও BMD দৈনিক পূর্বাভাসের আরও ১৬টি — মোট ৫১টি পর্যবেক্ষণ কেন্দ্র, অক্ষাংশ-দ্রাঘিমাংশ ও প্রতিষ্ঠার বছরসহ।',
 'health-facilities':'তথ্যসূত্র: স্বাস্থ্য অধিদপ্তর (DGHS) Facility Registry — ৩৯,৪৫৮টি স্বাস্থ্য প্রতিষ্ঠান; parent সবচেয়ে ছোট মিলানো স্তর (ইউনিয়ন/থানা/পৌরসভা/উপজেলা/জেলা); ৩৪টি বড় প্রতিষ্ঠানের parent সহায়ক উইকিপিডিয়া/medic.bd ঠিকানা দিয়ে যাচাই করা, email/mobile প্রকাশ করা হয়নি।',
 universities:'বিশেষ দ্রষ্টব্য: UGC-র তালিকা অনুযায়ী সরকারি ৬১, বেসরকারি ১১৬, আন্তর্জাতিক ৩, সিবিএইচই ১ — মোট ১৮১টি; EIIN BANBEIS শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ থেকে (১৫৫টির, বাকি ২৬টি ওই তালিকায় নেই)।',
 hatbazars:'তথ্যসূত্র: উপজেলা gov.bd পোর্টালের হাটবাজার তালিকা (/pages/hatbazar) থেকে স্ক্রিপ্ট দিয়ে সংগ্রহ করা ৪,২৩০টি, OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) থেকে মিলিয়ে পাওয়া আরও ১,৬১৯টি হাটবাজার ও মোট ১,৮৬২টির অক্ষাংশ-দ্রাঘিমাংশ (এর মধ্যে সরকারি তালিকার ৩২৬টির coordinate OSM-এর সঙ্গে নাম ও এলাকা মিলিয়ে নেওয়া), আর SocialBangla-র হাট-বাজার তালিকা (socialbangla.com/hat-bazar; মূল তথ্য উপজেলা তথ্য বাতায়ন ও সদস্যদের দেওয়া) থেকে বানান-variant মিলিয়ে পাওয়া আরও ২,৭৮৮টি (সম্ভাব্য duplicate ১২০টি যোগ না করে মিলিয়ে নেওয়া, যার ৯৫টির বাংলা নাম বসানো হয়েছে)। পরে duplicate যাচাইয়ে ১৪৮টি বাদ দিয়ে আমাদের কাছে তালিকাভুক্ত মোট ৮,৫০০টি হাটবাজার (সরকারি ৪,১৯২ + OpenStreetMap ১,৫২৬ + SocialBangla ২,৭৭১ + ভ্রমণের জায়গা তালিকা থেকে ১১) — সরকারি হিসাব অনুযায়ী সারাদেশে প্রায় ১০,২৬৫টি (২০২২–২৩), তাই এই তালিকা সম্পূর্ণ নয়। OSM-এর shopping mall/plaza/complex ও নামহীন marketplace নেওয়া হয়নি; যেগুলো সরকারি তালিকার কোনোটির সঙ্গে মিলতে পারে সেগুলোও আলাদা করে যোগ করা হয়নি। ইজারা মূল্যের সাল পোর্টালে উল্লেখ নেই; কর্তৃপক্ষ/তথ্য কর্মকর্তার ব্যক্তিগত তথ্য প্রকাশ করা হয়নি।',
 'fire-stations':'তথ্যসূত্র: ফায়ার সার্ভিস ও সিভিল ডিফেন্স অধিদপ্তরের অফিসিয়াল ওয়েবসাইটে (fireservice.gov.bd) প্রকাশিত ‘বাংলাদেশের সকল ফায়ার স্টেশন/অফিসের যোগাযোগ নম্বর’ তালিকা — ৮ বিভাগের PDF (সর্বশেষ হালনাগাদ ৭ অক্টোবর ২০২৬)। পরিচালক/উপপরিচালকসহ অফিসের row বাদ দিয়ে শুধু ফায়ার স্টেশন নেওয়া হয়েছে — আমাদের কাছে তালিকাভুক্ত মোট ৫৪৩টি। ঢাকার কল্যাণপুর স্টেশন মূল তালিকায় দুবার ছিল একবার রাখা হয়েছে; চট্টগ্রাম জোন-৩-এর কাপ্তাই row-টি রাঙ্গামাটির কাপ্তাই স্টেশনেরই পুনরাবৃত্তি বাদ দেওয়া হয়েছে। বরিশাল বিভাগের PDF-এ পটুয়াখালী জেলার শিরোনাম ভুল করে আবার ‘পিরোজপুর জেলা’ লেখা — স্টেশনগুলো পটুয়াখালী জেলাতেই রাখা হয়েছে। ফোন নম্বর সংরক্ষণ করা হয় না। সবচেয়ে ছোট parent শুধু যেখানে স্টেশনের নামের সঙ্গে এলাকার নাম মিলেছে, নইলে জেলা parent।',
 'bus-terminals':'তথ্যসূত্র: AllOfBD (allofbd.com/bus) বেসরকারি বাস ডিরেক্টরির ‘Bus Terminals’ তালিকা — আমাদের কাছে তালিকাভুক্ত ৮৬টি। এটি সরকারি তালিকা নয়; মূল সাইটের প্রতিটি detail পেজে ‘Unverified’ লেখা আছে, তাই নাম/ঠিকানা/অবস্থান মূল তালিকা থেকে হুবহু নেওয়া হলেও যাচাই সীমিত — কিছু row প্রকৃত টার্মিনাল না হয়ে হাইওয়ে হাব/কাউন্টার এলাকা (যেমন যাত্রাবাড়ী, আব্দুল্লাহপুর, দামপাড়া)। সব জেলার সব বাস টার্মিনাল এতে নেই, সম্পূর্ণ জাতীয় তালিকা দাবি করা হয়নি। অক্ষাংশ-দ্রাঘিমাংশ মূল সাইটের মানচিত্র pin থেকে, আনুমানিক। বাংলা ঠিকানা মূল সাইটে মাত্র ৮টির আছে, বাকিগুলো ফাঁকা। সবচেয়ে ছোট parent শুধু যেখানে টার্মিনালের নাম/ঠিকানার সঙ্গে এলাকার নাম মিলেছে, নইলে জেলা parent। ধরন নামের শব্দ থেকে (কেন্দ্রীয়/আন্তঃজেলা/পর্যটন/আন্তর্জাতিক), শব্দ না থাকলে ফাঁকা।',
 rivers:'বিশেষ দ্রষ্টব্য: এই তালিকা সরকারি "বাংলাদেশের নদ-নদীর তালিকা" (১লা বৈশাখ ১৪৩২) অনুযায়ী — পানি সম্পদ মন্ত্রণালয়, নৌপরিবহন মন্ত্রণালয়, বাংলাদেশ পানি উন্নয়ন বোর্ড ও জাতীয় নদী রক্ষা কমিশনের যৌথ তালিকা, মোট ১,৪১৫টি নদী।',
};
const SOURCES_EN={
 postcodes:'Source: Postcodes cross-checked with Bangladesh Post (bdpost.gov.bd) and ekdak.com, the digital service platform of Bangladesh Post Office (Government of Bangladesh); approximate latitude-longitude from GeoNames (CC BY 4.0, geonames.org), validated.',
 thanas:'Source: new thanas per NICAR approvals (government); base list from supporting Bengali Wikipedia — no published official complete list found.',
 'post-offices':'Source: ekdak.com — digital service platform of Bangladesh Post Office (Government of Bangladesh), post office list (9,788); Bengali names from verified sources; where unverified, name not known.',
 'mass-graves':'Source: Ministry of Liberation War Affairs list of killing fields and mass graves (government); supporting Songramer Notebook.',
 'tourist-places':'Source: Bangladesh Parjatan Corporation (parjatan.gov.bd), Department of Archaeology and Beautiful Bangladesh (government); supporting VromonGuide, Bengali Wikipedia, Wikivoyage, Unseen Bangladesh, Goofly24 and TravelerBD. Type is derived from a keyword in the Bengali name (e.g. জাদুঘর in the name means museum); no keyword, no type. Special filters (Liberation War memorial, historic fort, archaeological museum, heritage structure, religious pilgrimage site, cultural centre) are derived from explicit evidence in the name, type or description; no evidence, no tag. Water filters (lake, dighi, pond & waterbody) come from the name keyword; reservoir only where the description explicitly says artificial lake, reservoir or irrigation project.',
 haors:'Note: this list follows the Department of Fisheries haor table (updated 23 June 2025, fisheries.gov.bd) — 309 haors in 7 districts, plus 5 from the Haor Board Master Plan (2012, DBHWD Dec 2016) whose recent existence was verified — 313 total. The Master Plan counts 373; the two official lists differ and the rest remain under verification.',
 bils:'Note: 2,844 identified bils (2,825 from Annexure 4 + 19 verified from Wikipedia and Adar Bepari) from DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD data) — not all bils of the country; official estimates are far higher (about 6,300 in the haor region alone, FAP 6 1994).',
 islands:'Note: coastal islands from the PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) — old data; islands and chars change with erosion and accretion; not all islands of the country; one vanished island (Purbasha) is marked on its detail page.',
 chars:'Note: coastal chars (detached and attached) from the PDO-ICZM/WARPO Inventory (Mar 2002) — old data; chars erode and form anew; inland river chars are not included; not all chars of the country.',
 hills:'Note: no official complete hill list exists; this follows Bengali Wikipedia peak list and categories. Heights are GPS-based; officially recognised highest is Tazing Dong (Bijoy), by GPS Saka Haphong is highest.',
 waterfalls:'Note: no official complete waterfall list exists; this follows the Bengali Wikipedia waterfall category with verified locations.',
 forests:'Note: terrestrial protected forests — 19 national parks, 19 wildlife sanctuaries, 10 ecoparks, 2 safari parks, 3 others; per Forest Department declarations (Wikipedia list). Marine protected areas and dolphin sanctuaries are not included. Ordinary reserved forests are not included either; Sundarban (Reserve Forest) is in the special units list.',
 'railway-stations':'Note: train counts from Bangladesh Railway app.rail.bd (government); base list of 571 from supporting Bengali Wikipedia and RailTrack BD — no official complete station list is published; inactive/closed stations are included, with status marked on the detail page.',
 airports:'Note: per Civil Aviation Authority of Bangladesh (CAAB); 3 international, 5 domestic operational, 3 prior approval, 3 no service, 1 planned.',
 ports:'Note: 4 sea ports, 24 land ports (declared; Chilahati, Daulatganj and Tegamukh closed, Balla suspended — marked in the status column), 56 river ports — per respective authorities.',
 'education-institutions':'Source: Bangladesh Bureau of Educational Information and Statistics (BANBEIS) list of educational institutions 2024 (banbeis.gov.bd) — schools 19,718, madrasas 9,259, colleges 3,362, schools & colleges 1,514, technical 2,353, professional 173, public universities 47, private universities 108; 36,534 total after removing 328 duplicate EIIN rows. Names are English only (BANBEIS has no Bengali names); email not published; parent matched by thana/upazila name (thana 33,621, upazila 2,795, district-only 118). No separate primary-school list in the BANBEIS Excel files. For the current university list see Universities (181, per UGC). For government primary schools see Govt. Primary Schools (65,569, IPEMIS).',
 'primary-schools':'Source: Directorate of Primary Education IPEMIS school directory (ipemis.dpe.gov.bd/search-school), collected 28 December 2026 — Govt. Primary Schools 39,160, Newly Nationalized Schools 26,344, Experimental Schools 65; 65,569 total. Teachers 372,980, students 10,002,204 (student count missing for 10 schools) — matching the official IPEMIS totals. Private and kindergarten schools are not in this list. Smallest matched parent (union 55,125, municipality 3,521, thana 619, city corporation 836, upazila 5,274, district-only 194).',
 'power-plants':'Source: Bangladesh Power Development Board (BPDB) Daily Electricity Generation Report, 21 November 2026 — the “Plants in operation” register as base. 136 power plants/blocks listed with us (135 operating; Rooppur Nuclear Power Plant Unit 1 on test run), total installed capacity 27,645 MW. One row = one BPDB register entry/block; a/b sub-units under one serial are merged. Imported power (Adani Godda in India, Bheramara HVDC, Tripura, Nepal), the captive Malancha plant, the Rupsha 800 MW plant still commissioning, and contract-expired plants (Meghnaghat MPL 450 MW, Sirajganj 2 MW wind) are excluded. Bengali names are given only where verified. Location (smallest parent) verified from supporting sources; district is the parent where nothing smaller could be verified.',
 cantonments:'Source: Bangladesh Army official Cantonment Locations list (join.army.mil.bd) as base — 27; Jamuna, Mithamoin, Barishal and Padma cantonments, absent there, added per the Ministry of Defence renaming notification of 12 March 2025 (with former names), Lalmonirhat and Sylhet cantonments per official ISPR releases, and Guimara Cantonment verified from supporting sources — 34 listed with us. The Army list is old (newer cantonments missing), so completeness is not claimed; Bangladesh Military Academy (Bhatiari) is an academy, not counted as a cantonment. Barishal Cantonment is mainly in Bakerganj Upazila (Lebukhali), with part extending toward Dumki-Mirzaganj.',
 mouzas:'Source: BBS GIS/ArcGIS mauza boundary list — 63,238 mouzas listed with us (a mouza spanning several unions/wards appears as separate (Part) rows); parent union 55,586, municipality 5,590, city corporation 1,280, upazila 782. The source has no Bengali names — Bengali names for 54,178 are matched from same-named villages/city areas/municipality areas or the parent area, the remaining 9,060 are dash (not guessed). Villages/city areas/municipality areas are linked to their mouza by BBS code (villages 89,848, city areas 4,514, municipality areas 10,620; the rest stay unlinked where the match is uncertain) — mouza population/households are the sum of its areas (164,776,513 people in total; 2,895 mouzas have no linked area).',
 'bank-branches':'Source: Bangladesh Bank, Banking Statistics Division — List of Reporting Branches and their Code Numbers of All Scheduled Banks in Bangladesh as on 31 August 2026 (bb.org.bd/econdata/bs/geo_bank.pdf) — 11,533 reporting branches of 61 scheduled banks, including 60 head offices. Names are English only (the source has no Bengali names); sub-branches and agent outlets are not in this list. Parent matched by thana/upazila name (thana 11,227, upazila 304, district-only 2).',
 'medical-colleges':'Source: Directorate General of Medical Education (DGME) portal list of public and private medical colleges — 40 public, 68 private, 7 armed forces, 115 total; seats per DGME (including dental-unit seats at 8 public colleges); Bengali names from supporting Bengali Wikipedia; smallest parent from verified addresses (union 8, thana 50, municipality 15, upazila 30, city corporation 11, district-only 1).',
 'gas-fields':'Source: 29 gas fields listed in the NCTB textbook based on Bangladesh Economic Survey 2024 (20 producing, 4 not started, 5 postponed); discovery year and smallest verified location from supporting sources; Chhatak is mainly at Tengratila in Dowarabazar Upazila; Kutubdia and Sangu are offshore in the Bay of Bengal, so the nearest district is the parent and the offshore location is stated in the description.',
 'gi-products':'Source: Department of Patents, Designs and Trademarks (DPDT) granted geographical indication (GI) list — registration nos. 1-67; application year per DPDT, certificate year from supporting Bengali Wikipedia; smallest verified parent: union 2, thana 1, upazila 13, district 42, division 4; 5 nationwide products have no parent; the name is the product only, the place is in the area/district columns — the full registered name is on the detail page.',
 'export-processing-zones':'Source: Bangladesh Export Processing Zones Authority (BEPZA) — 8 operating EPZs, 2 BEPZA economic zones, 2 under development (Jashore, Patuakhali) and 2 planned (Rangpur, Sirajganj) — status shown.',
 'weather-stations':'Source: Bangladesh Meteorological Department (BMD), Changing Climate of Bangladesh (2024), Table 1.1 (35 observatories) plus 16 daily-reporting stations from the BMD forecast table — 51 total; coordinates from BAMIS where listed.',
 'health-facilities':'Source: Directorate General of Health Services (DGHS) Facility Registry — 39,458 health facilities; smallest matched parent (union/thana/municipality/upazila/district); parent of 34 major facilities verified from supporting Wikipedia/medic.bd addresses; email/mobile not published.',
 universities:'Note: per UGC list - 61 public, 116 private, 3 international, 1 CBHE - 181 in total; EIIN from BANBEIS list of educational institutions 2024 (155 of them; the other 26 are not in that list).',
 hatbazars:'Source: 4,230 hatbazars collected by script from the hatbazar lists (/pages/hatbazar) on upazila gov.bd portals, plus 1,619 more hatbazars and latitude-longitude for 1,862 rows matched from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) — including coordinates for 326 government-list rows matched by name and area — and 2,788 more from the SocialBangla hat-bazar list (socialbangla.com/hat-bazar; underlying data from upazila information portals and member submissions), matched with spelling-variant folding (120 variant duplicates matched instead of added, filling the Bengali name of 95 rows). After duplicate verification removed 148 rows, 8,500 hatbazars are listed with us (gov.bd 4,192 + OpenStreetMap 1,526 + SocialBangla 2,771 + 11 from our tourist-places list); the government total is about 10,265 (2022-23), so this is not a complete national list. OSM shopping malls/plazas/complexes and unnamed marketplaces were not taken, and OSM entries that may duplicate a government-list row were not added separately. Lease-value year is not stated on the portals; authority/info-officer personal details are not published.',
 'fire-stations':'Source: the official ‘Contact numbers of all fire stations/offices in Bangladesh’ list on the Fire Service and Civil Defence Directorate website (fireservice.gov.bd) — 8 division PDFs (last updated 7 October 2026). Office rows (directors and deputies) excluded, fire stations only — 543 listed with us. The Kalyanpur station in Dhaka station appeared twice in the source kept once; the Kaptai row under Chattogram Zone-3 repeats the Kaptai station in Rangamati station removed. In the Barishal division PDF the Patuakhali district heading is wrongly repeated as ‘Pirojpur District’ — those stations are kept under Patuakhali. Phone numbers are not stored. Smallest parent only where the station name matches an area name, otherwise district parent.',
 'bus-terminals':'Source: the ‘Bus Terminals’ list of the AllOfBD (allofbd.com/bus) private bus directory — 86 listed with us. This is not a government list; every detail page on the source site is marked ‘Unverified’, so names, addresses and locations are taken verbatim with limited verification — some rows are highway hubs/counter areas rather than true terminals (e.g. Jatrabari, Abdullahpur, Dampara). Not every bus terminal in every district is included; no complete national list is claimed. Coordinates are from the source site map pins, approximate. Bengali address exists on the source for only 8 rows, blank for the rest. Smallest parent only where the terminal name/address matches an area name, otherwise district parent. Type from the name itself (central/inter-district/tourist/international), blank where the name does not state it.',
 rivers:'Note: this list follows the official "List of Rivers of Bangladesh" (1 Boishakh 1432), jointly prepared by the Ministry of Water Resources, Ministry of Shipping, BWDB and the National River Conservation Commission — 1,415 rivers.',
};
const sourceLine=t=>isEn()?(SOURCES_EN[t]||'Source: Population and Housing Census 2022, Bangladesh Bureau of Statistics (BBS); Bengali names from the BBS geocode list.')
 :(SOURCES[t]||'তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।');
const locative=name=>{name=String(name||'');return /া$/.test(name)?name+'য়':/[িীুূৃেৈোৌ]$/.test(name)?name+'তে':name+'ে';};
const parentLoc=p=>{const n=String(nm(p.row)).split(',')[0].trim(),t=TABLES[p.table].bn;const norm=x=>x.replace(/\u09df/g,'\u09af\u09bc');return locative(norm(n).includes(norm(t))?n:n+' '+t);};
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
     ?` in <a href="${detailPath(parentTable,parentRow)}?lang=en">${esc(nm(parentRow))}</a>`
     :(parentRow?' in '+esc(nm(parentRow)):'');
   return `<strong>${bnNum(total)}</strong> ${total===1?cfg.en:cfg.pluralEn} listed with us so far${where}:`;
 }
 const where=parentRow&&parentTable
   ?`<a href="${detailPath(parentTable,parentRow)}">${esc(locative(nm(parentRow)))}</a> `
   :(parentRow?esc(locative(nm(parentRow)))+' ':'');
 return `${where}আমাদের কাছে তালিকাভুক্ত <strong>${bnNum(total)}টি</strong> ${cfg.bn}:`;
}

function rowTotals(table,row){
 if(row.population!=null)return row;
 const v=table==='mouzas'?dataStore.aggregatePop(row.id):dataStore.totalsFor(table,row.id);
 return v?{population:v[0],households:v[1],population_male:v[2],population_female:v[3],population_hijra:v[4]}:null;
}
// Child aggregates are normalized SQLite lookups (data-store).
const parentEn=p=>{const n=String(nm(p.row)).split(',')[0].trim(),t=TABLES[p.table].en;
 return n.toLowerCase().includes(t.toLowerCase())?n:n+' '+t;};

// Flowing many-to-many rows (rivers/haors/bils) spanning several
// districts/upazilas: the sentence lists every flowing district with
// প্রবাহিত instead of naming one upazila/district as if it were the
// only parent (Jumman, 2026-12-27: ইছামতি-কালিন্দী sentence vs facts).
function flowClause(table,row,html){
 if(!['rivers','haors','bils'].includes(table))return null;
 const dids=row.district_ids||[],uids=row.upazila_ids||[];
 if(dids.length<2&&uids.length<2)return null;
 if(!dids.length)return null;
 const names=dids.map(id=>{const d=byId('districts',id);if(!d)return null;
   const label=isEn()?nm(d):String(nm(d)).replace(/\s*জেলা$/,'');
   return html?`<a href="${detailPathById('districts',id)}${langQ()}">${esc(label)}</a>`:label;}).filter(Boolean);
 if(!names.length)return null;
 if(isEn())return `, flowing through ${names.join(', ')}`;
 const joined=names.length>1?names.slice(0,-1).join(', ')+' ও '+names[names.length-1]:names[0];
 return `, যা ${joined} জেলায় প্রবাহিত`;
}

// Direction from the parent area's centroid (Jumman, 2026-12-31:
// every place with its own coordinate gets the line, not only admin
// places). Computed coordinates are approximate, so the sentence
// says আনুমানিক. The reference parent is the nearest area at least
// union-sized (a tourist place in a village is described within its
// union, a university in a city area within its city corporation);
// only if no such parent has a coordinate does the nearest parent
// with one stand in. Rivers/haors/bils flow, they do not sit in a
// direction. A division's parent is Bangladesh itself: village-mean
// centroid of all 87,293 villages with coordinates (computed
// 2026-12-31 from the stored BBS village centroids), no detail page
// to link to.
const DIRECTION_REFERENCE=new Set(['unions','thanas','special-units','municipalities','city-corporations','upazilas','districts','divisions']);
const BANGLADESH_CENTROID={table:null,row:{name_bn:'বাংলাদেশ',name_en:'Bangladesh',latitude:24.02724757,longitude:90.24299588}};
function directionClause(table,row,chain,html){
 if(['rivers','haors','bils'].includes(table)||row.latitude==null||row.longitude==null)return '';
 const par=table==='divisions'?BANGLADESH_CENTROID
  :(chain.find(p=>DIRECTION_REFERENCE.has(p.table)&&p.row.latitude!=null&&p.row.longitude!=null)
   ||chain.find(p=>p.row.latitude!=null&&p.row.longitude!=null));
 if(!par)return '';
 const dy=(row.latitude-par.row.latitude)*111,dx=(row.longitude-par.row.longitude)*102;
 const dist=Math.hypot(dx,dy);
 const bnDirs=['উত্তর','উত্তর-পূর্ব','পূর্ব','দক্ষিণ-পূর্ব','দক্ষিণ','দক্ষিণ-পশ্চিম','পশ্চিম','উত্তর-পশ্চিম'];
 const enDirs=['northern','north-eastern','eastern','south-eastern','southern','south-western','western','north-western'];
 const idx=Math.round(((Math.atan2(dx,dy)*180/Math.PI)+360)%360/45)%8;
 if(isEn()){
  const label=par.table?parentEn(par):nm(par.row);
  const name=html&&par.table?`<a href="${detailPath(par.table,par.row)}?lang=en">${esc(label)}</a>`:label;
  return dist<2?` It is approximately near the centre of ${name}.`
   :` It is approximately in the ${enDirs[idx]} part of ${name}.`;
 }
 const n=String(nm(par.row)).split(',')[0].trim(),t=par.table?TABLES[par.table].bn:'';
 const norm=x=>x.replace(/\u09df/g,'\u09af\u09bc');
 const full=!t||norm(n).includes(norm(t))?n:n+' '+t;
 const gen=full+(/া$/.test(full)?'র':'ের');
 const name=html&&par.table?`<a href="${detailPath(par.table,par.row)}">${esc(gen)}</a>`:gen;
 return dist<2?` এটি ${name} আনুমানিক মাঝামাঝি অংশে অবস্থিত।`
  :` এটি ${name} আনুমানিক ${bnDirs[idx]} দিকে অবস্থিত।`;
}
function describeParts(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${nm(row)} is ${/^[aeiou]/i.test(cfg.en)&&!/^(union|university)/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
  const locEn=row.location_text_en?row.location_text_en+' area, ':'';
  const flowEn=flowClause(table,row,false);
  if(flowEn)first+=flowEn;
  else if(chain.length||locEn)first+=`, located in ${locEn}${chain.map(p=>parentEn(p)).join(', ')}`;
  first+='.'+directionClause(table,row,chain,false);
  const prEn=table==='rivers'?byId('rivers',row.parent_river_id):null;
  if(prEn)first+=` It is a distributary of ${nm(prEn)}.`;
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
 const loc=row.location_text_bn?locative(row.location_text_bn+' এলাকা')+', ':'';
 const flowBn=flowClause(table,row,false);
 if(flowBn)first+=flowBn;
 else if(chain.length||loc)first+=`, যা ${loc}${chain.map(p=>parentLoc(p)).join(', ')} অবস্থিত`;
 first+='।'+directionClause(table,row,chain,false);
 const prBn=table==='rivers'?byId('rivers',row.parent_river_id):null;
 if(prBn)first+=` এটি ${nm(prBn)}-এর শাখা নদী।`;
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
// Question-based answer (Jumman, 2026-12-31: people search
// 'ঢাকা আদাবর কোথায়'): the detail sentence already answers where
// (smallest parent chain) and stays visible in the previous design;
// mirror that same on-page information in FAQPage schema for Google.
// Only when a location is actually evidenced (chain, location text or
// flowing districts); otherwise no question we cannot answer.
function whereQuestion(table,row,chain){
 const flow=flowClause(table,row,false);
 const loc=isEn()?row.location_text_en:row.location_text_bn;
 if(!flow&&!chain.length&&!loc)return null;
 if(isEn())return flow?`Where does ${nm(row)} flow?`:`Where is ${nm(row)}?`;
 return flow?`${nm(row)} কোথায় প্রবাহিত?`:`${nm(row)} কোথায়?`;
}
function describeHtml(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${esc(nm(row))} is ${/^[aeiou]/i.test(cfg.en)&&!/^(union|university)/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
  const locEn=row.location_text_en?esc(row.location_text_en)+' area, ':'';
  const flowEnH=flowClause(table,row,true);
  if(flowEnH)first+=flowEnH;
  else if(chain.length||locEn)first+=`, located in ${locEn}${chain.map(p=>`<a href="${detailPath(p.table,p.row)}?lang=en">${esc(parentEn(p))}</a>`).join(', ')}`;
  const dirEn=directionClause(table,row,chain,true);first+='.'+(dirEn?'<br>'+dirEn.trimStart():'');
  const prEn=table==='rivers'?byId('rivers',row.parent_river_id):null;
  if(prEn)first+=` It is a distributary of <a href="${detailPath('rivers',prEn)}?lang=en">${esc(nm(prEn))}</a>.`;
  return `<p class="detail-sentence">${first}</p>`;
 }
 let first=`${esc(nm(row))} একটি ${cfg.bn}`;
 const loc=row.location_text_bn?esc(locative(row.location_text_bn+' এলাকা'))+', ':'';
 const flowBnH=flowClause(table,row,true);
 if(flowBnH)first+=flowBnH;
 else if(chain.length||loc)first+=`, যা ${loc}${chain.map(p=>`<a href="${detailPath(p.table,p.row)}">${esc(parentLoc(p))}</a>`).join(', ')} অবস্থিত`;
 const dirBn=directionClause(table,row,chain,true);first+='।'+(dirBn?'<br>'+dirBn.trimStart():'');
 const prBn=table==='rivers'?byId('rivers',row.parent_river_id):null;
 if(prBn)first+=` এটি <a href="${detailPath('rivers',prBn)}">${esc(nm(prBn))}</a>-এর শাখা নদী।`;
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
 const approx=par||(row.coordinate_precision&&row.coordinate_precision!=='exact_place');
 return `<div class="detail-map" data-lat="${lat}" data-lon="${lon}"`
  +(approx?' data-approx="1"':'')
  +(par?` data-approx-name="${esc(nm(par.row))}" data-approx-href="${detailPath(par.table,par.row)}${langQ()}"`:'')
  +'></div>';
}

// Analysis page (/analysis): comparison tables only, all dynamic.
// Division + district stats in ONE pass over the rows. This used to run
// once per level, scanning ~287k rows twice per analysis request
// (lightweight, 2026-12-28). Still computed fresh per request.
let _areaStats=null;
function areaStats(){
 // Precomputed at build time into geo.sqlite (plain256); computing
 // here scanned ~340k rows. Memoized per process either way.
 if(_areaStats)return _areaStats;
 if(process.env.GEO_NO_ANALYSIS_PAYLOAD!=='1'){
   const pre=dataStore.analysisPage();
   if(pre&&pre.division&&pre.district){_areaStats=pre;return _areaStats;}
 }
 const divs=load('divisions'),dists=load('districts'),upas=load('upazilas'),
       unions=dataStore.lightRows('unions',['id','upazila_id']),
       villages=dataStore.lightRows('villages',['union_id','special_unit_id']),
       tourist=dataStore.lightRows('tourist_places',['district_id']),
       graves=dataStore.lightRows('mass_graves',['district_id']),
       thanas=load('thanas'),postcodes=load('postcodes'),
       postOffices=dataStore.lightRows('post_offices',['district_id','thana_id','upazila_id','postcode_id']);
 // Newer datasets (2026-12-26): many-to-many rows carry district_ids/
 // division_ids; a river/haor/bil spanning several districts is counted
 // in each one it flows through (basis note shown once on the page).
 const nature={rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',
   chars:'chars',hills:'hills',waterfalls:'waterfalls',forests:'forests'};
 const services={railway:'railway_stations',airports:'airports',
   ports:'ports',universities:'universities'};
 const distDiv={},upaDist={},unionUpa={},specUpa={},ccDist={};
 for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
 for(const d of dists)distDiv[d.id]=d.division_id;
 for(const u of upas)upaDist[u.id]=u.district_id;
 for(const u of unions)unionUpa[u.id]=u.upazila_id;
 for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
 const villageUpa=v=>unionUpa[v.union_id]||specUpa[v.special_unit_id];
 const upaDiv=id=>distDiv[upaDist[id]],unionDiv=id=>upaDiv(unionUpa[id]);
 // count(rows, divisionKey, districtKey) -> [divisionCounts, districtCounts]
 const count=(rows,fd,ft)=>{const cd={},ct={};
   for(const r of rows){const a=fd(r);if(a!=null)cd[a]=(cd[a]||0)+1;
     const b=ft(r);if(b!=null)ct[b]=(ct[b]||0)+1;}
   return [cd,ct];};
 const n={};
 const put=(k,v)=>{n[k]={division:v[0],district:v[1]};};
 put('districts',count(dists,d=>d.division_id,d=>d.id));
 put('upazilas',count(upas,u=>distDiv[u.district_id],u=>u.district_id));
 put('unions',count(unions,u=>upaDiv(u.upazila_id),u=>upaDist[u.upazila_id]));
 put('villages',count(villages,v=>upaDiv(villageUpa(v)),v=>upaDist[villageUpa(v)]));
 put('tourist',count(tourist,t=>distDiv[t.district_id],t=>t.district_id));
 put('graves',count(graves,g=>distDiv[g.district_id],g=>g.district_id));
 put('thanas',count(thanas,t=>distDiv[t.district_id],t=>t.district_id));
 put('postcodes',count(postcodes,t=>distDiv[t.district_id],t=>t.district_id));
 // Post offices (plain221): thana/upazila/postcode district can
 // differ from the stored district_id in the source, and the list
 // filter (matchesParent) reaches the row through any of them —
 // counting only district_id made 63 analysis counts disagree with
 // the list their click opens (division 6: ৬৮২ vs ৬৮৫). Count
 // every district/division the filter reaches, like spanning rows.
 const thanaDistPO={},postcodeDistPO={};
 for(const t of thanas)thanaDistPO[t.id]=t.district_id;
 for(const t of postcodes)postcodeDistPO[t.id]=t.district_id;
 const poDistricts=r=>new Set([r.district_id,thanaDistPO[r.thana_id],
  upaDist[r.upazila_id],postcodeDistPO[r.postcode_id]].filter(x=>x!=null));
 put('postOffices',(()=>{const cd={},ct={};
  for(const r of postOffices){const ds=poDistricts(r);
   for(const d of ds)ct[d]=(ct[d]||0)+1;
   for(const dv of new Set([...ds].map(d=>distDiv[d]).filter(x=>x!=null)))cd[dv]=(cd[dv]||0)+1;}
  return [cd,ct];})());
 const countIds=file=>{
   const cd=dataStore.parentLinkCounts(file,'division_ids');
   const ct=dataStore.parentLinkCounts(file,'district_ids');
   if(cd&&ct)return [cd,ct];
   const a={},b={};
   for(const r of load(file)){
     for(const k of new Set(r.division_ids||[]))a[k]=(a[k]||0)+1;
     for(const k of new Set(r.district_ids||[]))b[k]=(b[k]||0)+1;}
   return [a,b];};
 for(const [k,file] of Object.entries(nature))put(k,countIds(file));
 for(const [k,file] of Object.entries(services))put(k,countIds(file));
 // Newer single-parent tables (clickable audit 2026-12-28): placeCols
 // listed them but areaStats never counted them — analysis showed 0.
 // District/division derive from the smallest parent, same as lists.
 const thanaDist={};for(const t of thanas)thanaDist[t.id]=t.district_id;
 const muniDist={};for(const m of load('municipalities'))muniDist[m.id]=upaDist[m.upazila_id];
 const cityAreaDist={};for(const a of dataStore.lightRows('city_areas',['id','city_corporation_id']))cityAreaDist[a.id]=ccDist[a.city_corporation_id];
 const districtOf=r=>r.district_id||(r.city_area_id&&cityAreaDist[r.city_area_id])||(r.upazila_id&&upaDist[r.upazila_id])
   ||(r.union_id&&upaDist[unionUpa[r.union_id]])||(r.thana_id&&thanaDist[r.thana_id])
   ||(r.municipality_id&&muniDist[r.municipality_id])
   ||(r.city_corporation_id&&ccDist[r.city_corporation_id])||null;
 const newer={'health-facilities':load('health_facilities'),'medical-colleges':load('medical_colleges'),
   'gas-fields':load('gas_fields'),'gi-products':load('gi_products'),
   'export-processing-zones':load('export_processing_zones'),'weather-stations':load('weather_stations'),'education-institutions':load('education_institutions'),'primary-schools':load('primary_schools'),'bank-branches':load('bank_branches'),cantonments:load('cantonments'),'power-plants':load('power_plants'),mouzas:load('mouzas'),hatbazars:load('hatbazars'),'fire-stations':load('fire_stations'),'bus-terminals':load('bus_terminals')};
 for(const [k,rows] of Object.entries(newer)){
   const cd={},ct={};
   for(const r of rows){const d=districtOf(r);
     if(d){ct[d]=(ct[d]||0)+1;const dv=distDiv[d];if(dv!=null)cd[dv]=(cd[dv]||0)+1;}
     else if(r.division_id)cd[r.division_id]=(cd[r.division_id]||0)+1;}
   put(k,[cd,ct]);}
 const build=(level,rows,table)=>rows.map(d=>{const t=rowTotals(table,d)||{};
   const pop=t.population||0,hh=t.households||0;
   const c=k=>n[k][level][d.id]||0;
   return {d,population:pop,households:hh,male:t.population_male||0,female:t.population_female||0,
     districts:c('districts'),upazilas:c('upazilas'),unions:c('unions'),
     villages:c('villages'),tourist:c('tourist'),graves:c('graves'),
     thanas:c('thanas'),postcodes:c('postcodes'),
     rivers:c('rivers'),haors:c('haors'),bils:c('bils'),
     islands:c('islands'),chars:c('chars'),hills:c('hills'),
     waterfalls:c('waterfalls'),forests:c('forests'),
     railway:c('railway'),airports:c('airports'),
     ports:c('ports'),universities:c('universities'),
     postOffices:c('postOffices'),
     'health-facilities':c('health-facilities'),'medical-colleges':c('medical-colleges'),
     'gas-fields':c('gas-fields'),'gi-products':c('gi-products'),
     'export-processing-zones':c('export-processing-zones'),'weather-stations':c('weather-stations'),'education-institutions':c('education-institutions'),'primary-schools':c('primary-schools'),cantonments:c('cantonments'),'power-plants':c('power-plants'),'bank-branches':c('bank-branches'),mouzas:c('mouzas'),hatbazars:c('hatbazars'),'fire-stations':c('fire-stations'),'bus-terminals':c('bus-terminals'),
     gravesShare:dataStore.COUNTS.mass_graves?c('graves')/dataStore.COUNTS.mass_graves*100:0,
     postOfficesPerLakh:pop?c('postOffices')/pop*100000:0,
     avgHousehold:hh?pop/hh:0,sexRatio:t.population_male?(t.population_female||0)/t.population_male*100:0,
     villagesPerUnion:c('unions')?c('villages')/c('unions'):0};});
 _areaStats={division:build('division',divs,'divisions'),
         district:build('district',dists,'districts')};
 return _areaStats;
}
function compareTable(heading,stats,cols,sortKey,param,linkTable,q,anchor){
 const total=stats.reduce((a,r)=>a+r.population,0);
 for(const r of stats)r.share=total?r.population/total*100:0;
 if(!cols.some(c=>c[0]===sortKey))sortKey=cols[0][0];
 const rows=[...stats].sort((a,b)=>b[sortKey]-a[sortKey]);
 const dec=k=>['share','avgHousehold','sexRatio','villagesPerUnion','gravesShare','postOfficesPerLakh'].includes(k);
 const keep=Object.entries(q||{}).filter(([k])=>k!==param&&k!=='lang'&&k!=='page')
   .map(([k,v])=>'&'+k+'='+encodeURIComponent(v)).join('');
 const fmt=(k,v)=>k==='gravesShare'?fmtDec(v,(v>0&&v<0.1)?2:1)+'%':dec(k)?fmtDec(v,1)+(k==='share'?'%':''):bnNum(v);
 // Sort indicator parity with list tables (round 53): analysis tables
 // always sort বড় থেকে ছোট, but no header showed which column was
 // active — no arrow, no aria-sort, no scope; numeric cells also
 // lacked the num class every list table has.
 const head='<tr><th scope="col" class="num">#</th><th scope="col">'+L('নাম','Name')+'</th>'+cols.map(([k,bn,en])=>{
   const active=k===sortKey;
   return `<th scope="col" class="num"${active?' aria-sort="descending"':''}><a class="sort-link${active?' active':''}" href="/analysis?${param}=${k}${keep}${isEn()?'&lang=en':''}#${anchor}" title="${L('বড় থেকে ছোট সাজান','Sort descending')}">${esc(isEn()?en:bn)}<span aria-hidden="true">${active?' ↓':' ↕'}</span></a></th>`;}).join('')+'</tr>';
 // Count cells link to that list filtered by this division/district
 // (clickable audit 2026-12-28); derived ratios stay plain numbers.
 const COUNT_TABLE={districts:'districts',upazilas:'upazilas',unions:'unions',villages:'villages',
   graves:'mass-graves',thanas:'thanas',postcodes:'postcodes',tourist:'tourist-places',
   rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',chars:'chars',hills:'hills',
   waterfalls:'waterfalls',forests:'forests',railway:'railway-stations',airports:'airports',
   ports:'ports',universities:'universities','health-facilities':'health-facilities',
   'medical-colleges':'medical-colleges','gas-fields':'gas-fields','gi-products':'gi-products',
   'export-processing-zones':'export-processing-zones','weather-stations':'weather-stations','education-institutions':'education-institutions','primary-schools':'primary-schools',
   postOffices:'post-offices',cantonments:'cantonments','power-plants':'power-plants','bank-branches':'bank-branches',mouzas:'mouzas',hatbazars:'hatbazars','fire-stations':'fire-stations','bus-terminals':'bus-terminals'};
 const body=rows.map((r,i)=>`<tr><td class="num">${bnNum(i+1)}</td><td><a href="${detailPath(linkTable,r.d)}${langQ()}">${esc(nm(r.d))}</a></td>`
   +cols.map(([k])=>{const t=COUNT_TABLE[k],v=r[k]||0;
     return `<td class="num">${t&&v?`<a href="/${t}?${linkTable==='divisions'?'division_id':'district_id'}=${r.d.id}${isEn()?'&lang=en':''}#table-main">${fmt(k,v)}</a>`:fmt(k,v)}</td>`;}).join('')+'</tr>').join('');
 return sectionHead(`<h3>${heading}</h3>`,anchor)+`<div class="table-wrap analysis-wrap" id="${anchor}" tabindex="0"><table class="data-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
// No analysis pagination (Jumman, 2026-12-29, plain229): sections
// are link-based, so each topic shows its whole table at once.
const _analysisHtmlCache=new Map();
function extremesHtml(dists,q){
 const cacheKey='extremes:'+currentLang;
 if(_analysisHtmlCache.has(cacheKey))return _analysisHtmlCache.get(cacheKey);
 const html=extremesHtmlCompute(dists,q);
 _analysisHtmlCache.set(cacheKey,html);return html;
}
function extremesHtmlCompute(dists,q){
 dists=dists||areaStats().district;
 const byPop=[...dists].sort((a,b)=>b.population-a.population);
 const upas=load('upazilas').map(u=>({d:u,population:(rowTotals('upazilas',u)||{}).population||0}))
   .sort((a,b)=>b.population-a.population);
 // Linear max, not a 90k-row sort for one row (first max wins, as the
 // stable sort did). Oldest likewise, computed once per table.
 const maxRow=(rows,f)=>{let best=null;
   for(const r of rows)if(r[f]!=null&&(!best||r[f]>best[f]))best=r;return best;};
 const lv=dataStore.maxIdBy('villages','population');
 const largestVillage=lv?byId('villages',lv.id):maxRow(load('villages'),'population');
 const oldest=(rows)=>{let best=null;
   for(const r of rows)if(r.formed_year&&(!best||r.formed_year<best.formed_year))best=r;
   return best;};
 const oldestDistrict=oldest(load('districts'));
 const oldestUpazilaYear=oldest(upas.map(u=>u.d)).formed_year;
 const oldestUpazilas=upas.map(u=>u.d).filter(r=>r.formed_year===oldestUpazilaYear);
 const gt=dataStore.groupTop('villages','union_id');
 const topUnion=gt?{d:byId('unions',gt.k),n:gt.n}
   :load('unions').map(u=>({d:u,n:0})).sort((a,b)=>b.n-a.n)[0];
 const topGraves=[...dists].sort((a,b)=>b.graves-a.graves)[0];
 const topBy=k=>[...dists].sort((a,b)=>b[k]-a[k])[0];
 const maxBy=maxRow;
 const longestRiver=(()=>{const m=dataStore.maxIdBy('rivers','length_km');return m?byId('rivers',m.id):maxBy(load('rivers'),'length_km');})();
 const largestHaor=(()=>{const m=dataStore.maxIdBy('haors','area_ha');return m?byId('haors',m.id):maxBy(load('haors'),'area_ha');})();
 const largestBil=(()=>{const m=dataStore.maxIdBy('bils','area_ha');return m?byId('bils',m.id):maxBy(load('bils'),'area_ha');})();
 const highestHill=(()=>{const m=dataStore.maxIdBy('hills','height_m');return m?byId('hills',m.id):maxBy(load('hills'),'height_m');})();
 const link=(t,r)=>`<a href="${detailPath(t,r)}${langQ()}">${esc(nm(r))}</a>`;
 const rows=[
  [L('সবচেয়ে জনবহুল জেলা','Most populous district'),link('districts',byPop[0].d),bnNum(byPop[0].population)],
  [L('সবচেয়ে কম জনসংখ্যার জেলা','Least populous district'),link('districts',byPop[byPop.length-1].d),bnNum(byPop[byPop.length-1].population)],
  [L('সবচেয়ে জনবহুল উপজেলা','Most populous upazila'),link('upazilas',upas[0].d),bnNum(upas[0].population)],
  [L('সবচেয়ে বড় গ্রাম','Largest village'),link('villages',largestVillage),bnNum(largestVillage.population)],
  [L('সবচেয়ে পুরনো জেলা','Oldest district'),link('districts',oldestDistrict),bnYear(oldestDistrict.formed_year)],
  [L('সবচেয়ে পুরনো উপজেলা','Oldest upazila'),oldestUpazilas.map(r=>link('upazilas',r)).join(', '),bnYear(oldestUpazilaYear)],
  [L('সবচেয়ে বেশি গ্রামের ইউনিয়ন','Union with most villages'),link('unions',topUnion.d),bnNum(topUnion.n)],
  [L('সবচেয়ে বেশি বধ্যভূমি ও গণকবরের জেলা','District with most killing fields and mass graves'),link('districts',topGraves.d),bnNum(topGraves.graves)],
  [L('সবচেয়ে বেশি নদীর জেলা','District with most rivers'),link('districts',topBy('rivers').d),bnNum(topBy('rivers').rivers)],
  [L('সবচেয়ে বেশি বিলের জেলা','District with most bils'),link('districts',topBy('bils').d),bnNum(topBy('bils').bils)],
  [L('সবচেয়ে বেশি ভ্রমণের জায়গার জেলা','District with most tourist places'),link('districts',topBy('tourist').d),bnNum(topBy('tourist').tourist)],
  [L('সবচেয়ে বেশি রেলস্টেশনের জেলা','District with most railway stations'),link('districts',topBy('railway').d),bnNum(topBy('railway').railway)],
  [L('সবচেয়ে বেশি বিশ্ববিদ্যালয়ের জেলা','District with most universities'),link('districts',topBy('universities').d),bnNum(topBy('universities').universities)],
  [L('সবচেয়ে লম্বা নদী','Longest river'),link('rivers',longestRiver),bnNum(longestRiver.length_km)+' '+L('কিমি','km')],
  [L('সবচেয়ে বড় হাওর','Largest haor'),link('haors',largestHaor),bnNum(Math.round(largestHaor.area_ha))+' '+L('হেক্টর','ha')],
  [L('সবচেয়ে বড় বিল','Largest bil'),link('bils',largestBil),bnNum(Math.round(largestBil.area_ha))+' '+L('হেক্টর','ha')],
  [L('সর্বোচ্চ পাহাড়','Highest hill'),link('hills',highestHill),bnNum(highestHill.height_m)+' '+L('মিটার','m')],
 ];
 return sectionHead(`<h3>${L('সবচেয়ে বড়, ছোট ও পুরনো','Largest, smallest and oldest')}</h3>`,'analysis-extremes')
  +`<div class="table-wrap analysis-wrap" id="analysis-extremes" tabindex="0"><table class="data-table"><thead><tr><th scope="col">${L('বিষয়','Item')}</th><th scope="col">${L('নাম','Name')}</th><th scope="col" class="num">${L('মান','Value')}</th></tr></thead><tbody>`
  +rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${r[1]}</td><td class="num">${r[2]}</td></tr>`).join('')
  +'</tbody></table></div>';
}
function commonNamesHtml(q){
 const cacheKey='common-names:'+currentLang;
 if(_analysisHtmlCache.has(cacheKey))return _analysisHtmlCache.get(cacheKey);
 const html=commonNamesHtmlCompute(q);
 _analysisHtmlCache.set(cacheKey,html);return html;
}
function commonNamesHtmlCompute(q){
 const pre=dataStore.commonNames();
 if(pre)return sectionHead(`<h3>${L('একই নামের গ্রাম','Villages with the same name')}</h3>`,'analysis-common-names')
  +`<div class="table-wrap analysis-wrap" id="analysis-common-names" tabindex="0"><table class="data-table"><thead><tr><th scope="col" class="num">#</th><th scope="col">${L('গ্রামের নাম','Village name')}</th><th scope="col" class="num">${L('কয়টি গ্রাম','Villages')}</th><th scope="col" class="num">${L('কয়টি জেলায়','Districts')}</th></tr></thead><tbody>`
  +pre.map((r,i)=>`<tr><td class="num">${bnNum(i+1)}</td><td><a href="/search?q=${encodeURIComponent(r.name)}${isEn()?'&lang=en':''}#results">${esc(r.name)}</a></td><td class="num">${bnNum(r.villages)}</td><td class="num">${bnNum(r.districts)}</td></tr>`).join('')
  +'</tbody></table></div>';
 const counts={},districtsOf={};
 const unionUpa={},upaDist={},specUpa={};
 for(const u of load('upazilas'))upaDist[u.id]=u.district_id;
 for(const u of load('unions'))unionUpa[u.id]=u.upazila_id;
 for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
 for(const v of dataStore.lightRows('villages',['name_bn','union_id','special_unit_id'])){
   const name=(v.name_bn||'').trim();if(!name)continue;
   counts[name]=(counts[name]||0)+1;
   // Special-unit villages have no union; without this their district
   // was an undefined set entry, inflating the count by 1 (round 28).
   (districtsOf[name]=districtsOf[name]||new Set()).add(upaDist[unionUpa[v.union_id]||specUpa[v.special_unit_id]]);
 }
 const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20);
 return sectionHead(`<h3>${L('একই নামের গ্রাম','Villages with the same name')}</h3>`,'analysis-common-names')
  +`<div class="table-wrap analysis-wrap" id="analysis-common-names" tabindex="0"><table class="data-table"><thead><tr><th scope="col" class="num">#</th><th scope="col">${L('গ্রামের নাম','Village name')}</th><th scope="col" class="num">${L('কয়টি গ্রাম','Villages')}</th><th scope="col" class="num">${L('কয়টি জেলায়','Districts')}</th></tr></thead><tbody>`
  +top.map(([name,n],i)=>`<tr><td class="num">${bnNum(i+1)}</td><td><a href="/search?q=${encodeURIComponent(name)}${isEn()?'&lang=en':''}#results">${esc(name)}</a></td><td class="num">${bnNum(n)}</td><td class="num">${bnNum(districtsOf[name].size)}</td></tr>`).join('')
  +'</tbody></table></div>';
}
function formedDecadeHtml(q){
 const cacheKey='formed-decades:'+currentLang;
 if(_analysisHtmlCache.has(cacheKey))return _analysisHtmlCache.get(cacheKey);
 const html=formedDecadeHtmlCompute(q);
 _analysisHtmlCache.set(cacheKey,html);return html;
}
function formedDecadeHtmlCompute(q){
 const decades={};
 const add=(rows,key)=>{for(const r of rows){if(!r.formed_year)continue;
   const d=Math.floor(r.formed_year/10)*10;(decades[d]=decades[d]||{})[key]=((decades[d]||{})[key]||0)+1;}};
 // Unions omitted: villages/unions carry no formed_year field.
 add(load('districts'),'districts');add(load('upazilas'),'upazilas');
 const rows=Object.keys(decades).map(Number).sort((a,b)=>a-b);
 return sectionHead(`<h3>${L('গঠিত বছর অনুযায়ী','By decade formed')}</h3>`,'analysis-formed-decades')
  +`<div class="table-wrap analysis-wrap" id="analysis-formed-decades" tabindex="0"><table class="data-table"><thead><tr><th scope="col" class="num">${L('দশক','Decade')}</th><th scope="col" class="num">${L('জেলা','Districts')}</th><th scope="col" class="num">${L('উপজেলা','Upazilas')}</th></tr></thead><tbody>`
  +rows.map(d=>`<tr><td class="num">${bnYear(d)}${L('–','-')}${bnYear(d+9)}</td>`
   +['districts','upazilas'].map(k=>{const v=decades[d][k]||0;
     return `<td class="num">${v?`<a href="/${k}?min_formed_year=${d}&max_formed_year=${d+9}${isEn()?'&lang=en':''}#table-main">${bnNum(v)}</a>`:bnNum(v)}</td>`;}).join('')
   +'</tr>').join('')
  +'</tbody></table></div>';
}
const analysisNote=()=>`<p class="analysis-note"><strong>${L('বিশেষ দ্রষ্টব্য:','Note:')}</strong> ${L('এই তথ্যগুলো আমাদের ডাটাবেজে থাকা তথ্য অনুযায়ী হিসাব করা।','These figures are calculated from the data in our database.')}</p>`;
// Link-based sections (Jumman, 2026-12-29, plain227): /analysis is
// only the list of topics; each link opens one topic with its whole
// table (no pagination, plain229). Old sort-only URLs still land
// on their section.
const ANALYSIS_SECTIONS=[
 ['divisions','বিভাগীয় তুলনা','Divisional comparison'],
 ['districts','জেলার তুলনা','District comparison'],
 ['nature-divisions','প্রকৃতি ও জল: বিভাগ অনুযায়ী','Nature & water by division'],
 ['nature-districts','প্রকৃতি ও জল: জেলা অনুযায়ী','Nature & water by district'],
 ['places-divisions','জায়গা ও সেবা: বিভাগ অনুযায়ী','Places & services by division'],
 ['places-districts','জায়গা ও সেবা: জেলা অনুযায়ী','Places & services by district'],
 ['extremes','সবচেয়ে বড়, ছোট ও পুরনো','Largest, smallest and oldest'],
 ['common-names','একই নামের গ্রাম','Villages with the same name'],
 ['formed-decades','গঠিত বছর অনুযায়ী','By decade formed']];
const analysisSection=q=>q.section
 ||(q.sort?'divisions':q.dsort?'districts':q.nsort?'nature-divisions'
   :q.ndsort?'nature-districts':q.psort?'places-divisions':q.pdsort?'places-districts':null);
const analysisLink=(id,anchor)=>`/analysis?section=${id}${isEn()?'&lang=en':''}#${anchor||'main'}`;
function analysisHtml(q){
 const section=analysisSection(q);
 if(!section){
  return `<section class="seo-prerender"><h2>${L('বিশ্লেষণ','Analysis')}</h2>`
   +`<p>${L('একটি বিষয় বেছে নিন:','Choose one topic:')}</p><ul class="analysis-index">`
   +ANALYSIS_SECTIONS.map(([id,bn,en])=>`<li><a href="${analysisLink(id)}">${esc(isEn()?en:bn)}</a></li>`).join('')
   +'</ul>'+analysisNote()+`<p>${esc(sourceLine('divisions'))}</p></section>`;
 }
 const divCols=[['population','জনসংখ্যা','Population'],['share','অংশ','Share'],
  ['households','খানা','Households'],['avgHousehold','গড় খানার আকার','Avg household size'],
  ['sexRatio','নারী (প্রতি ১০০ পুরুষে)','Females per 100 males'],
  ['districts','জেলা','Districts'],['upazilas','উপজেলা','Upazilas'],
  ['unions','ইউনিয়ন','Unions'],['villages','গ্রাম','Villages'],['mouzas','মৌজা','Mouzas'],
  ['villagesPerUnion','প্রতি ইউনিয়নে গ্রাম','Villages per union'],
  ['graves','বধ্যভূমি ও গণকবর','Killing fields'],['thanas','থানা','Thanas'],
  ['postcodes','পোস্টকোড','Postcodes'],['tourist','ভ্রমণের জায়গা','Tourist places']];
 const distCols=divCols.filter(c=>c[0]!=='districts');
 const natureCols=[['rivers','নদী','Rivers'],['haors','হাওর','Haors'],
  ['bils','বিল','Bils'],['islands','দ্বীপ','Islands'],['chars','চর','Chars'],
  ['hills','পাহাড়','Hills'],['waterfalls','ঝরনা','Waterfalls'],
  ['forests','বন ও জাতীয় উদ্যান','Forests & national parks']];
 const placeCols=[['tourist','ভ্রমণের জায়গা','Tourist places'],
  ['graves','বধ্যভূমি ও গণকবর','Killing fields'],
  ['gravesShare','বধ্যভূমি ও গণকবর (মোটের %)','Killing fields (% of total)'],
  ['railway','রেলস্টেশন','Railway stations'],['airports','বিমানবন্দর','Airports'],
  ['ports','নদী-বন্দর','River Ports'],['universities','বিশ্ববিদ্যালয়','Universities'],['education-institutions','শিক্ষা প্রতিষ্ঠান','Education Institutions'],['primary-schools','সরকারি প্রাথমিক বিদ্যালয়','Govt. Primary Schools'],['health-facilities','স্বাস্থ্য প্রতিষ্ঠান','Health Facilities'],['medical-colleges','মেডিকেল কলেজ','Medical Colleges'],['gas-fields','গ্যাসক্ষেত্র','Gas Fields'],['bank-branches','ব্যাংক শাখা','Bank Branches'],['gi-products','ভৌগোলিক নির্দেশক পণ্য','GI Products'],['export-processing-zones','রপ্তানি প্রক্রিয়াকরণ অঞ্চল','Export Processing Zones'],['weather-stations','আবহাওয়া কেন্দ্র','Weather Stations'],['cantonments','সেনানিবাস','Cantonments'],['power-plants','বিদ্যুৎকেন্দ্র','Power Plants'],['hatbazars','হাটবাজার','Hatbazars'],['fire-stations','ফায়ার স্টেশন','Fire Stations'],['bus-terminals','বাস টার্মিনাল','Bus Terminals'],
  ['postOffices','পোস্ট অফিস','Post offices'],
  ['postOfficesPerLakh','প্রতি লাখ জনে পোস্ট অফিস','Post offices per lakh people']];
 const basis=`<p class="analysis-note">${L('একাধিক জেলা বা বিভাগে বিস্তৃত নদী, হাওর, বিল, দ্বীপ, চর, পাহাড়, বন ও বন্দর প্রতিটি জেলা ও বিভাগেই গণনা করা হয়েছে, তাই এই টেবিলগুলোর যোগফল মোট সংখ্যার বেশি হতে পারে। কিছু পোস্ট অফিসের থানা, উপজেলা বা পোস্টকোডের জেলা তার নিজের জেলা থেকে আলাদা থাকায় সেগুলো প্রতিটি জেলাতেই গণনা করা হয়েছে। বাংলাদেশের বাইরের ১টি বিশ্ববিদ্যালয় কোনো জেলা বা বিভাগে গণনা করা হয়নি। বধ্যভূমি ও গণকবরের শতাংশ আমাদের কাছে তালিকাভুক্ত মোট বধ্যভূমি ও গণকবরের অংশ; প্রতি লাখ জনে পোস্ট অফিসের হিসাব জনশুমারি ২০২২-এর জনসংখ্যা অনুযায়ী।','A river, haor, bil, island, char, hill, forest or port spanning several districts or divisions is counted in each of them, so these tables can add up to more than the national total. Some post offices are counted in each district their thana, upazila or postcode belongs to, where those differ from their own district. One university outside Bangladesh is counted in no district or division. The killing-fields percentage is the share of all killing fields and mass graves listed with us; post offices per lakh people use Census 2022 population.')}</p>`;
 // Only the chosen topic is computed: extremes/common/decades do
 // not scan areaStats, the index scans nothing (lightweight).
 const idx=ANALYSIS_SECTIONS.findIndex(x=>x[0]===section);
 const name=isEn()?ANALYSIS_SECTIONS[idx][2]:ANALYSIS_SECTIONS[idx][1];
 let body='';
 if(section==='extremes')body=extremesHtml(null,q);
 else if(section==='common-names')body=commonNamesHtml(q);
 else if(section==='formed-decades')body=formedDecadeHtml(q);
 else{
  const {division:divStats,district:distStats}=areaStats();
  const sq={...q,section};
  if(section==='divisions')body=compareTable(name,divStats,divCols,q.sort,'sort','divisions',sq,'analysis-divisions');
  else if(section==='districts')body=compareTable(name,distStats,distCols,q.dsort,'dsort','districts',sq,'analysis-districts')+basis;
  else if(section==='nature-divisions')body=compareTable(name,divStats,natureCols,q.nsort,'nsort','divisions',sq,'analysis-nature-divisions')+basis;
  else if(section==='nature-districts')body=compareTable(name,distStats,natureCols,q.ndsort,'ndsort','districts',sq,'analysis-nature-districts')+basis;
  else if(section==='places-divisions')body=compareTable(name,divStats,placeCols,q.psort,'psort','divisions',sq,'analysis-places-divisions')+basis;
  else body=compareTable(name,distStats,placeCols,q.pdsort,'pdsort','districts',sq,'analysis-places-districts')+basis;
 }
 const prev=ANALYSIS_SECTIONS[idx-1],next=ANALYSIS_SECTIONS[idx+1];
 const nav=`<nav class="pager" aria-label="${L('বিষয়','Topics')}">`
  +(prev?`<a href="${analysisLink(prev[0])}">${L('আগের বিষয়','Previous topic')}</a>`:`<span aria-disabled="true">${L('আগের বিষয়','Previous topic')}</span>`)
  +`<a href="/analysis${isEn()?'?lang=en':''}#main">${L('সব বিশ্লেষণ','All analysis')}</a>`
  +(next?`<a href="${analysisLink(next[0])}">${L('পরের বিষয়','Next topic')}</a>`:`<span aria-disabled="true">${L('পরের বিষয়','Next topic')}</span>`)
  +'</nav>';
 return `<section class="seo-prerender"><h2>${L('বিশ্লেষণ','Analysis')}</h2>`
  +`<p><a href="/analysis${isEn()?'?lang=en':''}#main">← ${L('সব বিশ্লেষণ','All analysis')}</a></p>`
  +body+analysisNote()+nav
  +`<p>${esc(sourceLine('divisions'))}</p></section>`;
}
// All useful Excel/API fields, shown once as a structured table:
// population breakdown first, then the remaining fields.
function detailFacts(table,row,extraCounts,chain,sentenceHtml){
 const items=[];
 const LABEL_EN={'মোট জনসংখ্যা':'Total population','জনসংখ্যা':'Population','পুরুষ':'Male','নারী':'Female','হিজড়া':'Hijra','খানা':'Households','পোস্টকোড':'Postcode','গঠিত':'Formed','অবস্থান':'Location','ধরন':'Type','বিশেষ':'Special','ওয়ার্ড':'Ward','ওয়ার্ড কোড':'Ward code','থানা':'Thana','থানা কোড':'Thana code','মৌজা':'Mauza','মৌজা কোড':'Mauza code','গ্রাম কোড':'Village code','BBS কোড':'BBS code','অবস্থান (বিবরণ)':'Location (description)','জনসংখ্যার অবস্থান':'Rank by population','আয়তন':'Area','প্রতিষ্ঠিত':'Established','উচ্চতা':'Height','দৈর্ঘ্য':'Length','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','স্থানীয় নাম':'Local name','মূল নদী':'Parent river','শাখা নদী':'Distributaries','প্রবাহিত জেলা':'Districts it flows through','প্রবাহিত উপজেলা':'Upazilas it flows through','অবস্থিত জেলা':'District','অবস্থিত উপজেলা':'Upazila','ঠিকানা':'Address','রেললাইন':'Railway line','স্টেশন কোড':'Station code','কোড':'Code','শয্যা':'Beds','সংস্থা':'Agency','সরকারি':'Government','ট্রেন চলাচল':'Trains','আগের স্টেশন':'Previous station','পরের স্টেশন':'Next station','চালু':'Opened','বন্ধ':'Closed','প্ল্যাটফর্ম':'Platforms','পার্কিং':'Parking','সাইকেল সুবিধা':'Bicycle facility','প্রতিবন্ধী প্রবেশাধিকার':'Disabled access','পরিচালক':'Operator','IATA কোড':'IATA code','ICAO কোড':'ICAO code','রানওয়ে':'Runway','উচ্চতা (সমুদ্রপৃষ্ঠ)':'Elevation','ঘোষণার তারিখ':'Declaration date','কর্তৃপক্ষ':'Authority','নদী':'River','অবস্থা':'Status','অবস্থার অর্থ':'What this means','ধরনের অর্থ':'What this means','বাপাউবো জোন':'BWDB zone','সীমান্ত নদী':'Border river','প্রবাহ':'Flow','তারিখ':'Date','দাগ নম্বর':'Dag no.','খতিয়ান নম্বর':'Khatian no.','জেলা (সূত্র অনুযায়ী)':'District (according to source)','উপজেলা (সূত্র অনুযায়ী)':'Upazila (according to source)','গ্রাম (সূত্র অনুযায়ী)':'Village (according to source)','ওয়েবসাইট':'Website','ট্র্যাক':'Tracks','প্রবাহিত বিভাগ':'Divisions it flows through','অবস্থিত বিভাগ':'Divisions','অবস্থিত ইউনিয়ন':'Unions','অবস্থিত থানা':'Thanas','অবস্থিত পৌরসভা':'Municipalities','আসন':'Seats','আবিষ্কার':'Discovered','নিবন্ধিত নাম':'Registered name','নিবন্ধন নং':'Registration no.','আবেদন':'Application','সনদ':'Certificate','WMO কোড':'WMO code','শিক্ষক':'Teachers','শিক্ষার্থী':'Students','ক্লাস্টার':'Cluster','স্তর':'Level','পরিচালনা':'Management','এমপিওভুক্ত':'MPO','ডাকঘর':'Post office','পূর্বনাম':'Former name','জ্বালানি':'Fuel','মালিক/পরিচালক':'Owner/Operator','মালিকানা':'Ownership','স্থাপিত ক্ষমতা':'Installed capacity','ক্ষমতা (মেগাওয়াট)':'Capacity (MW)','ইজারা মূল্য':'Lease value','চান্দিনা ভিটির সংখ্যা':'Chandina viti count','যোগাযোগ নম্বর':'Contact number'};
 const fmtVal=v=>{ // never raw JSON/object/array/boolean in UI facts
   if(Array.isArray(v))return v.map(fmtVal).filter(Boolean).join(', ');
   if(typeof v==='boolean')return v?L('হ্যাঁ','Yes'):L('না','No');
   if(v&&typeof v==='object')return Object.values(v).filter(x=>x!=null&&typeof x!=='object').map(fmtVal).join(' · ');
   return v;};
 const add=(label,value)=>{value=fmtVal(value);if(value!=null&&value!=='')items.push([isEn()?(LABEL_EN[label]||label):label,esc(value)]);};
 const addHtml=(label,html)=>{if(html)items.push([isEn()?(LABEL_EN[label]||label):label,html]);};
 const agg=row.population==null?rowTotals(table,row):null;
 const pop=row.population!=null?row:agg;
 // Nonzero never rounds to 0%: small shares get more decimals / <0.01%
 const pct=v=>{
   if(!(pop&&pop.population>0&&v!=null))return '';
   const p=v/pop.population*100;
   const txt=v===0?fmtDec(0,1)
     :p>=0.1?fmtDec(p,1)
     :p>=0.01?fmtDec(p,2)
     :'&lt;'+fmtDec(0.01,2);
   return ` <span class="fact-pct">(${txt}%)</span>`;
 };
 if(pop&&pop.population!=null)add(agg?'মোট জনসংখ্যা':'জনসংখ্যা',`${bnNum(pop.population)} ${L('জন','people')}`);
 if(pop&&pop.population_male!=null)addHtml('পুরুষ',`${bnNum(pop.population_male)} ${L('জন','people')}${pct(pop.population_male)}`);
 if(pop&&pop.population_female!=null)addHtml('নারী',`${bnNum(pop.population_female)} ${L('জন','people')}${pct(pop.population_female)}`);
 if(pop&&pop.population_hijra!=null)addHtml('হিজড়া',`${bnNum(pop.population_hijra)} ${L('জন','people')}${pct(pop.population_hijra)}`);
 if(pop&&pop.households!=null)add('খানা',isEn()?bnNum(pop.households):`${bnNum(pop.households)}টি`);
 if(pop&&pop.population>0&&['divisions','districts','upazilas','unions','villages','mouzas'].includes(table)){
   const pr=dataStore.populationRank(table,pop.population);
   let rank,country,totalRows;
   if(pr){rank=pr.rank;country=pr.country;totalRows=pr.total;}
   else{const rows=load(TABLES[table].file);rank=1;country=0;totalRows=rows.length;
     for(const r of rows){const t=r.population!=null?r:rowTotals(table,r);
       if(t&&t.population!=null){country+=(table==='villages'||table==='mouzas')?0:t.population;
         if(t.population>pop.population)rank++;}}
     if(table==='villages'||table==='mouzas')country=165158616;}
   const share=country?pop.population/country*100:0;
   add('জনসংখ্যার অবস্থান',L(`জনসংখ্যায় ${bnNum(totalRows)}টির মধ্যে ${bnNum(rank)} নম্বর, দেশের ${sharePct(share)}%`,
     `rank ${bnNum(rank)} of ${bnNum(totalRows)} by population, ${sharePct(share)}% of the country`));
 }
 if(row.postcode&&row.postcode_id)addHtml('পোস্টকোড',`<a href="${detailPathById('postcodes',row.postcode_id)}${langQ()}">${esc(row.postcode)}</a>`);
 else if(row.postcode)add('পোস্টকোড',row.postcode);
 if(row.upazila_en&&!row.upazila_id)add('উপজেলা (সূত্র অনুযায়ী)',row.upazila_en);
 if(row.formed_year)addHtml('গঠিত',filterCell(table,'formed_year',row.formed_year,isEn()?`in ${bnYear(row.formed_year)}`:`${bnYear(row.formed_year)} সালে`));
 if(row.latitude!=null&&row.longitude!=null)addHtml('অবস্থান',
   `${row.latitude}, ${row.longitude}${row.coordinate_precision&&row.coordinate_precision!=='exact_place'?L(' (আনুমানিক অবস্থান)',' (approximate location)'):''} · <a href="https://www.openstreetmap.org/?mlat=${row.latitude}&amp;mlon=${row.longitude}#map=13/${row.latitude}/${row.longitude}" target="_blank" rel="noopener">${L('মানচিত্রে দেখুন','View on map')}</a>`);
 const typeBn={archaeological_site:'প্রত্নতাত্ত্বিক স্থান',ancient_city:'প্রাচীন নগরী',fort:'দুর্গ ও কেল্লা',museum:'জাদুঘর',zamindar_house:'জমিদারবাড়ি',rajbari:'রাজবাড়ি',memorial:'স্মৃতিসৌধ',sculpture:'ভাস্কর্য',mosque:'মসজিদ',temple:'মন্দির',church:'গির্জা ও প্যাগোডা',shrine:'মাজার ও সমাধি',monastery:'মঠ ও আশ্রম',house:'বাড়ি ও ভবন',education:'শিক্ষাপ্রতিষ্ঠান',beach:'সমুদ্র সৈকত',waterfall:'ঝরনা',hill:'পাহাড় ও ভ্যালি',cave:'গুহা ও সুড়ঙ্গ',forest:'বন ও অভয়ারণ্য',tea_garden:'চা বাগান',park:'পার্ক ও উদ্যান',zoo:'চিড়িয়াখানা',resort:'রিসোর্ট ও হোটেল',lake:'লেক, দীঘি ও পুকুর',haor_bil:'হাওর ও বিল',river:'নদী ও খাল',island:'দ্বীপ ও চর',bridge:'সেতু ও বাঁধ',ghat:'ঘাট',market:'হাটবাজার',village:'গ্রাম ও পল্লী',fair:'মেলা',theatre:'থিয়েটার',stadium:'স্টেডিয়াম ও মাঠ',tree:'গাছ',transport:'বন্দর ও স্টেশন',government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',boddhobhumi:'বধ্যভূমি',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached:'বিচ্ছিন্ন চর',attached:'সংলগ্ন চর',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',killing_field:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',international:'আন্তর্জাতিক',cbhe:'সিবিএইচই',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',planned:'প্রস্তাবিত',epz:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল',economic_zone:'অর্থনৈতিক অঞ্চল',river_station:'নদী',land_cum_river:'স্থল-কাম-নদী',modern:'মডার্ন',epz_station:'ইপিজেড',satellite:'স্যাটেলাইট',mini:'মিনি',temporary:'অস্থায়ী',central:'কেন্দ্রীয়',inter_district:'আন্তঃজেলা',tourist:'পর্যটন'};
 const typeEn={archaeological_site:'Archaeological site',ancient_city:'Ancient city',fort:'Fort',museum:'Museum',zamindar_house:'Zamindar house',rajbari:'Rajbari',memorial:'Memorial',sculpture:'Sculpture',mosque:'Mosque',temple:'Temple',church:'Church & pagoda',shrine:'Shrine & tomb',monastery:'Monastery & ashram',house:'House & building',education:'Educational institution',beach:'Sea beach',waterfall:'Waterfall',hill:'Hill & valley',cave:'Cave & tunnel',forest:'Forest & sanctuary',tea_garden:'Tea garden',park:'Park & garden',zoo:'Zoo',resort:'Resort & hotel',lake:'Lake & pond',haor_bil:'Haor & bil',river:'River & canal',island:'Island & char',bridge:'Bridge & dam',ghat:'Ghat',market:'Market',village:'Village',fair:'Fair',theatre:'Theatre',stadium:'Stadium & field',tree:'Tree',transport:'Port & station',government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',torture_centre:'Torture centre',genocide_site:'Genocide site',boddhobhumi:'Killing field',forest:'Forest',detached:'Detached char',attached:'Attached char',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',river_station:'River',land_cum_river:'Land-cum-river',modern:'Modern',epz_station:'EPZ',satellite:'Satellite',mini:'Mini',temporary:'Temporary',central:'Central',inter_district:'Inter-district',tourist:'Tourist'};
 const typeTxt=t=>isEn()?(typeEn[t]||String(t).replace(/_/g,' ')):(typeBn[t]||t);
 if(Array.isArray(row.type))addHtml('ধরন',row.type.map(t=>filterCell(table,'type',t,typeTxt(t))).join(', '));
 else if(row.type)addHtml('ধরন',filterCell(table,'type',row.type,typeTxt(row.type)));
 if(row.type_bn&&!row.type)addHtml('ধরন',filterCell(table,'type_bn',row.type_bn,isEn()?({'মেট্রোপলিটন থানা':'Metropolitan thana','নন-মেট্রোপলিটন থানা':'Non-metropolitan thana'}[row.type_bn]||row.type_bn):row.type_bn));
 else if(!isEn()&&row.type_bn&&row.type_bn!==typeTxt(row.type))addHtml('ধরন',filterCell(table,'type_bn',row.type_bn,row.type_bn));
 if(table==='tourist-places'&&row.tags&&row.tags.length)
  addHtml('বিশেষ',row.tags.map(t=>filterCell(table,'tag',t,isEn()?touristType.TAG_LABELS[t][1]:touristType.TAG_LABELS[t][0])).join(', '));
 if(row.area_ha!=null)addHtml('আয়তন',filterCell(table,'area_ha',row.area_ha,isEn()?bnNum(row.area_ha)+' hectares':bnNum(row.area_ha)+' হেক্টর'));
 if(row.established_year)addHtml('প্রতিষ্ঠিত',filterCell(table,'established_year',row.established_year,isEn()?String(row.established_year):bnYear(row.established_year)+' সালে'));
 if(row.height_m!=null)addHtml('উচ্চতা',filterCell(table,'height_m',row.height_m,isEn()?bnNum(row.height_m)+' m':bnNum(row.height_m)+' মিটার'));
 if(row.length_km!=null)addHtml('দৈর্ঘ্য',filterCell(table,'length_km',row.length_km,isEn()?bnNum(row.length_km)+' km':bnNum(row.length_km)+' কিলোমিটার'));
 if(row.source_mouth)addHtml('উৎস মুখ',mouthCell(row.source_mouth,row.id,'source_mouth'));
 if(row.outfall_mouth)addHtml('পতিত মুখ',mouthCell(row.outfall_mouth,row.id,'outfall_mouth'));
 if(row.local_name)add('স্থানীয় নাম',row.local_name);
 if(table==='rivers'&&row.parent_river_id)addHtml('মূল নদী',placeCell('rivers',row.parent_river_id));
 const STATUS_TXT={vanished:L('হারিয়ে গেছে (নিমজ্জিত)','Vanished (submerged)'),proposed:L('প্রস্তাবিত','Proposed'),closed:L('বন্ধ','Closed'),suspended:L('স্থগিত','Suspended'),declared:L('ঘোষিত','Declared'),operational:L('চালু','Operational'),operational_bot:L('চালু (BOT)','Operational (BOT)'),declared_not_operational:L('ঘোষিত, চালু হয়নি','Declared, not operational'),declared_awaiting_activation:L('ঘোষিত, চালুর অপেক্ষায়','Declared, awaiting activation'),declared_reconstruction:L('ঘোষিত (পুনর্গঠনাধীন)','Declared (under reconstruction)'),declared_closed_awaiting_reopening:L('ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়','Declared, closed — awaiting reopening'),under_construction:L('নির্মাণাধীন','Under construction'),operating:L('চালু','Operating'),test_run:L('পরীক্ষামূলক চালু','Test run'),under_development:L('উন্নয়নাধীন','Under development'),planned:L('প্রস্তাবিত','Planned'),producing:L('উৎপাদন চলছে','Producing'),postponed:L('স্থগিত','Postponed'),not_started:L('শুরু হয়নি','Not started')};
 if(row.status&&row.status!=='existing'&&!row.status_bn)addHtml('অবস্থা',filterCell(table,'status',row.status,STATUS_TXT[row.status]||String(row.status).replace(/_/g,' ')));
 // Plain-language meaning of status terms (Jumman, 2026-12-26: what does
 // চালু (BOT) / ঘোষিত mean?). Plain 'declared' river ports are gazette-
 // declared and may operate, so only declared_not_operational says
 // "not yet operational" — never mislabel an operating river port.
 const STATUS_MEANING={
  operational_bot:L('BOT (Build-Operate-Transfer): বেসরকারি প্রতিষ্ঠান নির্মাণ ও পরিচালনা করে, মেয়াদ শেষে সরকারের কাছে হস্তান্তর করে।','BOT (Build-Operate-Transfer): a private operator builds and runs it, then hands it over to the government when the term ends.'),
  declared:L('সরকারি প্রজ্ঞাপনে বন্দর হিসেবে ঘোষিত।','Declared as a port by government notification.'),
  declared_not_operational:L('সরকার ঘোষণা করেছে, কিন্তু এখনো চালু হয়নি।','Declared by the government, but not yet operational.'),
  declared_awaiting_activation:L('সরকার ঘোষণা করেছে, চালু হওয়ার অপেক্ষায় আছে।','Declared by the government, awaiting activation.'),
  declared_reconstruction:L('ঘোষিত বন্দর, পুনর্গঠনের কাজ চলছে।','A declared port, currently under reconstruction.'),
  declared_closed_awaiting_reopening:L('ঘোষিত বন্দর, এখন বন্ধ — পুনরায় চালুর অপেক্ষায়।','A declared port, currently closed and awaiting reopening.'),
  under_construction:L('নির্মাণকাজ চলছে, এখনো পুরোপুরি চালু হয়নি।','Construction is ongoing; not yet fully operational.'),
  closed:L('বন্ধ করে দেওয়া হয়েছে।','Has been closed.'),
  suspended:L('কার্যক্রম স্থগিত আছে।','Operations are suspended.')};
 if(row.status&&STATUS_MEANING[row.status])add('অবস্থার অর্থ',STATUS_MEANING[row.status]);
 // Abbreviation/type meanings swept across tables (detail only).
 const TYPE_MEANING={
  cbhe:L('CBHE (Cross-Border Higher Education): বিদেশি বিশ্ববিদ্যালয়ের বাংলাদেশ ক্যাম্পাস।','CBHE (Cross-Border Higher Education): Bangladesh campus of a foreign university.'),
  domestic_prior_approval:L('অভ্যন্তরীণ বিমানবন্দর; ব্যবহারে পূর্বানুমতি লাগে।','Domestic airport; prior approval is required for use.'),
  domestic_no_service:L('অভ্যন্তরীণ বিমানবন্দর; বর্তমানে নিয়মিত সেবা নেই।','Domestic airport; no regular service at present.'),
  planned:L('প্রস্তাবিত বিমানবন্দর; মূল নির্মাণকাজ শুরু হয়নি বা বন্ধ আছে, এখনো চালু নয়।','Planned airport; main construction has not started or is stalled, not yet operational.'),
  GPO:L('GPO (General Post Office): প্রধান ডাকঘর।','GPO: General Post Office.'),
  HO:L('HO (Head Post Office): প্রধান ডাকঘর (জেলা পর্যায়ের)।','HO: Head Post Office.'),
  SO:L('SO (Sub Office): উপ-ডাকঘর।','SO: Sub Office.'),
  TSO:L('TSO (Town Sub Office): শহরের উপ-ডাকঘর।','TSO: Town Sub Office.'),
  UPO:L('UPO (Upazila Post Office): উপজেলা ডাকঘর।','UPO: Upazila Post Office.'),
  EDSO:L('EDSO (Extra Departmental Sub Office): অতিরিক্ত বিভাগীয় উপ-ডাকঘর।','EDSO: Extra Departmental Sub Office.'),
  EDBO:L('EDBO (Extra Departmental Branch Office): অতিরিক্ত বিভাগীয় শাখা ডাকঘর।','EDBO: Extra Departmental Branch Office.')};
 if(typeof row.type==='string'&&TYPE_MEANING[row.type])add('ধরনের অর্থ',TYPE_MEANING[row.type]);
 // Many-to-many rows: facts list EVERY flowing/located district and
 // upazila, including the one named in the sentence. Excluding the
 // sentence parent made the lists look incomplete and contradict the
 // sentence (Jumman, 2026-12-27).
 const allDistricts=row.district_ids||[];
 if(allDistricts.length){const ds=load('districts');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত জেলা':'অবস্থিত জেলা',allDistricts.map(id=>{const d=ds.find(x=>x.id===id);return d?`<a href="${detailPath('districts',d)}${langQ()}">${esc(isEn()?(d.name_en||d.name_bn):d.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 const allUpazilas=row.upazila_ids||[];
 if(allUpazilas.length){const us=load('upazilas');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত উপজেলা':'অবস্থিত উপজেলা',allUpazilas.map(id=>{const u=us.find(x=>x.id===id);return u?`<a href="${detailPath('upazilas',u)}${langQ()}">${esc(isEn()?(u.name_en||u.name_bn):u.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 const allDivisions=row.division_ids||[];
 if(allDivisions.length>1){const vs=load('divisions');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত বিভাগ':'অবস্থিত বিভাগ',allDivisions.map(id=>{const d=vs.find(x=>x.id===id);return d?`<a href="${detailPath('divisions',d)}${langQ()}">${esc(isEn()?(d.name_en||d.name_bn):d.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 // Spanning ports: singular union/thana/municipality in the chain hides
 // the rest (Payra spans 5 unions, Ashuganj-Bhairab 2 thanas).
 for(const [ids,tbl,label] of [[row.union_ids,'unions','অবস্থিত ইউনিয়ন'],[row.thana_ids,'thanas','অবস্থিত থানা'],[row.municipality_ids,'municipalities','অবস্থিত পৌরসভা']])
  if(Array.isArray(ids)&&ids.length>1){const rs=load(tbl);addHtml(label,ids.map(id=>{const x=rs.find(y=>y.id===id);return x?`<a href="${detailPath(tbl,x)}${langQ()}">${esc(isEn()?(x.name_en||x.name_bn):(x.name_bn||x.name_en))}</a>`:''}).filter(Boolean).join(', '));}
 addHtml('ওয়ার্ড',filterCell(table,'ward',row.ward,row.ward));add('ওয়ার্ড কোড',row.ward_code);
 if(table==='city-areas'&&cityThanaId(row))addHtml('থানা',cityThanaCell(row));
 else add('থানা',isEn()?(row.thana_en||row.thana_bn):(row.thana_bn||row.thana_en));add('থানা কোড',row.thana_code);
 addHtml('মৌজা',mauzaCell(row.mauza_en||row.mouza,row));add('মৌজা কোড',row.mauza_code);
 add('গ্রাম কোড',row.village_code);
 add('BBS কোড',row.bbs_code);
 if(row.subdomain)addHtml('ওয়েবসাইট',`<a href="https://${esc(row.subdomain)}" target="_blank" rel="noopener">${esc(row.subdomain)}</a>`);
 const locDesc=isEn()?(row.location_text_en||row.location_text):(row.location_text||row.location_text_bn);
 if(locDesc&&locDesc!==row.location_text_bn&&locDesc!==row.location_text_en)add('অবস্থান (বিবরণ)',locDesc);
 add('ঠিকানা',isEn()?(row.address_en||row.address_bn):(row.address_bn||row.address_en));
 addHtml('রেললাইন',Array.isArray(row.line_bn)||Array.isArray(row.line_en)?esc(fmtVal(isEn()?(row.line_en||row.line_bn):row.line_bn)):filterCell(table,isEn()?'line_en':'line_bn',isEn()?row.line_en:row.line_bn,isEn()?(row.line_en||row.line_bn):row.line_bn));
 add('স্টেশন কোড',row.station_code);
 if(table==='universities')add('EIIN',row.eiin||'—'); // always shown; dash when BANBEIS list has none (26 of 181)
 if(table==='education-institutions'){add('EIIN',row.eiin);addHtml('স্তর',filterCell(table,'level',row.level,row.level?(isEn()?row.level.replace(/_/g,' '):(LEVEL_BN[row.level]||row.level)):null));addHtml('পরিচালনা',filterCell(table,'management',row.management,row.management?(isEn()?row.management.replace(/_/g,' '):(MGMT_BN[row.management]||row.management)):null));addHtml('এমপিওভুক্ত',row.is_mpo==null?null:filterCell(table,'is_mpo',row.is_mpo,row.is_mpo?L('হ্যাঁ','Yes'):L('না','No')));addHtml('ডাকঘর',filterCell(table,'post_office_en',row.post_office_en,row.post_office_en));}
 if(table==='primary-schools'){add('কোড',row.code);if(row.teachers!=null)addHtml('শিক্ষক',filterCell(table,'teachers',row.teachers,bnNum(row.teachers)));if(row.students!=null)addHtml('শিক্ষার্থী',filterCell(table,'students',row.students,bnNum(row.students)));addHtml('ক্লাস্টার',filterCell(table,isEn()?'cluster_en':'cluster_bn',isEn()?row.cluster_en:row.cluster_bn,isEn()?(row.cluster_en||row.cluster_bn):(row.cluster_bn||row.cluster_en)));}
  if(table==='power-plants'){addHtml('জ্বালানি',filterCell(table,'fuel',row.fuel,isEn()?FUEL_EN[row.fuel]:FUEL_BN[row.fuel]));addHtml('মালিক/পরিচালক',filterCell(table,'owner_en',row.owner_en,row.owner_en));addHtml('মালিকানা',filterCell(table,'ownership',row.ownership,isEn()?OWN_EN[row.ownership]:OWN_BN[row.ownership]));if(row.capacity_mw!=null)add('স্থাপিত ক্ষমতা',bnNum(row.capacity_mw)+(isEn()?' MW':' মেগাওয়াট'));}
 if(table==='mouzas'){add('কোড',row.code);if(row.ward)addHtml('ওয়ার্ড',filterCell(table,'ward',row.ward,row.ward));}
 if(table==='hatbazars'){if(row.lease_value_bdt!=null)addHtml('ইজারা মূল্য',filterCell(table,'lease_value_bdt',row.lease_value_bdt,bnNum(row.lease_value_bdt)+' '+L('টাকা','BDT')));if(row.area_acres!=null)addHtml('আয়তন',filterCell(table,'area_acres',row.area_acres,bnNum(row.area_acres)+' '+L('একর','acres')));if(row.chandina_viti_count!=null)addHtml('চান্দিনা ভিটির সংখ্যা',filterCell(table,'chandina_viti_count',row.chandina_viti_count,bnNum(row.chandina_viti_count)));}
 if(table==='cantonments'&&(row.former_name_bn||row.former_name_en))add('পূর্বনাম',isEn()?(row.former_name_en||row.former_name_bn):(row.former_name_bn||row.former_name_en));
 if(table==='bank-branches'){addHtml('ব্যাংক',filterCell(table,'bank_en',row.bank_en,row.bank_en));add('ব্যাংক কোড',row.bank_code);add('শাখা কোড',row.branch_code);add('প্রধান কার্যালয়',row.is_head_office?L('হ্যাঁ','Yes'):L('না','No'));}
 if(table==='medical-colleges'&&row.seats!=null)addHtml('আসন',filterCell(table,'seats',row.seats,bnNum(row.seats)));
 if(table==='gas-fields'){if(row.discovery_year)addHtml('আবিষ্কার',filterCell(table,'discovery_year',row.discovery_year,isEn()?String(row.discovery_year):bnYear(row.discovery_year)+' সালে')); }
 if(table==='gi-products'){const reg=isEn()?row.registered_name_en:row.registered_name_bn;const prod=isEn()?row.name_en:row.name_bn;if(reg&&reg!==prod)add('নিবন্ধিত নাম',reg);if(row.registration_no!=null)add('নিবন্ধন নং',bnNum(row.registration_no));if(row.application_year)addHtml('আবেদন',filterCell(table,'application_year',row.application_year,isEn()?String(row.application_year):bnYear(row.application_year)+' সালে'));if(row.certificate_year)addHtml('সনদ',filterCell(table,'certificate_year',row.certificate_year,isEn()?String(row.certificate_year):bnYear(row.certificate_year)+' সালে'));}
 if(table==='export-processing-zones'){if(row.area_acres!=null)addHtml('আয়তন',filterCell(table,'area_acres',row.area_acres,bnNum(row.area_acres)+' '+L('একর','acres'))); }
 if(table==='weather-stations'){if(row.altitude_m!=null)addHtml('উচ্চতা (সমুদ্রপৃষ্ঠ)',filterCell(table,'altitude_m',row.altitude_m,bnNum(row.altitude_m)+' '+L('মিটার','m')));if(row.wmo_id)add('WMO কোড',String(row.wmo_id));}
 if(table==='health-facilities'){add('কোড',row.code);if(row.beds!=null)addHtml('শয্যা',filterCell(table,'beds',row.beds,bnNum(row.beds)));addHtml('সংস্থা',filterCell(table,'agency',row.agency,row.agency));addHtml('সরকারি',row.is_private==null?null:filterCell(table,'is_private',row.is_private,row.is_private?L('না','No'):L('হ্যাঁ','Yes'))); }
 if(row.train_count!=null)addHtml('ট্রেন চলাচল',filterCell(table,'train_count',row.train_count,isEn()?bnNum(row.train_count)+' trains':bnNum(row.train_count)+'টি ট্রেন'));
 const stnHtml=v=>{if(!v)return null;const id=typeof v==='object'?v.station_id:null;
   const st=id!=null?byId('railway-stations',id):null;
   const label=st?nm(st):(typeof v==='object'?v.name:v);
   return id!=null&&label?`<a href="${detailPathById('railway-stations',id)}${langQ()}">${esc(label)}</a>`:esc(label||'');};
 addHtml('আগের স্টেশন',stnHtml(row.previous_station));addHtml('পরের স্টেশন',stnHtml(row.next_station));
 if(row.opened_year)addHtml('চালু',filterCell(table,'opened_year',row.opened_year,isEn()?String(row.opened_year):bnYear(row.opened_year)+' সালে'));
 if(row.closed_year)addHtml('বন্ধ',filterCell(table,'closed_year',row.closed_year,isEn()?String(row.closed_year):bnYear(row.closed_year)+' সালে'));
 if(row.platforms!=null)addHtml('প্ল্যাটফর্ম',filterCell(table,'platforms',row.platforms,bnNum(row.platforms)));
 if(row.tracks!=null)addHtml('ট্র্যাক',filterCell(table,'tracks',row.tracks,bnNum(row.tracks)));
 if(row.parking!=null)addHtml('পার্কিং',filterCell(table,'parking',row.parking,row.parking?L('আছে','Yes'):L('নেই','No')));
 if(row.bicycle!=null)addHtml('সাইকেল সুবিধা',filterCell(table,'bicycle',row.bicycle,row.bicycle?L('আছে','Yes'):L('নেই','No')));
 if(row.disabled_access!=null)addHtml('প্রতিবন্ধী প্রবেশাধিকার',filterCell(table,'disabled_access',row.disabled_access,row.disabled_access?L('আছে','Yes'):L('নেই','No')));
 add('IATA কোড',row.iata);add('ICAO কোড',row.icao);
 const OPERATOR_BN={'Civil Aviation Authority of Bangladesh':'বেসামরিক বিমান চলাচল কর্তৃপক্ষ','Civil Aviation Authority, Bangladesh':'বেসামরিক বিমান চলাচল কর্তৃপক্ষ','Bangladesh Air Force':'বাংলাদেশ বিমান বাহিনী'};
 if(row.operator_en)addHtml('পরিচালক',filterCell(table,'operator_en',row.operator_en,isEn()?(row.operator_en==='Civil Aviation Authority, Bangladesh'?'Civil Aviation Authority of Bangladesh':row.operator_en):(OPERATOR_BN[row.operator_en]||row.operator_en)));
 if(row.runway){const rw=row.runway;
   if(typeof rw==='string')add('রানওয়ে',rw);
   else{const surfBn={Asphalt:'অ্যাসফল্ট',Concrete:'কংক্রিট',Grass:'ঘাস'};
     const surf=rw.surface?String(rw.surface).split('/').map(x=>isEn()?x.trim():(surfBn[x.trim()]||x.trim())).join('/'):'';
     const parts=[];
     if(rw.designation)parts.push(rw.designation);
     if(rw.length_m!=null)parts.push(bnNum(rw.length_m)+' '+L('মিটার','metres')+(rw.length_ft!=null?' ('+bnNum(rw.length_ft)+' '+L('ফুট','feet')+')':''));
     else if(rw.length_ft!=null)parts.push(bnNum(rw.length_ft)+' '+L('ফুট','feet'));
     if(surf)parts.push(surf);
     if(rw.planned)parts.push(L('পরিকল্পিত','Planned'));
     add('রানওয়ে',parts.join(' · '));}}
 if(row.elevation_m!=null)addHtml('উচ্চতা (সমুদ্রপৃষ্ঠ)',filterCell(table,'elevation_m',row.elevation_m,bnNum(row.elevation_m)+' '+L('মিটার','m')));
 add('ঘোষণার তারিখ',row.declared_date?(isEn()?row.declared_date:bnYear(row.declared_date)):null);
 const AUTHORITY_BN={'Bangladesh Inland Water Transport Authority (BIWTA)':'বাংলাদেশ অভ্যন্তরীণ নৌপরিবহন কর্তৃপক্ষ (বিআইডব্লিউটিএ)','Bangladesh Land Port Authority (BLPA)':'বাংলাদেশ স্থলবন্দর কর্তৃপক্ষ','Chattogram Port Authority':'চট্টগ্রাম বন্দর কর্তৃপক্ষ','Mongla Port Authority':'মোংলা বন্দর কর্তৃপক্ষ','Payra Port Authority':'পায়রা বন্দর কর্তৃপক্ষ','Chattogram Port Authority / BIWTA (inland container terminal)':'চট্টগ্রাম বন্দর কর্তৃপক্ষ / বাংলাদেশ অভ্যন্তরীণ নৌপরিবহন কর্তৃপক্ষ (অভ্যন্তরীণ কন্টেইনার টার্মিনাল)'};
 if(row.authority)addHtml('কর্তৃপক্ষ',filterCell(table,'authority',row.authority,isEn()?row.authority:(AUTHORITY_BN[row.authority]||row.authority)));
 if(Array.isArray(row.river_ids)&&row.river_ids.length){const rs=load('rivers');addHtml('নদী',row.river_ids.map(id=>{const x=rs.find(y=>y.id===id);return x?`<a href="${detailPath('rivers',x)}${langQ()}">${esc(isEn()?(x.name_en||x.name_bn):(x.name_bn||x.name_en))}</a>`:''}).filter(Boolean).join(', '));}
 const STATUS_BN_EN={'সক্রিয়':'Active','চালু':'Operational','সচল':'Active','নিস্ক্রিয়':'Inactive','পুনঃনির্মানধীন':'Under reconstruction','পুনঃনির্মাণ':'Under reconstruction','আন্তঃনগর চালু নাই':'No intercity service','কার্যকর':'Operational','চলমান':'Operational','সক্রিয় নয়':'Not active','নির্মাণাধীন':'Under construction','খোলা':'Open','তৃতীয় শ্রেণি':'Third class','সাময়িক বন্ধ':'Temporarily closed','শুরু হতে যাচ্ছে':'About to start','বন্ধ':'Closed','টার্মিনাল':'Terminal','ফ্ল্যাগ স্টেশন':'Flag station'};
 if(row.status_bn)addHtml('অবস্থা',filterCell(table,'status_bn',row.status_bn,isEn()?(STATUS_BN_EN[row.status_bn]||row.status_bn):({'নিস্ক্রিয়':'নিষ্ক্রিয়','পুনঃনির্মানধীন':'পুনর্নির্মাণাধীন','পুনঃনির্মাণ':'পুনর্নির্মাণ','আন্তঃনগর চালু নাই':'আন্তঃনগর চালু নেই'}[row.status_bn]||row.status_bn)));
 add('তারিখ',row.date);
 add('দাগ নম্বর',row.dag_no);add('খতিয়ান নম্বর',row.khatian_no);
 // Child numeric aggregates (all parents, 2026-12-28): sums of the
 // listed children under this parent, from SQLite aggregates.
 {const sums=dataStore.aggregateSums(table,row.id);
  if(sums){
   const AGG=[['primary_teachers','সরকারি প্রাথমিক বিদ্যালয়ের শিক্ষক (মোট)','Govt. primary school teachers (total)','জন',''],
    ['primary_students','সরকারি প্রাথমিক বিদ্যালয়ের শিক্ষার্থী (মোট)','Govt. primary school students (total)','জন',''],
    ['health_beds','স্বাস্থ্য প্রতিষ্ঠানের শয্যা (মোট)','Health facility beds (total)','টি',''],
    ['medical_seats','মেডিকেল কলেজের আসন (মোট)','Medical college seats (total)','টি',''],
    ['power_capacity_mw','বিদ্যুৎকেন্দ্রের স্থাপিত ক্ষমতা (মোট)','Power plant installed capacity (total)','মেগাওয়াট',' MW'],
    ['epz_area_acres','রপ্তানি প্রক্রিয়াকরণ অঞ্চলের আয়তন (মোট)','EPZ area (total)','একর',' acres'],
    ['haor_area_ha','হাওরের আয়তন (মোট)','Haor area (total)','হেক্টর',' hectares'],
    ['bil_area_ha','বিলের আয়তন (মোট)','Bil area (total)','হেক্টর',' hectares'],
    ['forest_area_ha','বনের আয়তন (মোট)','Forest area (total)','হেক্টর',' hectares'],
    ['island_area_ha','দ্বীপের আয়তন (মোট)','Island area (total)','হেক্টর',' hectares'],
    ['char_area_ha','চরের আয়তন (মোট)','Char area (total)','হেক্টর',' hectares'],
    ['distributary_length_km','শাখা নদীর মোট দৈর্ঘ্য','Total distributary length','কিলোমিটার',' km'],
    ['hatbazar_chandina_viti','হাটবাজারের চান্দিনা ভিটির সংখ্যা (মোট)','Hatbazar chandina viti count (total)','টি',''],
    ['hatbazar_area_acres','হাটবাজারের আয়তন (মোট)','Hatbazar area (total)','একর',' acres']];
   for(const [k,bn,en,unitBn,unitEn] of AGG)
    if(sums[k]!=null)items.push([isEn()?en:bn,bnNum(sums[k])+(isEn()?unitEn:' '+unitBn)]);}}
 if(extraCounts)for(const [label,count] of extraCounts)if(count!=null)items.push([label,typeof count==='string'?count:(isEn()?bnNum(count):bnNum(count)+'টি')]);
 let html='';
 if(items.length)html+=sectionHead(sentenceHtml||'','detail-facts','detail')+'<div class="table-wrap" id="detail-facts" tabindex="0"><table class="data-table facts-table"><tbody>'+items.map(([k,v])=>`<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`).join('')+'</tbody></table></div>';
 if(!items.length&&sentenceHtml)html=sentenceHtml+html;
 const desc=isEn()?(row.description_en||row.description||row.description_bn):(row.description_bn||row.description||row.description_en); if(desc)html+=`<h3>${L('বিবরণ','Description')}</h3><p>${esc(desc)}</p>`;
 return html;
}
const EN_LABELS={skipMain:'Skip to main content',title:'Bangladesh Geo',eyebrow:'Open Data · উন্মুক্ত তথ্য',
 heroTitle:'Every village of Bangladesh, in one place',
 heroSub:'From division to village — complete administrative information with population, households and location. Plus nature and travel.',
 search:'Search',browse:'Divisions',adminGroup:'Administration',natureGroup:'Nature & Water',placesGroup:'Places & Services',transportGroup:'Transport',eduHealthGroup:'Education & Health',economyGroup:'Economy & Resources',analysisTab:'Analysis',specialTab:'Special Units',city:'City Corporations',
 municipality:'Municipalities',massgraves:'Killing Fields & Mass Graves',postcodesTab:'Post Offices & Postcodes',
 thanasTab:'Thanas',postOfficesTab:'Post Offices',touristTab:'Tourist Places',touristTitle:'Tourist Places',massgravesTitle:'Killing Fields & Mass Graves',
 postcodesTitle:'Postcodes',thanasTitle:'Thanas (Police Stations)',postOfficesTitle:'Post Offices',
 riversTab:'Rivers',haorsTab:'Haors',bilsTab:'Bils',islandsTab:'Islands',charsTab:'Chars',hillsTab:'Hills',waterfallsTab:'Waterfalls',forestsTab:'Forests & National Parks',railwayStationsTab:'Railway Stations',airportsTab:'Airports',portsTab:'River Ports',universitiesTab:'Universities',healthFacilitiesTab:'Health Facilities',educationInstitutionsTab:'Education Institutions',primarySchoolsTab:'Govt. Primary Schools',medicalCollegesTab:'Medical Colleges',gasFieldsTab:'Gas Fields',bankBranchesTab:'Bank Branches',giProductsTab:'GI Products',epzTab:'Export Processing Zones',weatherStationsTab:'Weather Stations',cantonmentsTab:'Cantonments',mouzasTab:'Mouzas',powerPlantsTab:'Power Plants',hatbazarsTab:'Hatbazars',fireStationsTab:'Fire Stations',busTerminalsTab:'Bus Terminals',
 'special-units':'Special Units',loadMore:'Load more',footer:'Sources',
 districts:'Districts',upazilas:'Upazilas',unions:'Unions',villages:'Villages',
 cityAreas:'City Areas',muniAreas:'Municipality Areas',
 footMission:'Open data of Bangladesh, from division to village.',
 footQuick:'Quick Links',footHome:'Home',footSitemap:'Sitemap',footLists:'Lists',
 footTrust:'Trust & Legal',footPrivacy:'Privacy',footTerms:'Terms',
 footDisclaimer:'Disclaimer',footEditorial:'Editorial Policy',
 footContact:'Contact',footIssues:'Report an error',
 footNotGovt:'This is not a government website and has no affiliation with the government.',
 footCopyright:'© 2026 Bangladesh Geo — Sharif Uddin Jumman (Jummania)',
 lastUpdated:'Last updated: 31 December 2026'};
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
 const langHref=currentPath+(lp.toString()?'?'+lp.toString():'')+'#main';
 html=html.replace(/<a id="langToggle"[^>]*>[^<]*<\/a>/,
   `<a id="langToggle" class="lang-btn" href="${esc(langHref)}" hreflang="${en?'bn':'en'}">${en?'বাংলা':'EN'}</a>`);
 if(en){
   html=html.replace(/data-i18n="([^"]+)">[^<]*/g,(m,k)=>EN_LABELS[k]?`data-i18n="${k}">${esc(EN_LABELS[k])}`:m);
   html=html.replace(/data-i18n-ph="([^"]+)" placeholder="[^"]*" aria-label="[^"]*"/g,(m,k)=>EN_PH[k]?`data-i18n-ph="${k}" placeholder="${esc(EN_PH[k])}" aria-label="${esc(EN_PH[k])}"`:m);
   html=html.split('aria-label="বন্ধ করুন"').join('aria-label="Close"');
   html=html.replace('aria-label="বিস্তারিত"','aria-label="Details"');
   html=html.replace('aria-label="তথ্যের বিভাগ"','aria-label="Data sections"');
   html=html.replace('aria-label="দ্রুত লিংক"','aria-label="Quick links"');
   html=html.replace('aria-label="তালিকা"','aria-label="Lists"');
   html=html.replace('aria-label="বিশ্বাস ও যোগাযোগ"','aria-label="Trust and contact"');
   html=html.replace(/<p class="hero-note">[\s\S]*?<\/p>/,
     '<p class="hero-note">Listed with us so far: 90,049 villages, 1,415 rivers, 2,248 tourist places, 9,788 post offices and many more lists. API: <a href="/api">/api</a> · <a href="/api/search?q=Talshahar">Search Talshahar</a></p>');
   html=html.split('<small class="brand-alt">Bangladesh Geo</small>').join('<small class="brand-alt">বাংলাদেশ জিও</small>');
   html=html.split('<span class="brand-alt">Bangladesh Geo</span>').join('<span class="brand-alt">বাংলাদেশ জিও</span>');
   html=html.replace('<form id="searchForm" class="searchbox" autocomplete="off" method="get" action="/search#results">',
     '<form id="searchForm" class="searchbox" autocomplete="off" method="get" action="/search#results"><input type="hidden" name="lang" value="en">');
   html=html.replace(/<a class="(tab|tab-sub)( active)?" data-tab="([^"]+)" href="([^"]+)"/g,
     (m,c,a,n,h)=>{const [hp,hh]=h.split('#');return `<a class="${c}${a||''}" data-tab="${n}" href="${hp}?lang=en${hh?'#'+hh:''}"`;});
   html=html.replace('<a class="brand" href="/" id="brandHome">','<a class="brand" href="/?lang=en" id="brandHome">');
   // Footer internal links keep English; /api and /sitemap.xml stay plain.
   html=html.replace(/<footer>[\s\S]*?<\/footer>/,f=>f.replace(/href="\/(?!api"|sitemap\.xml")([^"]*)"/g,
     (m,p)=>{const [pp,ph]=p.split('#');return 'href="/'+pp+'?lang=en'+(ph?'#'+ph:'')+'"';}));
   const statEn=[['8','Divisions'],['64','Districts'],['503','Upazilas'],['4,582','Unions'],['90,049','Villages'],['13','City Corporations'],['325','Municipalities'],['3,058','Killing Fields & Mass Graves'],['1,404','Postcodes'],['639','Thanas'],['9,788','Post Offices'],['2,248','Tourist Places'],['1,415','Rivers'],['313','Haors'],['2,844','Bils'],['108','Islands'],['81','Chars'],['35','Hills'],['40','Waterfalls'],['53','Forests & National Parks'],['571','Railway Stations'],['15','Airports'],['84','River Ports'],['181','Universities']];
   html=html.replace(/<div id="stats"[^>]*>[\s\S]*?<\/div>\s*<p class="hero-note">/,
     '<div id="stats" class="stats">'
     +statEn.map(([n,l])=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('')
     +'</div>\n    <p class="hero-note">');
 }
 // JS-off tab selected state follows the route, not always browse.
 const activeTab=meta.tab===undefined?'browse':meta.tab;
 const TAB_GROUP={browse:'admin',districts:'admin',upazilas:'admin',unions:'admin',villages:'admin',city:'admin','city-areas':'admin',municipality:'admin','municipality-areas':'admin',thanas:'admin',special:'admin',
  rivers:'nature',haors:'nature',bils:'nature',islands:'nature',chars:'nature',hills:'nature',waterfalls:'nature',forests:'nature','weather-stations':'nature',
  'railway-stations':'transport',airports:'transport',ports:'transport',
  universities:'eduhealth','education-institutions':'eduhealth','primary-schools':'eduhealth','medical-colleges':'eduhealth','health-facilities':'eduhealth',
  mouzas:'admin',tourist:'places',postcodes:'places',massgraves:'places',cantonments:'places','fire-stations':'places','bus-terminals':'transport',
  'gi-products':'economy','export-processing-zones':'economy','gas-fields':'economy','bank-branches':'economy','power-plants':'economy',hatbazars:'economy'};
 const activeGroup=TAB_GROUP[activeTab];
 html=html.replace(/<summary class="tab( active)?" data-group="([^"]+)"/g,
   (m,_,g)=>`<summary class="tab${g===activeGroup?' active':''}" data-group="${g}"`);
 html=html.replace(/<a class="(tab|tab-sub)( active)?" data-tab="([^"]+)"/g,
   (m,c,_,name)=>`<a class="${c}${name===activeTab?' active':''}"${name===activeTab?' aria-current="page"':''} data-tab="${name}"`);
 const rep=(re,val)=>{html=html.replace(re,val);};
 // hreflang pair: bn canonical as given, en variant is same URL + lang=en.
 // EN pages self-canonicalise to the en URL (not the bn one), og:locale swaps.
 const canonEn=meta.canonical+(meta.canonical.includes('?')?'&':'?')+'lang=en';
 const canonSelf=en?canonEn:meta.canonical;
 rep(/<title>[^<]*<\/title>/,`<title>${esc(meta.title)}</title>`);
 rep(/(<meta name="description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 rep(/(<link rel="canonical" href=")[^"]*(")/,`$1${esc(canonSelf)}$2`);
 rep(/(<meta property="og:title" content=")[^"]*(")/,`$1${esc(meta.title)}$2`);
 rep(/(<meta property="og:description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 rep(/(<meta property="og:url" content=")[^"]*(")/,`$1${esc(canonSelf)}$2`);
 if(en){rep(/(<meta property="og:locale" content=")[^"]*(")/,'$1en_US$2');
   rep(/(<meta property="og:locale:alternate" content=")[^"]*(")/,'$1bn_BD$2');}
 if(!meta.noindex)html=html.replace('</head>',
   `<link rel="alternate" hreflang="bn" href="${esc(meta.canonical)}">\n`
   +`<link rel="alternate" hreflang="en" href="${esc(canonEn)}">\n`
   +`<link rel="alternate" hreflang="x-default" href="${esc(meta.canonical)}">\n</head>`);
 rep(/(<meta name="twitter:title" content=")[^"]*(")/,`$1${esc(meta.title)}$2`);
 rep(/(<meta name="twitter:description" content=")[^"]*(")/,`$1${esc(meta.description)}$2`);
 if(meta.noindex)rep(/(<meta name="robots" content=")[^"]*(")/,'$1noindex,follow$2');
 if(meta.jsonld)html=html.replace('</head>',
   `<script type="application/ld+json">${JSON.stringify(meta.jsonld).replace(/</g,'\\u003c')}</script>\n</head>`);
 html=html.replace(/<!--home-table-start-->[\s\S]*?<!--home-table-end-->/,'');
 html=html.replace(/<p class="last-updated"[^>]*>[^<]*<\/p>/,
   `<p class="last-updated" data-i18n="lastUpdated">${esc(lastUpdatedText())}</p>`);
 html=html.replace(/<p class="build-version">[^<]*<\/p>/,
   `<p class="build-version">${versionHtml()}</p>`);
 if(prerender)html=html.replace('</main>',prerender+'\n</main>');
 return {html,status:status||200};
}
function pageInfo(q,total,pageParam){
 // 10 per page by default; ?perPage= adjusts it, minimum 5, maximum 100.
 const ppParsed=parseInt(q.perPage,10);
 const perPage=Number.isNaN(ppParsed)?10:Math.min(100,Math.max(5,ppParsed)); // perPage=0 clamps to 5, same as API
 const totalPages=Math.max(1,Math.ceil(total/perPage));
 const page=Math.min(totalPages,Math.max(1,parseInt(q[pageParam||'page'],10)||1));
 return {page,perPage,totalPages,offset:(page-1)*perPage};
}
// JSON API link mirrors the current list state (filter/sort/page/q),
// so it opens the same rows the page shows — not the bare table.
// data-api-* lets app.js refresh it after a JS-on fragment swap.
function apiLink(table,params,label){
 const u=new URLSearchParams();
 for(const [k,v] of Object.entries(params||{}))if(v!==undefined&&v!==null&&v!=='')u.set(k,v);
 const filters=TABLES[table]?[...TABLES[table].filters,...rangeParams(table)]:[];
 return `<a href="${esc('/api/'+table+(u.toString()?'?'+u.toString():''))}" data-api-table="${table}" data-api-filters="${filters.join(',')}">${esc(label||'JSON API')}</a>`;
}
function pagerHtml(basePath,params,pg,pageParam,anchor){
 if(pg.totalPages<=1)return ''; // one page: no disabled buttons to click
 const pp=pageParam||'page';
 const href=p=>{const u=new URLSearchParams(params);
   if(p>1)u.set(pp,p);else u.delete(pp);
   if(pg.perPage!==10)u.set('perPage',pg.perPage);else u.delete('perPage');
   const s=u.toString();return basePath+(s?'?'+s:'')+(anchor?'#'+anchor:'');};
 const prevLabel=L('পূর্ববর্তী','Previous'),nextLabel=L('পরবর্তী','Next');
 const prev=pg.page>1?`<a href="${esc(href(pg.page-1))}" rel="prev">${prevLabel}</a>`:`<span aria-disabled="true">${prevLabel}</span>`;
 const next=pg.page<pg.totalPages?`<a href="${esc(href(pg.page+1))}" rel="next">${nextLabel}</a>`:`<span aria-disabled="true">${nextLabel}</span>`;
 return `<nav class="pager" aria-label="${L('পৃষ্ঠা','Page')}">${prev} <span>${L('পৃষ্ঠা','Page')} ${bnNum(pg.page)} / ${bnNum(pg.totalPages)}</span> ${next}</nav>`;
}
// Dynamic table columns: no generic "তথ্য" column — each table shows the
// fields it actually has, under their own names (মৌজা, গঠিত বছর, ওয়ার্ড…).
const TYPE_BN={river_station:'নদী',land_cum_river:'স্থল-কাম-নদী',modern:'মডার্ন',epz_station:'ইপিজেড',satellite:'স্যাটেলাইট',mini:'মিনি',temporary:'অস্থায়ী',archaeological_site:'প্রত্নতাত্ত্বিক স্থান',ancient_city:'প্রাচীন নগরী',fort:'দুর্গ ও কেল্লা',museum:'জাদুঘর',zamindar_house:'জমিদারবাড়ি',rajbari:'রাজবাড়ি',memorial:'স্মৃতিসৌধ',sculpture:'ভাস্কর্য',mosque:'মসজিদ',temple:'মন্দির',church:'গির্জা ও প্যাগোডা',shrine:'মাজার ও সমাধি',monastery:'মঠ ও আশ্রম',house:'বাড়ি ও ভবন',education:'শিক্ষাপ্রতিষ্ঠান',beach:'সমুদ্র সৈকত',waterfall:'ঝরনা',hill:'পাহাড় ও ভ্যালি',cave:'গুহা ও সুড়ঙ্গ',forest:'বন ও অভয়ারণ্য',tea_garden:'চা বাগান',park:'পার্ক ও উদ্যান',zoo:'চিড়িয়াখানা',resort:'রিসোর্ট ও হোটেল',lake:'লেক, দীঘি ও পুকুর',haor_bil:'হাওর ও বিল',river:'নদী ও খাল',island:'দ্বীপ ও চর',bridge:'সেতু ও বাঁধ',ghat:'ঘাট',market:'হাটবাজার',village:'গ্রাম ও পল্লী',fair:'মেলা',theatre:'থিয়েটার',stadium:'স্টেডিয়াম ও মাঠ',tree:'গাছ',transport:'বন্দর ও স্টেশন',government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',
 torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',
 forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',cbhe:'সিবিএইচই',planned:'প্রস্তাবিত', epz:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল', economic_zone:'অর্থনৈতিক অঞ্চল',school:'স্কুল',college:'কলেজ',school_college:'স্কুল ও কলেজ',madrasa:'মাদ্রাসা',technical:'কারিগরি',professional:'প্রফেশনাল',public_university:'সরকারি বিশ্ববিদ্যালয়',private_university:'বেসরকারি বিশ্ববিদ্যালয়'};
const LEVEL_BN={secondary:'মাধ্যমিক',dakhil:'দাখিল',higher_secondary:'উচ্চ মাধ্যমিক',junior_secondary:'নিম্ন মাধ্যমিক',alim:'আলিম',fazil:'ফাজিল',degree_pass:'ডিগ্রি (পাস)',h_s_c_b_m_t:'HSC (বিএমটি)',degree_honors:'ডিগ্রি (অনার্স)',govt_primary_pre_to_eight:'সরকারি প্রাথমিক (প্রাক-অষ্টম)',diploma:'ডিপ্লোমা',s_s_c_vocational:'SSC (ভোকেশনাল)',masters:'মাস্টার্স',kamil:'কামিল',national_skillfull_basic_360:'জাতীয় দক্ষতামান বেসিক ৩৬০',national_skilful_basic_trade:'জাতীয় দক্ষতামান বেসিক ট্রেড',h_s_c_vocational_independent:'HSC (ভোকেশনাল, স্বতন্ত্র)',h_s_c_b_m_independent:'HSC (বিএম, স্বতন্ত্র)',s_s_c_vocational_independent:'SSC (ভোকেশনাল, স্বতন্ত্র)',polytechnic_institute:'পলিটেকনিক ইনস্টিটিউট',technical_school_and_college:'টেকনিক্যাল স্কুল ও কলেজ',one_year_certificate:'এক বছর মেয়াদি সার্টিফিকেট',nurshing_college:'নার্সিং কলেজ',nursing_training_institute:'নার্সিং প্রশিক্ষণ ইনস্টিটিউট',textile_institute:'টেক্সটাইল ইনস্টিটিউট',textile_technology_college:'টেক্সটাইল প্রযুক্তি কলেজ',institute_of_technology:'প্রযুক্তি ইনস্টিটিউট',institute_of_health_technology:'স্বাস্থ্য প্রযুক্তি ইনস্টিটিউট',agriculture_diploma:'কৃষি ডিপ্লোমা',agriculture_training_institute:'কৃষি প্রশিক্ষণ ইনস্টিটিউট',fazil_pass:'ফাজিল (পাস)',law_college:'আইন কলেজ',unani_and_auvedic_college:'ইউনানী ও আয়ুর্বেদিক কলেজ',homeopathic_college:'হোমিওপ্যাথিক কলেজ',diploma_in_commerce:'ডিপ্লোমা ইন কমার্স',art_college:'চারুকলা কলেজ',vtti:'ভোকেশনাল টিচার্স ট্রেনিং ইনস্টিটিউট',technical_training_center:'কারিগরি প্রশিক্ষণ কেন্দ্র',library_and_information_science:'গ্রন্থাগার ও তথ্য বিজ্ঞান',other:'অন্যান্য'};
const MGMT_BN={government:'সরকারি',non_government:'বেসরকারি',autonomous:'স্বায়ত্তশাসিত',cristian_missionary:'খ্রিস্টান মিশনারি',local_government:'স্থানীয় সরকার',cantonment_board:'ক্যান্টনমেন্ট বোর্ড',ngo:'এনজিও',other:'অন্যান্য'};
const TYPE_EN={river_station:'River',land_cum_river:'Land-cum-river',modern:'Modern',epz_station:'EPZ',satellite:'Satellite',mini:'Mini',temporary:'Temporary',archaeological_site:'Archaeological site',ancient_city:'Ancient city',fort:'Fort',museum:'Museum',zamindar_house:'Zamindar house',rajbari:'Rajbari',memorial:'Memorial',sculpture:'Sculpture',mosque:'Mosque',temple:'Temple',church:'Church & pagoda',shrine:'Shrine & tomb',monastery:'Monastery & ashram',house:'House & building',education:'Educational institution',beach:'Sea beach',waterfall:'Waterfall',hill:'Hill & valley',cave:'Cave & tunnel',forest:'Forest & sanctuary',tea_garden:'Tea garden',park:'Park & garden',zoo:'Zoo',resort:'Resort & hotel',lake:'Lake & pond',haor_bil:'Haor & bil',river:'River & canal',island:'Island & char',bridge:'Bridge & dam',ghat:'Ghat',market:'Market',village:'Village',fair:'Fair',theatre:'Theatre',stadium:'Stadium & field',tree:'Tree',transport:'Port & station',government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',boddhobhumi:'Killing field',forest:'Forest',torture_centre:'Torture centre',genocide_site:'Genocide site',epz:'Export processing zone',economic_zone:'Economic zone',school:'School',college:'College',school_college:'School & College',madrasa:'Madrasa',technical:'Technical',professional:'Professional',public_university:'Public University',private_university:'Private University'};
const typeLabel=row=>isEn()
 ?((Array.isArray(row.type)?row.type.map(t=>TYPE_EN[t]||String(t).replace(/_/g,' ')).join(', ')
   :(row.type?(TYPE_EN[row.type]||String(row.type).replace(/_/g,' ')):({'মেট্রোপলিটন থানা':'Metropolitan thana','নন-মেট্রোপলিটন থানা':'Non-metropolitan thana'}[row.type_bn]||null)))||null)
 :(row.type_bn||(Array.isArray(row.type)
 ?row.type.map(t=>TYPE_BN[t]||t).join(', '):(TYPE_BN[row.type]||row.type))||null);
const placeCell=(table,id)=>{const r=byId(table,id);
 return r?`<a href="${detailPath(table,r)}${langQ()}">${esc(nm(r))}</a>`:null;};
const textCell=v=>v?esc(v):null;
// River source/outfall mouths are place text; when the text is exactly
// one river's Bengali name it links to that river (source 450/1,379,
// outfall 671/1,382 — clickable audit 2026-12-28). Ambiguous or
// descriptive mouths (নিম্নাঞ্চল, parenthetical) stay plain text.
let riverNameMap=null;
function mouthCell(v,selfId,field){
 if(!v)return null;
 if(!riverNameMap){riverNameMap=new Map();const counts={};
  for(const r of load('rivers')){if(!r.name_bn)continue;const k=r.name_bn.trim();
   counts[k]=(counts[k]||0)+1;riverNameMap.set(k,r.id);}
  for(const k of Object.keys(counts))if(counts[k]>1)riverNameMap.delete(k);}
 const id=riverNameMap.get(String(v).trim());
 return id&&id!==selfId?placeCell('rivers',id):(field?filterCell('rivers',field,v,v):textCell(v));
}
// Type/status values link to the same list filtered by that value,
// where the table supports the filter (clickable audit 2026-12-28).
const filterCell=(table,field,value,label)=>{
 if(value==null||label==null)return null;
 if(!TABLES[table]||!TABLES[table].filters.includes(field))return textCell(label);
 return `<a href="/${table}?${field}=${encodeURIComponent(value)}${isEn()?'&lang=en':''}#table-main">${esc(label)}</a>`;};
// Filter-chip counts (Jumman, 2026-12-29, plain221): a chip count
// must equal the list its click opens. Chip hrefs keep every other
// active filter (type+tag, parent, q, ranges), so counts are
// contextual: rows matching all OTHER filters, split by this
// field. Before, counts were over the whole list — স্মৃতিসৌধ said
// (৩৪) while ?type=memorial&tag=heritage_structure listed ১.
function chipBase(table,params,exclude){
 let rows=load(TABLES[table].file);
 const ranges={};
 for(const [k,v] of Object.entries(params||{})){
  if(k===exclude||k==='q'||k==='sort'||k==='order'||k==='lang')continue;
  if(TABLES[table].filters.includes(k))rows=applyFilter(rows,k,v,table);
  else if(rangeParams(table).includes(k))ranges[k]=v;
 }
 rows=applyRanges(table,rows,ranges);
 return qFilter(rows,params&&params.q,table);
}
// ?type=স্মৃতিসৌধ / Memorial / memorial all filter the same rows
// (category labels), so the active chip is matched canonically.
const canonChip=(value,keys,labels)=>{
 if(!value)return null;
 const term=String(value).normalize('NFC').trim().toLowerCase();
 const ft=foldTerm(term);
 return keys.find(k=>[k,k.replace(/_/g,' '),...labels(k)]
  .some(v=>v&&String(v).normalize('NFC').trim().toLowerCase()===term
   ||(ft&&v&&foldBn(String(v).normalize('NFC').trim().toLowerCase())===ft)))||value;};
// Select-dropdown filters (Jumman, 2026-12-29, plain226): even
// inside the plain221 <details> dropdown, 38 ধরন chips + বিশেষ +
// জল lines were a wall of text that spoiled the UI. Now one native
// <select> per filter — one line on the page, the list opens on
// click. A plain GET form, so JS off works (দেখুন button); JS on,
// changing a select submits at once (requestSubmit, so app.js SPA
// handling still runs). Tourist ধরন options are the merged groups
// in lib/tourist-type.js (small types in অন্যান্য, untyped rows in
// ধরন নেই); বিশেষ and জল share ?tag=, so they are one select with
// two optgroups. Counts stay contextual (chipBase): an option's
// count is the list choosing it opens, other filters kept.
// Zero-count options are hidden except the active one.
const filterForm=(action,params,exclude,inner)=>{
 const hidden=Object.entries(params||{})
  .filter(([k])=>!exclude.includes(k)&&k!=='page'&&k!=='lang')
  .map(([k,v])=>`<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
  +(isEn()?'<input type="hidden" name="lang" value="en">':'');
 return `<form class="filter-select" method="get" action="${action}#table-main">${hidden}${inner}`
  +`<button type="submit">${L('দেখুন','Show')}</button></form>`;};
const filterSelect=(name,label,options)=>`<label>${esc(label)} `
 +`<select name="${name}" onchange="this.form.requestSubmit()">${options}</select></label>`;
const filterOption=(value,label,n,selected)=>
 `<option value="${esc(value||'')}"${selected?' selected':''}>${esc(label)} (${bnNum(n)})</option>`;
function touristFilter(params,active,activeTag){
 const typeBase=chipBase('tourist-places',params,'type');
 const tagBase=chipBase('tourist-places',params,'tag');
 const counts={},tagCounts={};
 for(const r of typeBase){const g=touristType.groupOf(r.type);
  counts[g]=(counts[g]||0)+1;}
 for(const r of tagBase)for(const t of r.tags||[])tagCounts[t]=(tagCounts[t]||0)+1;
 // Active ধরন may be a group (new select), one fine type (old
 // link / ধরন column cell — kept as its own selected option so
 // submitting the form never silently widens it to the group),
 // or an unknown value (0 rows; shown as-is, never as সব).
 const activeGroup=active?touristGroupKey(active):null;
 const activeFine=active&&!activeGroup
  ?canonChip(active,touristType.ORDER,t=>touristType.LABELS[t]||[]):null;
 const fineKnown=activeFine&&touristType.ORDER.includes(activeFine);
 activeTag=canonChip(activeTag,[...touristType.TAG_ORDER,...touristType.WATER_ORDER],
  t=>touristType.TAG_LABELS[t]||[]);
 const typeOptions=[filterOption('',L('সব','All'),typeBase.length,!active)]
  .concat(touristType.GROUPS
   .filter(([key])=>(counts[key]||0)>0||key===activeGroup)
   .map(([key,bn,en])=>filterOption(key,isEn()?en:bn,counts[key]||0,key===activeGroup)))
  .concat(fineKnown?[filterOption(activeFine,
    isEn()?touristType.LABELS[activeFine][1]:touristType.LABELS[activeFine][0],
    typeBase.filter(r=>r.type===activeFine).length,true)]:[])
  .concat(active&&!activeGroup&&!fineKnown
   ?[filterOption(active,active,0,true)]:[])
  .join('');
 const tagGroup=(label,order)=>{
  const opts=order.filter(t=>(tagCounts[t]||0)>0||t===activeTag)
   .map(t=>filterOption(t,isEn()?touristType.TAG_LABELS[t][1]:touristType.TAG_LABELS[t][0],
     tagCounts[t]||0,t===activeTag)).join('');
  return opts?`<optgroup label="${esc(label)}">${opts}</optgroup>`:'';};
 const tagOptions=filterOption('',L('সব','All'),tagBase.length,!activeTag)
  +tagGroup(L('বিশেষ','Special'),touristType.TAG_ORDER)
  +tagGroup(L('জল','Water'),touristType.WATER_ORDER);
 return filterForm('/tourist-places',params,['type','tag'],
  filterSelect('type',L('ধরন','Type'),typeOptions)
  +filterSelect('tag',L('বিশেষ ও জল','Special & water'),tagOptions));
}
// Forest type filter (plain207 chips, plain226 select): জাতীয়
// উদ্যান, বন্যপ্রাণী অভয়ারণ্য, ইকোপার্ক… already had a stored type
// and ?type= filter. সংরক্ষিত বন has no row in this list (0) — the
// source note says so; সুন্দরবন (রিজার্ভ ফরেস্ট) sits in special
// units, not here. Counts contextual (chipBase).
const FOREST_ORDER=['national_park','wildlife_sanctuary','ecopark',
 'safari_park','other'];
function forestFilter(params,active){
 const base=chipBase('forests',params,'type'),counts={};
 for(const r of base)if(r.type)counts[r.type]=(counts[r.type]||0)+1;
 active=canonChip(active,FOREST_ORDER,t=>[TYPE_BN[t],TYPE_EN[t]]);
 const options=[filterOption('',L('সব','All'),base.length,!active)]
  .concat(FOREST_ORDER.filter(t=>(counts[t]||0)>0||t===active)
   .map(t=>filterOption(t,isEn()?TYPE_EN[t]:TYPE_BN[t],counts[t]||0,t===active)))
  .join('');
 return filterForm('/forests',params,['type'],
  filterSelect('type',L('ধরন','Type'),options));
}
// City areas carry thana as text only (no thana_id in data). Link it
// only on evidenced resolution in the district of the row's city
// corporation: exact Bengali name unique in that district (English
// spelling variants like Bangshal/Bangsal, Kotwali vs Sadar are the
// same thana — clickable audit 2026-12-28: 2,944 exact bn+en, +1,459
// bn-unique), or bn+en equal after dropping the word মডেল/Model
// (নারায়ণগঞ্জ সদর মডেল থানা, +114). All 4,517 rows resolve; anything
// ambiguous would stay plain text — never guessed. Handler enrich
// exposes the same resolution as thana_resolved_id for JS-on parity.
let cityThanaMap=null;
const thanaKeyBn=s=>String(s||'').replace(/\s*মডেল(?=\s*থানা$)/,'').trim();
const thanaKeyEn=s=>String(s||'').toLowerCase().replace(/\s*model(?=\s*thana$)/,'').trim();
function cityThanaId(r){
 if(!cityThanaMap){cityThanaMap=new Map();
  const ccDist={};for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
  const counts={},bnCounts={};
  for(const t of load('thanas')){
   const k=t.district_id+'|'+thanaKeyBn(t.name_bn)+'|'+thanaKeyEn(t.name_en);
   counts[k]=(counts[k]||0)+1;cityThanaMap.set(k,t.id);
   const bk='bn|'+t.district_id+'|'+t.name_bn;
   bnCounts[bk]=(bnCounts[bk]||0)+1;cityThanaMap.set(bk,t.id);}
  for(const k of Object.keys(counts))if(counts[k]>1)cityThanaMap.delete(k);
  for(const k of Object.keys(bnCounts))if(bnCounts[k]>1)cityThanaMap.delete(k);
  cityThanaMap.ccDist=ccDist;}
 const d=cityThanaMap.ccDist[r.city_corporation_id];
 if(d==null||!r.thana_bn)return null;
 return cityThanaMap.get('bn|'+d+'|'+r.thana_bn)
  ||cityThanaMap.get(d+'|'+thanaKeyBn(r.thana_bn)+'|'+thanaKeyEn(r.thana_en))||null;
}
const cityThanaCell=r=>{const id=cityThanaId(r);
 const label=isEn()?(r.thana_en||r.thana_bn):(r.thana_bn||r.thana_en);
 return id?`<a href="${detailPathById('thanas',id)}${langQ()}">${esc(label)}</a>`:textCell(label);};
// এলাকা column (Jumman, 2026-12-26): only when needed. Fixed-hierarchy
// tables show their exact parent column instead (জেলা→বিভাগ, উপজেলা→জেলা…),
// and tables whose own ইউনিয়ন/থানা/উপজেলা/জেলা columns already cover the
// smallest parent (special-units, postcodes, thanas, post-offices) get no
// এলাকা either — it only repeated the value beside it (শাহবাগ থানা twice).
// Nature junction tables (haors, bils, islands, chars, hills, waterfalls,
// forests) get no এলাকা either: every row's parent is upazila-level
// (haors 313/313, waterfalls 40/40; the rest upazila with a few
// district-only rows), so the header is the exact level — প্রবাহিত উপজেলা
// for haors/bils (detail convention), উপজেলা for the rest — plus a জেলা
// column, so district-only rows are never mislabelled as upazila.
// এলাকা stays only where the parent level truly varies row to row
// (railway, airports, ports, universities, tourist-places, mass-graves):
// ONE dynamic এলাকা column with the smallest evidenced parent
// (village/city area/municipality/union/thana/upazila/district) plus a
// জেলা column. Separate ইউনিয়ন/থানা/উপজেলা columns beside it were
// dash on most rows (tourist এলাকা dash 2,202/2,248 under plain115).
const NO_AREA=new Set(['divisions','districts','upazilas','unions','villages',
 'city-corporations','city-areas','municipalities','municipality-areas',
 'special-units','postcodes','post-offices','rivers',
 'haors','bils','islands','chars','hills','waterfalls','forests']);
const showArea=table=>!NO_AREA.has(table);
// এলাকা=জেলা duplicate (round 52): when the smallest evidenced parent
// IS the district, the জেলা column beside it already shows that value —
// repeating it under এলাকা is the শাহবাগ-thana-twice duplication Jumman
// banned. Dash there honestly marks "no smaller parent known yet"
// (tourist 1,259/2,248, mass-graves 1,305/3,058, railway 213/571).
// The column stays: for the other rows it is the only place the
// smallest parent (village/union/thana/upazila) is visible in the list.
function areaCell(table,r){
 const smaller=r.village_id||r.municipality_area_id||r.city_area_id||r.mouza_id||r.union_id
  ||r.thana_id||r.municipality_id||r.city_corporation_id||r.parent_river_id
  ||(r.upazila_ids&&r.upazila_ids.length)||r.upazila_id;
 if(!smaller&&(r.district_id||(r.district_ids&&r.district_ids.length)))return null;
 return nearestParentCell(table,r);
}
// Secondary-name column: standard name_bn + name_en columns on every
// table (Jumman, 2026-12-27) — kept even where a name is missing on
// most rows; the cell is dash then, never the primary name repeated
// under the other language's header.
function areaName(table,r){return nearestParentName(table,r);}
const nearestParentLabel=table=>L('এলাকা','Area');
function nearestParentCell(table,r){
 const many=(t,ids)=>(ids||[]).map(id=>placeCell(t,id)).filter(Boolean).join(', ')||null;
 if(table==='divisions')return null;
 return placeCell('villages',r.village_id)||placeCell('municipality-areas',r.municipality_area_id)||placeCell('city-areas',r.city_area_id)||placeCell('unions',r.union_id)
  ||placeCell('thanas',r.thana_id)||placeCell('municipalities',r.municipality_id)
  ||placeCell('city-corporations',r.city_corporation_id)
  ||placeCell('rivers',r.parent_river_id)
  ||many('upazilas',r.upazila_ids)||placeCell('upazilas',r.upazila_id)
  ||many('districts',r.district_ids)||placeCell('districts',r.district_id)
  ||many('divisions',r.division_ids)||placeCell('divisions',r.division_id);
}
function nearestParentName(table,r){
 const name=(t,id)=>{const x=id!=null?byId(t,id):null;return x?(x.name_bn||x.name_en):null;};
 const many=(t,ids)=>(ids||[]).map(id=>name(t,id)).filter(Boolean).join(', ')||null;
 if(table==='divisions')return null;
 return name('villages',r.village_id)||name('municipality-areas',r.municipality_area_id)||name('city-areas',r.city_area_id)||name('unions',r.union_id)
  ||name('thanas',r.thana_id)||name('municipalities',r.municipality_id)
  ||name('city-corporations',r.city_corporation_id)
  ||name('rivers',r.parent_river_id)
  ||many('upazilas',r.upazila_ids)||name('upazilas',r.upazila_id)
  ||many('districts',r.district_ids)||name('districts',r.district_id)
  ||many('divisions',r.division_ids)||name('divisions',r.division_id);
}
// Resolve ancestor ids through the parent chain (village -> union -> …).
function parentIds(row){
 let union_id=row.union_id,upazila_id=row.upazila_id||(row.upazila_ids||[])[0],
     district_id=row.district_id||(row.district_ids||[])[0],
     division_id=row.division_id||(row.division_ids||[])[0];
 if(union_id&&!upazila_id){const u=byId('unions',union_id);if(u)upazila_id=u.upazila_id;}
 // Smallest-parent derivation (clickable audit, 2026-12-28): special-unit
 // villages (21) showed dash upazila/district beside a known parent;
 // village/city-area/municipality-area parents likewise derive upward.
 if(row.special_unit_id&&!upazila_id){const u=byId('special-units',row.special_unit_id);if(u)upazila_id=u.upazila_id;}
 if(row.village_id){const v=byId('villages',row.village_id);
   if(v){union_id=union_id||v.union_id;
     if(!upazila_id&&v.union_id){const u=byId('unions',v.union_id);if(u)upazila_id=u.upazila_id;}
     if(!upazila_id&&v.special_unit_id){const u=byId('special-units',v.special_unit_id);if(u)upazila_id=u.upazila_id;}}}
 if(row.city_area_id&&!row.city_corporation_id){const a=byId('city-areas',row.city_area_id);
   if(a&&a.city_corporation_id){const c=byId('city-corporations',a.city_corporation_id);
     if(c){district_id=district_id||c.district_id;division_id=division_id||c.division_id;}}}
 if(row.municipality_area_id&&!row.municipality_id){const a=byId('municipality-areas',row.municipality_area_id);
   if(a&&a.municipality_id){const m=byId('municipalities',a.municipality_id);
     if(m){upazila_id=upazila_id||m.upazila_id;district_id=district_id||m.district_id;}}}
 // Thana parent (health facilities 2,864 rows): district/division derive
 // through the thana's upazila or city corporation — without this the
 // জেলা column/sort showed dash beside a known এলাকা (Jumman, 2026-12-28).
 if(row.thana_id){const t=byId('thanas',row.thana_id);
   if(t){upazila_id=upazila_id||t.upazila_id;district_id=district_id||t.district_id;
     division_id=division_id||t.division_id;
     if(!district_id&&t.city_corporation_id){const c=byId('city-corporations',t.city_corporation_id);
       if(c){district_id=c.district_id;division_id=division_id||c.division_id;}}}}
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
const junctionUpazilaCol=label=>[label,r=>(r.upazila_ids||[]).map(id=>placeCell('upazilas',id)).filter(Boolean).join(', ')||null,'nearest_parent'];
const junctionDistrictCol=['জেলা',r=>(r.district_ids||[]).map(id=>placeCell('districts',id)).filter(Boolean).join(', ')||null,'district'];
const mauzaCell=(v,row)=>{if(row&&row.mouza_id)return `<a href="${detailPathById('mouzas',row.mouza_id)}${langQ()}">${esc(v||nm(byId('mouzas',row.mouza_id)))}</a>`;
 return v?`<a href="/search?q=${encodeURIComponent(String(v).replace(/\*$/,''))}${isEn()?'&lang=en':''}#results">${esc(v)}</a>`:null;};
const mauzaCol=['মৌজা',r=>mauzaCell(r.mauza_en||r.mouza,r),'mauza'];
const wardCol=['ওয়ার্ড',r=>textCell(r.ward),'ward'];
const typeCol=['ধরন',r=>textCell(typeLabel(r)),'type'];
const STATUS_BN={proposed:'প্রস্তাবিত',closed:'বন্ধ',suspended:'স্থগিত',vanished:'হারিয়ে গেছে (নিমজ্জিত)',existing:'বিদ্যমান',declared:'ঘোষিত',operational:'চালু',operational_bot:'চালু (BOT)',declared_not_operational:'ঘোষিত, চালু হয়নি',declared_awaiting_activation:'ঘোষিত, চালুর অপেক্ষায়',declared_reconstruction:'ঘোষিত (পুনর্গঠনাধীন)',declared_closed_awaiting_reopening:'ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়',under_construction:'নির্মাণাধীন',producing:'উৎপাদন চলছে',postponed:'স্থগিত',not_started:'শুরু হয়নি',operating:'চালু',test_run:'পরীক্ষামূলক চালু',under_development:'উন্নয়নাধীন',planned:'প্রস্তাবিত'};
const FUEL_BN={gas:'গ্যাস',coal:'কয়লা',hfo:'ফার্নেস অয়েল (HFO)',hsd:'ডিজেল (HSD)',gas_hsd:'গ্যাস/ডিজেল',hydro:'জলবিদ্যুৎ',solar:'সৌর',wind:'বায়ু',nuclear:'পারমাণবিক'};
const FUEL_EN={gas:'Gas',coal:'Coal',hfo:'Furnace oil (HFO)',hsd:'Diesel (HSD)',gas_hsd:'Gas/Diesel',hydro:'Hydro',solar:'Solar',wind:'Wind',nuclear:'Nuclear'};
const OWN_BN={government:'সরকারি',private:'বেসরকারি',joint_venture:'যৌথ উদ্যোগ'};
const OWN_EN={government:'Government',private:'Private',joint_venture:'Joint venture'};

const STATUS_EN={proposed:'Proposed',closed:'Closed',suspended:'Suspended',vanished:'Vanished (submerged)',existing:'Existing',declared:'Declared',operational:'Operational',operational_bot:'Operational (BOT)',declared_not_operational:'Declared, not operational',declared_awaiting_activation:'Declared, awaiting activation',declared_reconstruction:'Declared (under reconstruction)',declared_closed_awaiting_reopening:'Declared, closed — awaiting reopening',under_construction:'Under construction',producing:'Producing',postponed:'Postponed',not_started:'Not started',operating:'Operating',test_run:'Test run',under_development:'Under development',planned:'Planned'};
const statusCol=['অবস্থা',r=>textCell(r.status?(isEn()?(STATUS_EN[r.status]||String(r.status).replace(/_/g,' ')):(STATUS_BN[r.status]||String(r.status).replace(/_/g,' '))):'—'),'status'];
// Dash-heavy list columns removed (Jumman, 2026-12-26): a column mostly
// '—' is useless in the list; the value stays on the detail page and in
// the API. Removed: mass-graves মৌজা (dash 2,842/3,030 = 93.8%) and
// অবস্থান (location_text mostly repeats এলাকা/জেলা), waterfalls উচ্চতা
// (dash 38/40), railway অবস্থা (status dash 571/571; status_bn on detail),
// islands আয়তন (dash 58/108 = 53.7%). Rivers মূল নদী kept despite 62.3%
// dash: parent relation Jumman explicitly asked for (534 filled).
const TABLE_COLS={
 divisions:[formedCol],
 districts:[divisionCol,formedCol],
 upazilas:[districtCol,formedCol],
 unions:[upazilaCol,districtCol],
 villages:[mauzaCol,['ইউনিয়ন',(r,p)=>placeCell('unions',p.union_id),'union'],upazilaCol,districtCol],
 'city-corporations':[districtCol,divisionCol,formedCol],
 'city-areas':[wardCol,['থানা',r=>cityThanaCell(r),'thana'],mauzaCol,
   ['সিটি কর্পোরেশন',r=>placeCell('city-corporations',r.city_corporation_id),'city_corporation']],
 municipalities:[upazilaCol,districtCol],
 'municipality-areas':[wardCol,mauzaCol,
   ['পৌরসভা',r=>placeCell('municipalities',r.municipality_id),'municipality']],
 'special-units':[upazilaCol,districtCol,typeCol],
 'mass-graves':[districtCol,typeCol],
 postcodes:[['পোস্টকোড',r=>r.postcode?`<a href="${detailPath('postcodes',r)}${langQ()}">${esc(r.postcode)}</a>`:null,'postcode'],upazilaCol,districtCol],
 thanas:[districtCol,typeCol],
 'post-offices':[['থানা',r=>placeCell('thanas',r.thana_id),'thana'],upazilaCol,districtCol,['পোস্টকোড',r=>r.postcode_id&&r.postcode?`<a href="${detailPathById('postcodes',r.postcode_id)}${langQ()}">${esc(r.postcode)}</a>`:textCell(r.postcode),'postcode'],typeCol],
 'tourist-places':[districtCol,typeCol],
 haors:[junctionUpazilaCol('প্রবাহিত উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 bils:[junctionUpazilaCol('প্রবাহিত উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 islands:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,statusCol],
 chars:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,typeCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 hills:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,['উচ্চতা (মিটার)',r=>textCell(r.height_m!=null?bnNum(r.height_m):'—'),'height_m']],
 waterfalls:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol],
 forests:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,typeCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 'railway-stations':[junctionDistrictCol,['স্টেশন কোড',r=>textCell(r.station_code),'station_code']],
 airports:[junctionDistrictCol,typeCol,['IATA',r=>textCell(r.iata),'iata']],
 ports:[junctionDistrictCol,typeCol,statusCol],
 // Column order (Jumman, 2026-12-28): location together — এলাকা, জেলা,
// then ধরন/অবস্থা/other (all tables checked). Health: জেলা kept, derived from
 // smallest parent (thana included — parentIds); no কোড column (code
 // stays on detail + API). Label is স্বাস্থ্য প্রতিষ্ঠান, not হাসপাতাল —
 // registry includes offices, not only hospitals.
 'health-facilities':[districtCol,typeCol,['সরকারি',r=>textCell(r.is_private==null?'—':(r.is_private?L('না','No'):L('হ্যাঁ','Yes'))),'is_government'],['শয্যা',r=>textCell(r.beds!=null?bnNum(r.beds):'—'),'beds']],
 'education-institutions':[districtCol,typeCol,['স্তর',r=>textCell(r.level?(isEn()?r.level.replace(/_/g,' '):(LEVEL_BN[r.level]||r.level)):'—'),'level']],
 'primary-schools':[districtCol,typeCol,['শিক্ষক',r=>textCell(r.teachers!=null?bnNum(r.teachers):'—'),'teachers'],['শিক্ষার্থী',r=>textCell(r.students!=null?bnNum(r.students):'—'),'students']],
 'power-plants':[districtCol,['জ্বালানি',r=>filterCell('power-plants','fuel',r.fuel,isEn()?FUEL_EN[r.fuel]:FUEL_BN[r.fuel]),'fuel'],['মালিক/পরিচালক',r=>filterCell('power-plants','owner_en',r.owner_en,r.owner_en),'owner_en'],['মালিকানা',r=>filterCell('power-plants','ownership',r.ownership,isEn()?OWN_EN[r.ownership]:OWN_BN[r.ownership]),'ownership'],statusCol,['ক্ষমতা (মেগাওয়াট)',r=>textCell(r.capacity_mw!=null?bnNum(r.capacity_mw):'—'),'capacity_mw']],
 cantonments:[districtCol],
 hatbazars:[districtCol,['ইজারা মূল্য (টাকা)',r=>textCell(r.lease_value_bdt!=null?bnNum(r.lease_value_bdt):'—'),'lease_value_bdt']],
 'bus-terminals':[districtCol,typeCol],
 'fire-stations':[districtCol,typeCol],
 mouzas:[districtCol],
 'bank-branches':[districtCol,['ব্যাংক',r=>filterCell('bank-branches','bank_en',r.bank_en,r.bank_en||'—'),'bank_en']],
 'medical-colleges':[districtCol,typeCol,['আসন',r=>textCell(r.seats!=null?bnNum(r.seats):'—'),'seats']],
 'gas-fields':[districtCol,statusCol,['আবিষ্কার',r=>textCell(r.discovery_year!=null?bnYear(r.discovery_year):'—'),'discovery_year']],
 'gi-products':[districtCol,['নিবন্ধন নং',r=>textCell(r.registration_no!=null?bnNum(r.registration_no):'—'),'registration_no'],['আবেদন',r=>textCell(r.application_year!=null?bnYear(r.application_year):'—'),'application_year']],
 'export-processing-zones':[districtCol,typeCol,statusCol,['প্রতিষ্ঠিত',r=>textCell(r.established_year!=null?bnYear(r.established_year):'—'),'established_year'],['আয়তন (একর)',r=>textCell(r.area_acres!=null?bnNum(r.area_acres):'—'),'area_acres']],
 'weather-stations':[districtCol,['প্রতিষ্ঠিত',r=>textCell(r.established_year!=null?bnYear(r.established_year):'—'),'established_year']],
 universities:[junctionDistrictCol,typeCol,['প্রতিষ্ঠিত',r=>textCell(r.established_year!=null?bnYear(r.established_year):'—'),'established_year']],
 rivers:[['মূল নদী',r=>placeCell('rivers',r.parent_river_id),'parent_river'],
  ['প্রবাহিত উপজেলা',r=>(r.upazila_ids||[]).map(id=>placeCell('upazilas',id)).filter(Boolean).join(', ')||null,'nearest_parent'],
  ['দৈর্ঘ্য (কিমি)',r=>textCell(r.length_km!=null?bnNum(r.length_km):'—'),'length_km'],['উৎস মুখ',r=>mouthCell(r.source_mouth,r.id,'source_mouth')||'—','source_mouth'],['পতিত মুখ',r=>mouthCell(r.outfall_mouth,r.id,'outfall_mouth')||'—','outfall_mouth']],
};
// Tables with no population/households of their own get no such columns.
// Numeric/code list columns (round 53): rendered without the num
// class, so they wrapped like text and ballooned under auto layout
// (postcode column 145px for "1000"); population/households/# had it.
const NUM_COLS=new Set(['formed_year','ward','postcode','length_km','area_ha','height_m','established_year','station_code','iata','beds','seats','discovery_year','registration_no','application_year','area_acres','teachers','students','lease_value_bdt']);
const NO_POP=new Set(['mass-graves','postcodes','thanas','post-offices','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','bank-branches','cantonments','power-plants','hatbazars','fire-stations','bus-terminals']);
// Table sorting: ?sort=<column>&order=asc|desc, applied server-side before
// pagination so JS on/off show the same order. Header click toggles
// ছোট থেকে বড় (asc) <-> বড় থেকে ছোট (desc); missing values stay last.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','status','location','postcode','length_km','source_mouth','outfall_mouth','area_ha','nearest_parent','parent_river','river','height_m','established_year','station_code','iata','beds','seats','discovery_year','registration_no','application_year','area_acres','is_government','level','teachers','students','lease_value_bdt']);
const NUMERIC_SORT={population:'population',households:'households',formed_year:'formed_year',length_km:'length_km',height_m:'height_m',area_ha:'area_ha',established_year:'established_year',beds:'beds',seats:'seats',discovery_year:'discovery_year',registration_no:'registration_no',application_year:'application_year',area_acres:'area_acres',teachers:'teachers',students:'students',lease_value_bdt:'lease_value_bdt',postcode:'postcode'};
function sortState(params,sortParam,orderParam){
 const sp=sortParam||'sort',op=orderParam||'order';
 const sort=params&&SORT_KEYS.has(params[sp])?params[sp]:null;
 return {sort,order:params&&params[op]==='desc'?'desc':'asc'};
}
function sortValue(table,row,key){
 const p=parentIds(row);
 const place=(t,id)=>{const r=byId(t,id);return r?(r.name_bn||r.name_en):null;};
 switch(key){
  case 'name_bn':return row.name_bn||null;
  case 'name_en':return row.name_en||null;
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
  case 'level':return row.level||null;
  case 'bank_en':return row.bank_en||null;
  case 'teachers':return row.teachers!=null?Number(row.teachers):null;
  case 'students':return row.students!=null?Number(row.students):null;
  case 'lease_value_bdt':return row.lease_value_bdt!=null?Number(row.lease_value_bdt):null;
  case 'status':return row.status||null;
  case 'location':return row.location_text||null;
  case 'postcode':return row.postcode?Number(row.postcode):null;
  case 'nearest_parent':return areaName(table,row);
  case 'parent_river':return place('rivers',row.parent_river_id);
  case 'river':return place('rivers',(row.river_ids||[])[0]);
  case 'length_km':return row.length_km!=null?Number(row.length_km):null;
  case 'height_m':return row.height_m!=null?Number(row.height_m):null;
  case 'area_ha':return row.area_ha!=null?Number(row.area_ha):null;
  case 'established_year':return row.established_year!=null?Number(row.established_year):null;
  case 'station_code':return row.station_code||null;
  case 'is_government':return row.is_private==null?null:(row.is_private?0:1);
  case 'beds':return row.beds!=null?Number(row.beds):null;
  case 'seats':return row.seats!=null?Number(row.seats):null;
  case 'discovery_year':return row.discovery_year!=null?Number(row.discovery_year):null;
  case 'registration_no':return row.registration_no!=null?Number(row.registration_no):null;
  case 'application_year':return row.application_year!=null?Number(row.application_year):null;
  case 'area_acres':return row.area_acres!=null?Number(row.area_acres):null;
  case 'iata':return row.iata||null;
  case 'source_mouth':return row.source_mouth||null;
  case 'outfall_mouth':return row.outfall_mouth||null;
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
// Batch parent-name prefetch (plain250): rendering 10 rows naming
// 10 distinct mouzas/villages used to extract each parent with its
// own compressed-prefix gunzip; one loadRows batch over the shared
// raw text fills singleCache for all of them.
function prefetchParents(rows){
 const want={villages:new Set(),mouzas:new Set(),'city-areas':new Set(),'municipality-areas':new Set()};
 for(const r of rows){
   if(r.village_id)want.villages.add(r.village_id);
   if(r.mouza_id)want.mouzas.add(r.mouza_id);
   if(r.city_area_id)want['city-areas'].add(r.city_area_id);
   if(r.municipality_area_id)want['municipality-areas'].add(r.municipality_area_id);
 }
 for(const [t,ids] of Object.entries(want)){
   if(!ids.size)continue;
   const missing=[...ids].filter(id=>!singleCache.has(t+':'+id));
   if(missing.length<2)continue;
   const map=loadRows(TABLES[t].file,missing);
   if(map)for(const id of missing)
     lruSet(singleCache,t+':'+id,map.get(id)||null,512);
 }
}
function dataTable(table,rows,pg,basePath,params,opts){
 if(!rows.length)return `<p>${L('কিছু পাওয়া যায়নি।','Nothing found.')}</p>`;
 const cols=TABLE_COLS[table]||[];
 const pageParam=(opts&&opts.pageParam)||'page';
 if(!pg)pg=pageInfo(params||{},rows.length,pageParam);
 const slice=(opts&&opts.sliced)?rows:rows.slice(pg.offset,pg.offset+pg.perPage);
 prefetchParents(slice);
 const start=pg.offset+1;
 const en=currentLang==='en';
 if(en)params={...(params||{}),lang:'en'}; // sort/pager keep the language
 const body=slice.map((r,i)=>{const t=rowTotals(table,r),p=parentIds(r);
  return `<tr><td class="num">${bnNum(start+i)}</td>`
    // Name columns never fall back to the other language (Jumman,
    // 2026-12-28): each column shows only its own name, dash if missing.
    +(en?`<td>${r.name_en?`<a href="${detailPath(table,r)}?lang=en">${esc(r.name_en)}</a>`:'—'}</td>`
        +`<td>${r.name_bn?`<a href="${detailPath(table,r)}?lang=en">${esc(r.name_bn)}</a>`:'—'}</td>`
       :`<td>${r.name_bn?`<a href="${detailPath(table,r)}">${esc(r.name_bn)}</a>`:'—'}</td>`
        +`<td>${r.name_en?`<a href="${detailPath(table,r)}">${esc(r.name_en)}</a>`:'—'}</td>`)
   +(table==='ports'?`<td>${(r.river_ids||[]).map(id=>placeCell('rivers',id)).filter(Boolean).join(', ')||'—'}</td>`:'')
   +(showArea(table)?`<td>${areaCell(table,r)||'—'}</td>`:'')
   +(NO_POP.has(table)||table==='mouzas'?''
     :`<td class="num">${t&&t.population!=null?bnNum(t.population):'—'}</td>`
      +`<td class="num">${t&&t.households!=null?bnNum(t.households):'—'}</td>`)
   +cols.map(([,fn,key])=>{let cell=fn(r,p);
     if(key==='type'&&cell&&cell!=='—'&&!cell.includes('<a '))
       cell=Array.isArray(r.type)?r.type.map(t=>filterCell(table,'type',t,typeLabel({type:t}))).join(', ')
         :filterCell(table,r.type?'type':'type_bn',r.type||r.type_bn,cell);
     if(key==='status'&&cell&&cell!=='—'&&!cell.includes('<a ')&&r.status)
       cell=filterCell(table,'status',r.status,cell);
     // Repeated column values are clickable filters (Jumman, 2026-12-28):
     // level/ward/year/number/yes-no cells link to the same list with
     // only that value. Unique codes (station/IATA/registration) stay plain.
     const REPEAT={level:'level',ward:'ward',formed_year:'formed_year',
       established_year:'established_year',discovery_year:'discovery_year',
       application_year:'application_year',beds:'beds',seats:'seats',
       teachers:'teachers',students:'students',area_ha:'area_ha',
       area_acres:'area_acres',height_m:'height_m',length_km:'length_km'};
     if(REPEAT[key]&&cell&&cell!=='—'&&!cell.includes('<a ')&&r[REPEAT[key]]!=null)
       cell=filterCell(table,REPEAT[key],r[REPEAT[key]],cell);
     if(key==='is_government'&&cell&&cell!=='—'&&r.is_private!=null)
       cell=filterCell(table,'is_private',r.is_private,cell);
     return `<td${NUM_COLS.has(key)?' class="num"':''}>${cell||'—'}</td>`;}).join('')
   +(table==='mouzas'?`<td class="num">${t&&t.population!=null?bnNum(t.population):'—'}</td><td class="num">${t&&t.households!=null?bnNum(t.households):'—'}</td>`:'')
   +`</tr>`;}).join('');
 const sortParam=(opts&&opts.sortParam)||'sort',orderParam=(opts&&opts.orderParam)||'order';
 const st=sortState(params,sortParam,orderParam);
 const th=(label,key)=>{
   const numCls=(key==='population'||key==='households'||NUM_COLS.has(key))?' class="num"':'';
   if(!key||!basePath)return `<th scope="col"${numCls}>${esc(label)}</th>`;
   const active=st.sort===key;
   const nextOrder=active&&st.order==='asc'?'desc':'asc';
   const u=new URLSearchParams(params||{});
   u.set(sortParam,key);u.set(orderParam,nextOrder);u.delete(pageParam);
   const arrow=active?(st.order==='asc'?' ↑':' ↓'):' ↕';
   const aria=active?` aria-sort="${st.order==='asc'?'ascending':'descending'}"`:'';
   const title=isEn()?(nextOrder==='asc'?'Sort ascending':'Sort descending'):(nextOrder==='asc'?'ছোট থেকে বড় সাজান':'বড় থেকে ছোট সাজান');
   return `<th scope="col"${numCls}${aria}><a class="sort-link${active?' active':''}" href="${esc(basePath+'?'+u.toString()+(opts&&opts.anchor?'#'+opts.anchor:''))}" title="${title}">${esc(label)}<span aria-hidden="true">${arrow}</span></a></th>`;
 };
 return `<div class="table-wrap" tabindex="0"><table class="data-table"><thead><tr>`
  +`<th scope="col" class="num">#</th>`+(en?th('Name (English)','name_en')+th('Name (Bengali)','name_bn')
                              :th('নাম (বাংলা)','name_bn')+th('নাম (ইংরেজি)','name_en'))
  +(table==='ports'?th(L('নদী','River'),'river'):'')
  +(showArea(table)?th(nearestParentLabel(table),'nearest_parent'):'')
  +(NO_POP.has(table)||table==='mouzas'?'':th(L('জনসংখ্যা','Population'),'population')+th(L('খানা','Households'),'households'))
  +cols.map(([label,,key])=>th(isEn()?({'গঠিত বছর':'Formed year','উপজেলা':'Upazila','জেলা':'District','বিভাগ':'Division','মৌজা':'Mauza','ওয়ার্ড':'Ward','ধরন':'Type','ইউনিয়ন':'Union','থানা':'Thana','সিটি কর্পোরেশন':'City Corporation','পৌরসভা':'Municipality','অবস্থান':'Location','পোস্টকোড':'Postcode','মূল নদী':'Parent River','প্রবাহিত উপজেলা':'Flowing Upazilas','দৈর্ঘ্য (কিমি)':'Length (km)','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','আয়তন (হেক্টর)':'Area (hectares)','উচ্চতা (মিটার)':'Height (m)','স্টেশন কোড':'Station code','কোড':'Code','শয্যা':'Beds','সংস্থা':'Agency','সরকারি':'Government','অবস্থা':'Status','প্রতিষ্ঠিত':'Established','আসন':'Seats','আবিষ্কার':'Discovered','নিবন্ধন নং':'Registration no.','আবেদন':'Application','আয়তন (একর)':'Area (acres)','শিক্ষক':'Teachers','শিক্ষার্থী':'Students','স্তর':'Level','জ্বালানি':'Fuel','মালিক/পরিচালক':'Owner/Operator','মালিকানা':'Ownership','ক্ষমতা (মেগাওয়াট)':'Capacity (MW)','ইজারা মূল্য (টাকা)':'Lease value (BDT)'}[label]||label):label,key)).join('')
  +(table==='mouzas'?th(L('জনসংখ্যা','Population'),'population')+th(L('খানা','Households'),'households'):'')
  +`</tr></thead>`
  +`<tbody>${body}</tbody></table></div>`
  +pagerHtml(basePath,params||{},pg,pageParam,opts&&opts.anchor);
}
const linkList=dataTable;
// Table region: the only part re-fetched on SPA sort/pager/filter, so the
// rest of the page (hero, detail facts, embedded map) is never reloaded.
const TR=(name)=>`<!--table-region-start:${name||'main'}--><div class="table-region" id="table-${name||'main'}" data-region="${name||'main'}">`,TRE='</div><!--table-region-end-->';
// One search, own boxed section above the tables (Jumman, 2026-12-26):
// a single ?q= filters EVERY table on the page, not just the first.
// The box sits outside every table region, so a JS-on fragment swap of
// one table never removes or resets it.
function pageSearchHtml(action,hidden,term,placeholder,placeOnly){
 const title=placeOnly?L('স্থান খুঁজুন','Search places'):L('সব টেবিলে খুঁজুন','Search all tables');
 return `<div class="page-search-section" id="page-search"><h3 class="page-search-title">${title}</h3>`
  +`<form class="list-filter" method="get" action="${esc(action)}#page-search">`
  +Object.entries(hidden||{}).map(([k,v])=>`<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
  +`<input type="search" name="q" value="${esc(term||'')}" placeholder="${esc(placeholder)}" aria-label="${title}">`
  +`<button type="submit">${L('খুঁজুন','Search')}</button></form></div>`;
}
// Bengali spelling-variant folding for search (Jumman, 2026-12-27):
// searching পুথাই must find পূথাই. Fold term and haystack alike:
// উ/ূ, ই/ী, ণ/ন, শ/ষ/স, ড়/ঢ়/র, য়/য, chandrabindu optional.
// Exact (unfolded) matches always rank first; folded-only matches
// score +5 (search page) / come after exact rows (list filter).
// Folded matching needs a >=3-char term so short queries don't flood.
// Mirrors lib/handler.js — keep the two in sync.
// Round 40: also fold Bengali digits (১০০০ postcode), curly quotes and
// punctuation (cox’s / dhaka! / ঢাকা।), spaces (কক্স বাজার = কক্সবাজার)
// and old English spellings (comilla/chittagong/barisal/dacca).
// Speed (2026-12-28): cold search folded every field of every row
// (152k rows x 22 fields, mostly null) and timed out on Vercel.
// Empty fields are skipped in the entry builders below, and foldBn
// is one pass with a char map instead of ~20 regex replaces.
// Output is identical to the old chain (verified over all values).
const FOLD_MAP={'০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9','ড়':'র','ঢ়':'র','য়':'য','ঊ':'উ','ূ':'ু','ঈ':'ই','ী':'ি','ণ':'ন','শ':'স','ষ':'স'};
function foldBn(s){
 if(!s)return '';
 s=String(s);
 // Shahid Nagar station is also written বড়ই পটল (rail.bd) / বারইপটল (news, village).
 if(s.includes('বড়ই'))s=s.replace(/বড়ই(?=\s*পটল|\s|$)/g,'বারই');
 if(s.includes('ward')||s.includes('ওয়ার্ড'))
   s=s.replace(/[০-৯]/g,d=>FOLD_MAP[d])
      .replace(/(?:ward\s*(?:no\.?)?|ওয়ার্ড\s*(?:নং)?)\s*0*(\d+)/g,'ward$1');
 if(/[a-z]/.test(s)){
   if(s.includes('chittagong')||s.includes('chottogram'))s=s.replace(/chittagong|chottogram/g,'chattogram');
   if(s.includes('comilla'))s=s.replace(/comilla/g,'cumilla');
   if(s.includes('barisal'))s=s.replace(/barisal/g,'barishal');
   if(s.includes('dacca'))s=s.replace(/dacca/g,'dhaka');
   if(s.includes('coxbazar'))s=s.replace(/coxbazar/g,'coxsbazar');
   if(s.includes('st'))s=s.replace(/\bst\.?\s/g,'saint');
   if(s.includes('jessore'))s=s.replace(/jessore/g,'jashore');
   if(s.includes('bogra'))s=s.replace(/bogra/g,'bogura');
   if(s.includes('shylet'))s=s.replace(/shylet/g,'sylhet');
 }
 s=s.replace(/ড়|ঢ়|য়|[০-৯ঊূঈীণশষ\u0981\u200c\u200d\s'’‘"“”.,!?।;:\-–—()\[\]\/\\*_+&%#@~`^=<>|]/g,ch=>FOLD_MAP[ch]||'');
 return s.includes('coxbazar')?s.replace(/coxbazar/g,'coxsbazar'):s;
}
// Round 59: all-digit folded terms fold at any length — thana_code ৫১
// returned 0 while 51 returned 803 (folded '51' is <3 chars); Bengali
// and Latin digit queries must give the same set. Mirrors handler.js.
const foldTerm=term=>{const f=foldBn(term);return f.length>=3||/^\d+$/.test(f)?f:null;};
// Ward folds to 'ward51': a bare digit term (51/৫১) must match its number
// part, as exact substring does on 'Ward No. 51' (round 59).
const wardFold=(fv,ft)=>fv===ft||(/^\d+$/.test(ft)&&fv.replace(/^ward/,'').includes(ft));
// Search order (Jumman, 2026-12-31): place names are the main focus,
// smallest admin first — village, city/municipality area, union,
// thana, municipality, city corporation, upazila, district,
// division — then tourist places (দর্শনীয় স্থান), then natural
// places, mass graves, hatbazars, mouzas, postcodes and transport
// places last (global search is place-only, plain259). Transport rows
// also score +2 so an exact bank branch never beats a same-name
// place; a generic query naming that table (ব্যাংক/ফায়ার স্টেশন…)
// still boosts it by 3 instead. (থানা/নদী/হাওর…: thana names only *contain* থানা (score 2)
// while villages থানাপাড়া *start* with it (score 1), so the first
// page of a থানা search held no thana at all.
const TABLE_BOOST={villages:0,'city-areas':1,'municipality-areas':2,unions:3,thanas:4,municipalities:5,'city-corporations':6,upazilas:7,districts:8,divisions:9,'special-units':10,'tourist-places':11,rivers:12,haors:13,bils:14,islands:15,chars:16,hills:17,waterfalls:18,forests:19,'mass-graves':20,hatbazars:21,mouzas:22,postcodes:23,'railway-stations':24,airports:25,ports:26,'bus-terminals':27,'fire-stations':28,'bank-branches':29,'post-offices':30,'health-facilities':31,'medical-colleges':32,universities:33,'education-institutions':34,'primary-schools':35,cantonments:36,'power-plants':37,'gas-fields':38,'weather-stations':39,'export-processing-zones':40,'gi-products':41};
// Global search is place-only (Jumman, 2026-12-31, plain259):
// /search, /api/search and the home search box search places only —
// admin (mouzas included), nature, tourist places, mass graves,
// hatbazars and transport places: 28 tables, 195,441 rows. The
// other 14 lists (school, hospital, bank, post office, fire
// station, university, GI, EPZ, gas, power, cantonment, weather…:
// 164,052 rows) stay in the site/API/tables/details and keep their
// own per-table ?q= search; they are only out of global search, so
// the RAM search index and generic-query floods shrink with them.
const PLACE_TABLES=new Set(['divisions','districts','upazilas','unions','villages','mouzas','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','rivers','haors','bils','islands','chars','hills','waterfalls','forests','tourist-places','mass-graves','hatbazars','railway-stations','airports','ports','bus-terminals']);
const GENERIC_TABLE={};
for(const [words,table] of [
 [['বিভাগ','বিভাগসমূহ','division','divisions'],'divisions'],
 [['জেলা','জেলাসমূহ','district','districts'],'districts'],
 [['উপজেলা','উপজেলাসমূহ','upazila','upazilas'],'upazilas'],
 [['ইউনিয়ন','ইউনিয়নসমূহ','union','unions'],'unions'],
 [['গ্রাম','গ্রামসমূহ','village','villages'],'villages'],
 [['থানা','থানাসমূহ','thana','thanas','police station','police stations'],'thanas'],
 [['নদী','নদীসমূহ','river','rivers'],'rivers'],
 [['হাওর','হাওড়','হাওরসমূহ','haor','haors'],'haors'],
 [['বিল','বিলসমূহ','bil','bils','beel'],'bils'],
 [['দ্বীপ','দ্বীপসমূহ','island','islands'],'islands'],
 [['চর','চরসমূহ','char','chars'],'chars'],
 [['পাহাড়','পাহাড়সমূহ','hill','hills'],'hills'],
 [['ঝর্ণা','ঝরনা','জলপ্রপাত','ঝর্ণাসমূহ','জলপ্রপাতসমূহ','waterfall','waterfalls'],'waterfalls'],
 [['বন','বনসমূহ','forest','forests'],'forests'],
 [['বিশ্ববিদ্যালয়','বিশ্ববিদ্যালয়সমূহ','ইউনিভার্সিটি','ইউনিভার্সিটিসমূহ','university','universities'],'universities'],
 [['বিমানবন্দর','বিমানবন্দরসমূহ','airport','airports'],'airports'],
 [['বন্দর','নদী-বন্দর','port','ports'],'ports'],
 [['রেলওয়ে স্টেশন','রেলস্টেশন','রেলস্টেশনসমূহ','স্টেশন','railway station','railway stations','rail station','train station','station','stations'],'railway-stations'],
 [['পোস্ট অফিস','পোস্টঅফিস','ডাকঘর','post office','post offices','postoffice'],'post-offices'],
 [['পোস্টকোড','postcode','postcodes'],'postcodes'],
 [['হাসপাতাল','হাসপাতালসমূহ','স্বাস্থ্য প্রতিষ্ঠান','ক্লিনিক','hospital','hospitals','health facility','health facilities','clinic'],'health-facilities'],
 [['প্রাথমিক বিদ্যালয়','প্রাথমিক বিদ্যালয়সমূহ','সরকারি প্রাথমিক বিদ্যালয়','সরকারি প্রাথমিক','প্রাথমিক স্কুল','primary school','primary schools','govt primary school','govt primary schools','govt primary','government primary school','government primary schools'],'primary-schools'],
 [['শিক্ষা প্রতিষ্ঠান','শিক্ষাপ্রতিষ্ঠান','স্কুল','কলেজ','মাদ্রাসা','কারিগরি প্রতিষ্ঠান','education institution','education institutions','school','schools','college','colleges','madrasa','madrasas'],'education-institutions'],
 [['বিদ্যুৎকেন্দ্র','বিদ্যুৎ কেন্দ্র','power plant','power plants','power station'],'power-plants'],
 [['সেনানিবাস','ক্যান্টনমেন্ট','cantonment','cantonments'],'cantonments'],
 [['হাটবাজার','হাট-বাজার','হাটবাজারসমূহ','hatbazar','hatbazars','hat bazaar','marketplace'],'hatbazars'],
 [['ফায়ার স্টেশন','ফায়ার সার্ভিস','ফায়ার স্টেশন','fire station','fire stations','fire service'],'fire-stations'],
 [['বাস টার্মিনাল','বাস স্ট্যান্ড','bus terminal','bus terminals','bus stand'],'bus-terminals'],
 [['মৌজা','মৌজাসমূহ','mouza','mouzas','mauza'],'mouzas'],
 [['ব্যাংক শাখা','ব্যাংক','bank branch','bank branches','bank'],'bank-branches'],
 [['মেডিকেল কলেজ','মেডিকেল কলেজসমূহ','medical college','medical colleges'],'medical-colleges'],
 [['গ্যাসক্ষেত্র','গ্যাস ক্ষেত্র','gas field','gas fields'],'gas-fields'],
 [['জিআই পণ্য','ভৌগোলিক নির্দেশক পণ্য','gi product','gi products'],'gi-products'],
 [['রপ্তানি প্রক্রিয়াকরণ অঞ্চল','ইপিজেড','epz','export processing zone','export processing zones'],'export-processing-zones'],
 [['আবহাওয়া কেন্দ্র','আবহাওয়া স্টেশন','weather station','weather stations','observatory'],'weather-stations'],
 [['পৌরসভা','পৌরসভাসমূহ','municipality','municipalities'],'municipalities'],
 [['সিটি কর্পোরেশন','city corporation'],'city-corporations'],
 [['গণকবর','বধ্যভূমি','mass grave','mass graves'],'mass-graves'],
 [['ভ্রমণ','পর্যটন','tourist place','tourist places'],'tourist-places'],
])for(const w of words)GENERIC_TABLE[foldBn(w)]=table;
const SERVICE_TABLES=new Set(['railway-stations','airports','ports','bus-terminals','fire-stations','bank-branches','post-offices','health-facilities','medical-colleges','universities','education-institutions','primary-schools','cantonments','power-plants','gas-fields','weather-stations','export-processing-zones','gi-products']);
// Generic-table lookup memoized per term (plain254): boostScore
// runs inside the sort comparator, and foldBn(term) per comparison
// cost ~1M regex folds on a generic স্কুল search (36k rows).
const genericMemo=new Map();
const genericTableOf=term=>{
 let g=genericMemo.get(term);
 if(g===undefined){
   g=GENERIC_TABLE[foldBn(term)]||null;
   genericMemo.set(term,g);
   while(genericMemo.size>128)genericMemo.delete(genericMemo.keys().next().value);
 }
 return g;
};
const boostScore=(s,table,term)=>genericTableOf(term)===table?s-3:(SERVICE_TABLES.has(table)?s+2:s);
const tableRank=t=>TABLE_BOOST[t]??99;
// Admin names carry their type as a suffix (Dhanbari Upazila,
// ধনবাড়ী থানা, Dhaka District): searching the place name alone is
// an exact match for that row, not a mere prefix. Without this a
// bank branch named exactly 'Dhanbari' (score 0) outranked
// Dhanbari Upazila (prefix, score 1) despite the table rank.
const ADMIN_TABLES=new Set(['divisions','districts','upazilas','city-corporations','municipalities','thanas','unions']);
const ADMIN_SUFFIX=[' division',' district',' upazila',' thana',' union',' paurashava',' municipality',' city corporation',' বিভাগ',' জেলা',' উপজেলা',' থানা',' ইউনিয়ন',' ইউনিয়ন',' পৌরসভা',' সিটি কর্পোরেশন'];
const ADMIN_SUFFIX_FOLDED=ADMIN_SUFFIX.map(s=>foldBn(s));
const adminExact=(table,v,term,folded)=>ADMIN_TABLES.has(table)
  &&(folded?ADMIN_SUFFIX_FOLDED:ADMIN_SUFFIX).some(s=>v===term+s);

const qFilter=(rows,term,table)=>{
 if(!term)return rows;
 const nt=String(term).normalize('NFC').trim().toLowerCase();
 if(!/[\p{L}\p{N}]/u.test(nt))return [];
 const ft=foldTerm(nt);
 // plain153 (mirrors handler.js table ?q=): generic word for this
 // table returns every row; multiword is token-AND across own +
 // parent names; thana/mauza parent text is exact-only; curated
 // river aliases reach rivers with no name_en.
 const generic=GENERIC_TABLE[foldBn(nt)];
 if(generic===table&&generic!=='villages')return rows;
 const tokens=queryTokens(nt);
 if(tokens.length>=2){
   const candIds=multiCandidateIds(table,tokens);
   const pool=candIds?rows.filter(r=>candIds.has(r.id)):rows;
   return pool.map(r=>({s:matchScoreMulti(table,r,tokens),r}))
     .filter(x=>x.s!==null)
     .sort((a,b)=>a.s-b.s||nameLenOf(a.r)-nameLenOf(b.r)).map(x=>x.r);
 }
 const fields=SEARCH_FIELDS;
 const candIds=candidateIdSet(table,nt,ft);
 const alias=table==='rivers'?RIVER_ALIAS[nt]:null;
 const pool=alias?rows:(candIds?rows.filter(r=>candIds.has(r.id)):rows);
 const exact=[],folded=[];
 for(const r of pool){
   if(alias&&(r.name_bn||'').includes(alias)){exact.push(r);continue;}
   if(candIds&&!candIds.has(r.id))continue;
   const e=normEntry(r);
   if(!nt.includes('\n')&&!e.joined.includes(nt)&&!(ft&&e.fjoined.includes(ft)))continue;
   const exactHit=fields.some((f,i)=>{const v=e.vals[i];if(!v)return false;
     if(CODE_FIELDS.has(f))return v===nt;
     if(CATEGORY_FIELDS.has(f))return v.split('\n').includes(nt);
     if(isExactTextField(table,f))return exactTextMatch(v,nt);
     return v.includes(nt);});
   const foldHit=ft&&fields.some((f,i)=>{const fv=e.fvals[i];if(!fv)return false;
     if(CODE_FIELDS.has(f)||CATEGORY_FIELDS.has(f))return fv.split('\n').includes(ft);
     if(isExactTextField(table,f))return exactTextMatch(fv,ft,true);
     return f==='ward'?wardFold(fv,ft):fv.includes(ft);});
   if(exactHit)exact.push(r);
   else if(foldHit)folded.push(r);
 }
 return exact.concat(folded);
};
function itemListLd(table,rows,total,name,pg,sliced){
 const slice=sliced?rows:(pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60));
 const start=pg?pg.offset:0;
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:start+i+1,
   name:nm(r),url:SITE+detailPath(table,r)}))};
}

// Sources runbook + trust-page text live in lib/sources-trust.js and are
// required only for /sources and the trust pages: ~65KB of text that every
// other page's cold start used to parse for nothing (lightweight, 2026-12-28).
const TRUST_SLUGS=['privacy','terms','disclaimer','editorial-policy'];
let _sourcesTrust=null;
const sourcesTrust=()=>_sourcesTrust||(_sourcesTrust=require('./sources-trust'));
function trustPageHtml(slug){
 const p=sourcesTrust().TRUST_PAGES[slug],en=isEn();
 return '<section class="seo-prerender trust-page"><h2>'+esc(en?p.en:p.bn)+'</h2>'
  +(en?p.bodyEn:p.bodyBn)+'</section>';
}
function sourcesPageHtml(){
 const en=isEn();
 const items=sourcesTrust().SOURCES_RUNBOOK.map(e=>{
  const d=en?e.en:e.bn;
  // Counts from the precomputed manifest (plain250): loading all
  // 79 tables just to count them made /sources ~4s cold / 407MB RSS.
  let count='';
  const countOf=f=>dataStore.COUNTS[f]??load(f).length;
  if(e.tables)count=e.tables.map(t=>bnNum(countOf(TABLES[t].file))).join(' + ');
  else count=bnNum(['river_divisions','river_districts','river_upazilas','haor_divisions','haor_districts','haor_upazilas','bil_divisions','bil_districts','bil_upazilas','island_divisions','island_districts','island_upazilas','char_divisions','char_districts','char_upazilas','hill_divisions','hill_districts','hill_upazilas','waterfall_divisions','waterfall_districts','waterfall_upazilas','forest_divisions','forest_districts','forest_upazilas','port_divisions','port_districts','port_upazilas','port_rivers','airport_divisions','airport_districts','airport_upazilas','railway_station_divisions','railway_station_districts','railway_station_upazilas','university_divisions','university_districts','university_upazilas'].reduce((a,f)=>a+countOf(f),0));
  const linkLabelEn={'বাংলাদেশের থানার তালিকা':'List of thanas in Bangladesh','সংগ্রামের নোটবুক':'Songramer Notebook'};
  const links=(e.links||[]).map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+esc(en?(linkLabelEn[label]||label):label)+'</a>').join(' · ');
  const name=e.tables?e.tables.map(t=>'<a href="/'+t+(en?'?lang=en':'')+'">'+esc(en?TABLES[t].pluralEn:TABLES[t].pluralBn)+'</a>').join(', '):esc(d.name);
  // Public /sources shows only where the data came from (dataset, count,
  // source, year, links). Field lists, limits and update steps stay in the
  // internal runbook docs/SOURCES.md (Jumman, 2026-12-27).
  return '<li><strong>'+name+'</strong> ('+count+')<br>'
   +(en?'Source: ':'তথ্যসূত্র: ')+esc(d.src)+' ('+esc(d.year)+')'
   +(links?'<br>'+links:'')+'</li>';
 }).join('');
 return '<section class="seo-prerender sources-page"><h2>'+(en?'Sources':'তথ্যসূত্র')+'</h2>'
  +'<p>'+(en?'Where each Bangladesh Geo list came from.'
            :'Bangladesh Geo-র প্রতিটি তালিকা কোথা থেকে এসেছে।')+'</p>'
  +'<ol>'+items+'</ol>'
  +'<p>'+(en?'Licence: code Apache 2.0, data CC BY 4.0 with credit to Bangladesh Geo by Sharif Uddin Jumman (Jummania). Wikipedia/Wikivoyage description text is CC BY-SA 4.0 (Wikimedia contributors); GeoNames postcode coordinates are CC BY 4.0; OpenStreetMap hatbazar additions/coordinates are ODbL 1.0 (© OpenStreetMap contributors).'
            :'Licence: code Apache 2.0, data CC BY 4.0 — credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania)। উইকিপিডিয়া/উইকিভ্রমণের বিবরণ CC BY-SA 4.0 (Wikimedia contributors); GeoNames পোস্টকোড অবস্থান CC BY 4.0; OpenStreetMap হাটবাজার সংযোজন/অবস্থান ODbL 1.0 (© OpenStreetMap contributors)।')+'</p>'
  +'<p>'+(en?'If you find an error in any data, let us know in <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a> and it will be verified and corrected.'
            :'কোনো তথ্যে ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানালে যাচাই করে ঠিক করা হবে।')+'</p></section>';
}
const normCache=new WeakMap();
const SEARCH_FIELDS=['name_bn','name_en','registered_name_bn','registered_name_en','thana_en','thana_bn','upazila_en','postcode','mauza_en','ward','location_text','location_text_bn','bbs_code','station_code','code','iata','icao','ward_code','mauza_code','village_code','thana_code','type','type_bn','type_en','tags','tags_bn','tags_en','status','status_bn'];
// Round 60: type/status are displayed (ধরন/অবস্থা columns + detail) but
// were not search fields at all — universities q=সরকারি/public, thanas
// q=মেট্রোপলিটন থানা, ports q=ঘোষিত/চালু, chars q=বিচ্ছিন্ন চর all
// returned 0. Category values match EXACT label only (BN label, EN
// label, raw enum, short alias): substring would trap — সরকারি is
// inside বেসরকারি, মেট্রোপলিটন inside নন-মেট্রোপলিটন, চালু inside
// চালু হয়নি. Aliases are stored '\n'-joined in the field's val slot.
const CATEGORY_FIELDS=new Set(['type','type_bn','type_en','tags','tags_bn','tags_en','status','status_bn']);
const TYPE_LABEL_BN={central:'কেন্দ্রীয়',inter_district:'আন্তঃজেলা',tourist:'পর্যটন',river_station:'নদী',epz_station:'ইপিজেড',land_cum_river:'স্থল-কাম-নদী',modern:'মডার্ন',epz:'ইপিজেড',satellite:'স্যাটেলাইট',mini:'মিনি',temporary:'অস্থায়ী',natural_lake:'হ্রদ',dighi:'দীঘি',pond:'পুকুর ও জলাশয়',reservoir:'জলাধার',liberation_war_memorial:'মুক্তিযুদ্ধের স্মৃতিস্তম্ভ',historic_fort:'ঐতিহাসিক দুর্গ',archaeological_museum:'প্রত্নতাত্ত্বিক জাদুঘর',heritage_structure:'ঐতিহ্যবাহী স্থাপনা',pilgrimage_site:'ধর্মীয় তীর্থস্থান',cultural_centre:'সাংস্কৃতিক কেন্দ্র',government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',cbhe:'সিবিএইচই',planned:'প্রস্তাবিত'};
const TYPE_LABEL_EN={central:'Central',inter_district:'Inter-district',tourist:'Tourist',river_station:'River',epz_station:'EPZ',land_cum_river:'Land-cum-river',modern:'Modern',epz:'EPZ',satellite:'Satellite',mini:'Mini',temporary:'Temporary',natural_lake:'Lake',dighi:'Dighi',pond:'Pond & waterbody',reservoir:'Reservoir',liberation_war_memorial:'Liberation War memorial',historic_fort:'Historic fort',archaeological_museum:'Archaeological museum',heritage_structure:'Heritage structure',pilgrimage_site:'Religious pilgrimage site',cultural_centre:'Cultural centre',government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',boddhobhumi:'Killing field',forest:'Forest',torture_centre:'Torture centre',genocide_site:'Genocide site'};
const STATUS_LABEL_BN={proposed:'প্রস্তাবিত',closed:'বন্ধ',suspended:'স্থগিত',vanished:'হারিয়ে গেছে (নিমজ্জিত)',existing:'বিদ্যমান',declared:'ঘোষিত',operational:'চালু',operational_bot:'চালু (BOT)',declared_not_operational:'ঘোষিত, চালু হয়নি',declared_awaiting_activation:'ঘোষিত, চালুর অপেক্ষায়',declared_reconstruction:'ঘোষিত (পুনর্গঠনাধীন)',declared_closed_awaiting_reopening:'ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়',under_construction:'নির্মাণাধীন'};
const STATUS_LABEL_EN={proposed:'Proposed',closed:'Closed',suspended:'Suspended',vanished:'Vanished (submerged)',existing:'Existing',declared:'Declared',operational:'Operational',operational_bot:'Operational (BOT)',declared_not_operational:'Declared, not operational',declared_awaiting_activation:'Declared, awaiting activation',declared_reconstruction:'Declared (under reconstruction)',declared_closed_awaiting_reopening:'Declared, closed — awaiting reopening',under_construction:'Under construction'};
const CATEGORY_SHORT={government:['সরকারি','Government','Govt','Govt. Primary Schools'],nationalized:['জাতীয়করণকৃত','নব্য জাতীয়করণকৃত','Nationalized','Newly Nationalized Schools'],experimental:['পরীক্ষণ','Experimental','Experimental Schools'],domestic_prior_approval:['অভ্যন্তরীণ','Domestic'],domestic_no_service:['অভ্যন্তরীণ','Domestic'],operational_bot:['চালু','Operational'],declared_not_operational:['ঘোষিত','Declared'],declared_awaiting_activation:['ঘোষিত','Declared'],declared_reconstruction:['ঘোষিত','Declared'],declared_closed_awaiting_reopening:['ঘোষিত','Declared','বন্ধ','Closed'],vanished:['হারিয়ে গেছে','নিমজ্জিত','Vanished'],'মেট্রোপলিটন থানা':['মেট্রোপলিটন','Metropolitan thana','Metropolitan'],'নন-মেট্রোপলিটন থানা':['নন-মেট্রোপলিটন','Non-metropolitan thana','Non-metropolitan'],'চালু':['Operational'],'নিস্ক্রিয়':['নিষ্ক্রিয়','Inactive'],'পুনঃনির্মানধীন':['পুনর্নির্মাণাধীন','Under reconstruction'],'পুনঃনির্মাণ':['পুনর্নির্মাণ','Under reconstruction'],'আন্তঃনগর চালু নাই':['আন্তঃনগর চালু নেই','No intercity service'],'বন্ধ':['Closed'],'সক্রিয় নয়':['Not active'],'তৃতীয় শ্রেণি':['Third class'],'সাময়িক বন্ধ':['Temporarily closed'],'শুরু হতে যাচ্ছে':['About to start'],'টার্মিনাল':['Terminal']};
const categoryCache=new Map();
function categoryVals(row,f){
 const raw=row[f];if(raw==null||raw==='')return '';
 const ck=Array.isArray(raw)?null:f+'\0'+raw;
 if(ck!==null&&categoryCache.has(ck))return categoryCache.get(ck);
 const vals=new Set();const add=v=>{if(v)vals.add(String(v).normalize('NFC').trim().toLowerCase());};
 for(const v of (Array.isArray(raw)?raw:[raw])){
  add(v);add(String(v).replace(/_/g,' '));
  add(TYPE_LABEL_BN[v]);add(TYPE_LABEL_EN[v]);
  add(STATUS_LABEL_BN[v]);add(STATUS_LABEL_EN[v]);
  for(const a of (CATEGORY_SHORT[v]||[]))add(a);
 }
 const out=[...vals].join('\n');
 if(ck!==null){categoryCache.set(ck,out);while(categoryCache.size>512)categoryCache.delete(categoryCache.keys().next().value);}
 return out;
}

// Round 41: code fields match exact only (mirrors lib/handler.js).
const CODE_FIELDS=new Set(['bbs_code','station_code','code','code','iata','icao','ward_code','mauza_code','village_code','thana_code']);
function normEntry(row){
 let e=normCache.get(row);
 if(!e){
   // Skip null/empty fields (mirrors handler.js): norm+fold on all
   // 22 fields of all 152k rows timed out cold search on Vercel.
   const vals=new Array(SEARCH_FIELDS.length).fill('');
   const fvals=new Array(SEARCH_FIELDS.length).fill('');
   for(let i=0;i<SEARCH_FIELDS.length;i++){
     const f=SEARCH_FIELDS[i],raw=row[f];
     if(raw==null||raw==='')continue;
     if(CATEGORY_FIELDS.has(f))vals[i]=categoryVals(row,f);
     else{const s=String(raw);vals[i]=(/^[\x00-\x7F]*$/.test(s)?s:s.normalize('NFC')).trim().toLowerCase();}
     if(vals[i])fvals[i]=CATEGORY_FIELDS.has(f)?vals[i].split('\n').map(foldBn).join('\n'):foldBn(vals[i]);
   }
   e={vals,fvals,joined:vals.filter(Boolean).join('\n'),fjoined:fvals.filter(Boolean).join('\n')};normCache.set(row,e);}
 return e;
}

// Precomputed search index v2 (lightweight, 2026-12-28): cold search
// used to gunzip+JSON-parse a 90MB index (9.3MB gz) holding BOTH the
// exact and folded haystack of all 287k rows. v2 keeps the same file
// name but a compact binary payload: folded haystack blob only, plus
// an exact-haystack supplement for rows whose fold transforms the
// text (st. -> saint, comilla -> cumilla, ward no. 51 -> ward51,
// ড় -> র ...), where a folded scan alone could miss an exact
// fragment. Candidate rows are then scored exactly as before, so
// results are unchanged. A v1 JSON index (preview before the v2 zip
// lands) is still read. Regenerate after any data change:
// node api-server/scripts/build-search-index.js
// Missing/corrupt index falls back to full scan.
let _searchIndex=null,_searchIndexBad=false;
function searchIndex(){
 if(_searchIndex||_searchIndexBad)return _searchIndex;
 // One parsed index per process (shared hosting runs page+API together).
 _searchIndex=dataStore.singleton('searchIndex',buildSearchIndex);
 if(!_searchIndex)_searchIndexBad=true;
 return _searchIndex;
}
function buildSearchIndex(){
 if(_searchIndex||_searchIndexBad)return _searchIndex;
 try{
  const dir=path.join(__dirname,'..','data');
  const raw=zlib.gunzipSync(fs.readFileSync(path.join(dir,'search_index.json.gz')));
  if(raw.subarray(0,6).toString('latin1')==='BGIX2\n'){
   const nl=raw.indexOf(10,6),head=JSON.parse(raw.subarray(6,nl).toString('utf8'));
   const n=head.n,sup=head.sup||0;let p=nl+1;
   // Typed views over copies of the header arrays (alignment-safe),
   // not 359k readInt32LE/readUInt16LE calls.
   const ids=new Int32Array(raw.buffer.slice(raw.byteOffset+p,raw.byteOffset+p+n*4));p+=n*4;
   const fLen=new Uint16Array(raw.buffer.slice(raw.byteOffset+p,raw.byteOffset+p+n*2));p+=n*2;
   const fOff=new Int32Array(n+1);
   for(let i=0;i<n;i++)fOff[i+1]=fOff[i]+fLen[i]+1;
   const supIdx=new Int32Array(raw.buffer.slice(raw.byteOffset+p,raw.byteOffset+p+sup*4));p+=sup*4;
   const supLen=new Uint16Array(raw.buffer.slice(raw.byteOffset+p,raw.byteOffset+p+sup*2));p+=sup*2;
   const supOff=new Int32Array(sup+1);
   for(let i=0;i<sup;i++)supOff[i+1]=supOff[i]+supLen[i]+1;
   const fjoinedAll=raw.subarray(p,p+head.fBytes).toString('utf8');p+=head.fBytes;
   const supAll=sup?raw.subarray(p,p+head.supBytes).toString('utf8'):'';
   const tables=[],tableIdx=new Uint8Array(n);let at=0;
   head.tables.forEach(([name,count],ti)=>{tables.push(name);tableIdx.fill(ti,at,at+count);at+=count;});
   _searchIndex={tables,tableIdx,ids,fOff,fjoinedAll,supIdx,supOff,supAll};
  }else{ // v1 JSON index
   const parsed=JSON.parse(raw.toString('utf8')),rows=parsed.rows,n=rows.length;
   const tableIdx=new Uint8Array(n),ids=new Int32Array(n);
   const jOff=new Int32Array(n+1),fOff=new Int32Array(n+1);
   const jParts=new Array(n),fParts=new Array(n);
   for(let i=0;i<n;i++){const r=rows[i];tableIdx[i]=r[0];ids[i]=r[1];jParts[i]=r[2];fParts[i]=r[3];
     jOff[i+1]=jOff[i]+r[2].length+1;fOff[i+1]=fOff[i]+r[3].length+1;}
   _searchIndex={tables:parsed.tables,tableIdx,ids,jOff,fOff,
     joinedAll:jParts.join('\n'),fjoinedAll:fParts.join('\n')};
  }
 }catch(e){_searchIndexBad=true;}
 return _searchIndex;
}
const CANDIDATE_CAP=25000;
function indexCandidates(term,ft){
 // Row indexes (index order) whose haystack may contain term/ft;
 // scoring the candidates decides the real matches. Candidate cap
 // (plain250): q=a matched 340,205 rows and scored/loaded nearly
 // every table (>15s); normal queries are far below the cap
 // (ঢাকা 399 candidates, পদ্মা 185, তালশহর 13), so only
 // pathological generic queries truncate, never normal results.
 const idx=searchIndex();if(!idx)return null;
 const found=new Set();
 const scan=(hay,off,needle,map)=>{
   if(!needle)return;
   let pos=hay.indexOf(needle);
   while(pos!==-1&&found.size<CANDIDATE_CAP){
     let lo=0,hi=off.length-2;
     while(lo<hi){const mid=(lo+hi+1)>>1;if(off[mid]<=pos)lo=mid;else hi=mid-1;}
     found.add(map?map[lo]:lo);
     pos=hay.indexOf(needle,off[lo+1]); // one hit per row is enough
   }
 };
 if(idx.joinedAll){scan(idx.joinedAll,idx.jOff,term);if(ft)scan(idx.fjoinedAll,idx.fOff,ft);}
 else{
   scan(idx.fjoinedAll,idx.fOff,ft||foldBn(term));
   if(idx.supAll)scan(idx.supAll,idx.supOff,term,idx.supIdx);
 }
 return [...found].sort((a,b)=>a-b);
}
function candidateIdSetCompute(table,term,ft){
 if(!table||term.includes('\n'))return null;
 const cand=indexCandidates(term,ft);if(cand===null)return null;
 const idx=_searchIndex,ti=idx.tables.indexOf(table);
 if(ti===-1){
   // Table outside the global place index (plain259): its own
   // per-table search still works, via a SQLite instr scan over
   // its stored search columns + category-label expansion
   // (সরকারি -> type=government), never a whole-table JS load.
   const file=TABLES[table].file;
   const set=dataStore.searchIds(file,SEARCH_FIELDS,term,ft,v=>foldBn(normName(v)));
   for(const f of CATEGORY_FIELDS)
     for(const v of dataStore.distinctValues(file,f)){
       const vals=categoryVals({[f]:v},f);
       if(vals.split('\n').includes(term)
         ||(ft&&vals.split('\n').map(foldBn).includes(ft)))
         for(const id of dataStore.idsWhereStored(file,f,String(v))||[])set.add(id);
     }
   return set;
 }
 const set=new Set();
 for(const i of cand)if(idx.tableIdx[i]===ti)set.add(idx.ids[i]);
 return set;
}
const candidateMemo=new Map();
function candidateIdSet(table,term,ft){
 const key=table+'\0'+term+'\0'+(ft||'');
 const hit=candidateMemo.get(key);
 if(hit){candidateMemo.delete(key);candidateMemo.set(key,hit);return hit;}
 const set=candidateIdSetCompute(table,term,ft);
 if(set){candidateMemo.set(key,set);
   while(candidateMemo.size>128)candidateMemo.delete(candidateMemo.keys().next().value);}
 return set;
}
function scoreEntry(entry,nt,ft,table){
 let best=null;
 for(let i=0;i<SEARCH_FIELDS.length;i++){
   const f=SEARCH_FIELDS[i],v=entry.vals[i];if(!v)continue;
   const name=(f==='name_bn'||f==='name_en');
   if(CODE_FIELDS.has(f)){
     if(v===nt)best=0;
     else if(ft&&entry.fvals[i]===ft&&(best===null||5<best))best=5;
   }else if(CATEGORY_FIELDS.has(f)){
     if(v.split('\n').includes(nt)){if(best===null||3<best)best=3;}
     else if(ft&&entry.fvals[i].split('\n').includes(ft)&&(best===null||8<best))best=8;
   }else if(isExactTextField(table,f)){
     if(exactTextMatch(v,nt)){if(best===null||3<best)best=3;}
     else if(ft&&exactTextMatch(entry.fvals[i],ft,true)&&(best===null||8<best))best=8;
   }else if(v.includes(nt)){
     const sc=(v===nt||(name&&adminExact(table,v,nt)))?(name?0:3):v.startsWith(nt)?(name?1:3):(name?2:4);
     if(best===null||sc<best)best=sc;
   }else if(ft&&(f==='ward'?wardFold(entry.fvals[i],ft):entry.fvals[i].includes(ft))){
     const fv=entry.fvals[i];
     const sc=((fv===ft||(name&&adminExact(table,fv,ft,true)))?(name?0:3):fv.startsWith(ft)?(name?1:3):(name?2:4))+5;
     if(best===null||sc<best)best=sc;
   }
 }
 return best;
}

// ---- plain153 search layer (mirrors lib/handler.js; index unchanged) ----
const TABLE_LABEL={divisions:'বিভাগ division',districts:'জেলা district',upazilas:'উপজেলা upazila',unions:'ইউনিয়ন union',villages:'গ্রাম village','city-corporations':'সিটি কর্পোরেশন city corporation','city-areas':'সিটি এলাকা city area',municipalities:'পৌরসভা municipality','municipality-areas':'পৌর এলাকা municipality area','special-units':'বিশেষ ইউনিট special unit','mass-graves':'বধ্যভূমি গণকবর mass grave killing field',postcodes:'পোস্টকোড postcode',thanas:'থানা thana police station','post-offices':'পোস্ট অফিস ডাকঘর post office','tourist-places':'ভ্রমণ পর্যটন tourist place',rivers:'নদী river',haors:'হাওর haor',bils:'বিল bil beel',islands:'দ্বীপ island',chars:'চর char',hills:'পাহাড় hill',waterfalls:'ঝর্ণা জলপ্রপাত waterfall',forests:'বন জাতীয় উদ্যান forest national park','railway-stations':'রেলস্টেশন রেলওয়ে স্টেশন railway station',airports:'বিমানবন্দর airport',ports:'বন্দর নদী-বন্দর port river port',universities:'বিশ্ববিদ্যালয় ইউনিভার্সিটি university','health-facilities':'হাসপাতাল ক্লিনিক স্বাস্থ্য প্রতিষ্ঠান hospital clinic health facility','education-institutions':'শিক্ষা প্রতিষ্ঠান স্কুল কলেজ মাদ্রাসা কারিগরি education institution school college madrasa technical','primary-schools':'সরকারি প্রাথমিক বিদ্যালয় প্রাথমিক স্কুল govt primary school government primary school',cantonments:'সেনানিবাস ক্যান্টনমেন্ট cantonment cantonments',hatbazars:'হাটবাজার হাট-বাজার hatbazar marketplace','fire-stations':'ফায়ার স্টেশন ফায়ার সার্ভিস fire station fire service','bus-terminals':'বাস টার্মিনাল বাস স্ট্যান্ড bus terminal bus stand',mouzas:'মৌজা mouza mauza','power-plants':'বিদ্যুৎকেন্দ্র বিদ্যুৎ কেন্দ্র power plant power plants power station'};
const TABLE_LABEL_FOLDED={};for(const [t,v] of Object.entries(TABLE_LABEL))TABLE_LABEL_FOLDED[t]=foldBn(v);
const RIVER_ALIAS={padma:'পদ্মা',jamuna:'যমুনা',meghna:'মেঘনা',brahmaputra:'ব্রহ্মপুত্র',surma:'সুরমা',kushiyara:'কুশিয়ারা',teesta:'তিস্তা',tista:'তিস্তা',karnaphuli:'কর্ণফুলী',buriganga:'বুড়িগঙ্গা',shitalakshya:'শীতলক্ষ্যা',turag:'তুরাগ',balu:'বালু',dhaleshwari:'ধলেশ্বরী',gorai:'গড়াই',madhumati:'মধুমতি',payra:'পায়রা',halda:'হালদা',sangu:'সাঙ্গু',matamuhuri:'মাতামুহুরী',feni:'ফেনী',gomti:'গোমতী',gumti:'গোমতী',kumar:'কুমার',bhairab:'ভৈরব',rupsha:'রূপসা',pashur:'পশুর',bangshi:'বংশী',lakhya:'লক্ষ্যা',old_brahmaputra:'পুরাতন ব্রহ্মপুত্র'};
const isExactTextField=(table,f)=>
  (table==='city-areas'&&(f==='thana_en'||f==='thana_bn'||f==='mauza_en'))
  ||(table==='municipality-areas'&&f==='mauza_en');
const stripExactText=v=>v.replace(/\s*\(part\)\*?$/,'').replace(/\s+(থানা|thana)$/,'');
function exactTextMatch(v,term,folded){
  const strip=folded?(x=>x.replace(/thana$/,'')):stripExactText;
  return v===term||strip(v)===term;
}
const STOPWORDS=new Set(['of','the','and','in','at','for','ও','এবং']);
function queryTokens(term){
  return term.split(/[\s,;|/\\-]+/).filter(t=>t&&/[\p{L}\p{N}]/u.test(t)&&!STOPWORDS.has(t));
}
const normName=v=>String(v||'').normalize('NFC').trim().toLowerCase();
const nameLenOf=row=>Math.min(normName(row.name_bn).length||999,normName(row.name_en).length||999);
const SEARCH_PARENT_LINKS={village_id:'villages',city_area_id:'city-areas',municipality_area_id:'municipality-areas',union_id:'unions',special_unit_id:'special-units',thana_id:'thanas',municipality_id:'municipalities',city_corporation_id:'city-corporations',upazila_id:'upazilas',district_id:'districts',division_id:'divisions',parent_river_id:'rivers',postcode_id:'postcodes',union_ids:'unions',thana_ids:'thanas',municipality_ids:'municipalities',upazila_ids:'upazilas',district_ids:'districts',division_ids:'divisions',river_ids:'rivers'};
const parentHayCache=new WeakMap();
const parentHaySigCache=new Map();
function parentHaystack(table,row){
  let hay=parentHayCache.get(row);
  if(hay)return hay;
  // Rows sharing the same parents share the same haystack: cache by
  // parent signature, so scoring 39k health rows does not re-walk
  // the same district/upazila/thana chain 39k times.
  const sig=table+'|'+Object.keys(SEARCH_PARENT_LINKS)
    .map(f=>Array.isArray(row[f])?row[f].join(','):row[f]??'').join('|');
  hay=parentHaySigCache.get(sig);
  if(hay){parentHayCache.set(row,hay);return hay;}
  const names=[],seen=new Set();
  const walk=(t,r,depth)=>{
    if(!r||depth>6)return;
    for(const [field,pt] of Object.entries(SEARCH_PARENT_LINKS)){
      if(r[field]==null||!TABLES[pt])continue;
      for(const id of (Array.isArray(r[field])?r[field]:[r[field]])){
        const key=pt+':'+id;if(seen.has(key))continue;seen.add(key);
        const pr=byId(pt,id);if(!pr)continue;
        if(pr.name_bn)names.push(normName(pr.name_bn));
        if(pr.name_en)names.push(normName(pr.name_en));
        walk(pt,pr,depth+1);
      }
    }
  };
  walk(table,row,0);
  const joined=names.join('\n');
  hay={joined,fjoined:foldBn(joined)};
  parentHayCache.set(row,hay);
  parentHaySigCache.set(sig,hay);
  while(parentHaySigCache.size>8192)parentHaySigCache.delete(parentHaySigCache.keys().next().value);
  return hay;
}
function tokenLevel(table,row,token,ftok){
  const entry=normEntry(row);let level=null;
  for(let i=0;i<SEARCH_FIELDS.length;i++){
    const f=SEARCH_FIELDS[i],v=entry.vals[i];if(!v)continue;
    const name=(f==='name_bn'||f==='name_en');
    let hit=false;
    if(CODE_FIELDS.has(f))hit=token.length>=3&&(v===token||(ftok&&entry.fvals[i]===ftok)); // 51 must not pull every thana_code=51 into 'Ward No. 51'
    else if(CATEGORY_FIELDS.has(f))hit=v.split('\n').includes(token)||(ftok&&entry.fvals[i].split('\n').includes(ftok));
    else if(isExactTextField(table,f))hit=exactTextMatch(v,token)||(ftok&&exactTextMatch(entry.fvals[i],ftok,true));
    else if(/^[a-z]{1,2}$/.test(token))
      // Short Latin tokens (no/or/in) substring-match half the
      // dictionary; whole-word only (Ward No. 51, not every 'no').
      hit=v.split(/[^a-z0-9]+/).includes(token);
    else hit=v.includes(token)||(ftok&&(f==='ward'?wardFold(entry.fvals[i],ftok):entry.fvals[i].includes(ftok)));
    if(hit){let l=name?1:2;
      if(name&&(v===token||adminExact(table,v,token)))l=-1; // exact full name beats whole-word-in-name
      else if(name&&v.split(/[\s,()\/-]+/).includes(token))l=0;
      if(level===null||l<level)level=l;if(level===-1)break;}
  }
  if(level!==null)return level;
  if(table==='rivers'&&RIVER_ALIAS[token]&&(row.name_bn||'').includes(RIVER_ALIAS[token]))return 1;
  if(ftok&&(TABLE_LABEL_FOLDED[table]||'').includes(ftok))return 3;
  const hay=parentHaystack(table,row);
  if(hay.joined.includes(token)||(ftok&&hay.fjoined.includes(ftok)))return 3;
  return null;
}
function matchScoreMulti(table,row,tokens){
  let sum=0;
  for(const token of tokens){
    const l=tokenLevel(table,row,token,foldTerm(token));
    if(l===null)return null;
    sum+=l;
  }
  return sum;
}
const NO_INJECT=new Set(['villages','city-areas','municipality-areas','primary-schools','mouzas']);
function multiCandidateIds(table,tokens){
  const set=new Set();let any=false;
  for(const token of tokens){
    const ids=candidateIdSet(table,token,foldTerm(token));
    if(ids===null)return null;
    any=true;for(const id of ids)set.add(id);
    if(table==='rivers'&&RIVER_ALIAS[token])
      for(const r of load('rivers'))if((r.name_bn||'').includes(RIVER_ALIAS[token]))set.add(r.id);
  }
  const genericTables=new Set();
  for(const token of tokens){const g=GENERIC_TABLE[foldBn(token)];if(g)genericTables.add(g);}
  for(let i=0;i+1<tokens.length;i++){
    const g=GENERIC_TABLE[foldBn(tokens[i]+' '+tokens[i+1])];if(g)genericTables.add(g);
  }
  if(genericTables.has(table)&&!NO_INJECT.has(table))
    for(const id of dataStore.allIds(TABLES[table].file))set.add(id);
  return any?set:null;
}
let SEARCH_LIGHT_COLS=null;
const searchLightCols=()=>SEARCH_LIGHT_COLS||(SEARCH_LIGHT_COLS=[...new Set(['id',...SEARCH_FIELDS,...Object.keys(SEARCH_PARENT_LINKS),'description'])]);
function searchSinglePage(nt,ft){
  const scored=[];
  const cand=nt.includes('\n')?null:indexCandidates(nt,ft);
  const consider=(table,row)=>{
    const entry=normEntry(row);
    if(!nt.includes('\n')&&!entry.joined.includes(nt)&&!(ft&&entry.fjoined.includes(ft)))return;
    const best=scoreEntry(entry,nt,ft,table);
    if(best!==null)scored.push({s:best,table,row,len:nameLenOf(row)});
  };
  if(cand===null){
    for(const [table,cfg] of Object.entries(TABLES)){
      if(!PLACE_TABLES.has(table))continue;
      for(const row of load(cfg.file))consider(table,row);
    }
  }else{
    const idx=_searchIndex,byTable=new Map();
    for(const i of cand){
      const table=idx.tables[idx.tableIdx[i]];
      if(!PLACE_TABLES.has(table))continue;
      if(!byTable.has(table))byTable.set(table,[]);
      byTable.get(table).push(idx.ids[i]);
    }
    const rowByTable=new Map();
    for(const [table,idList] of byTable){
      // Candidate rows only — never parse a whole big table cold.
      // Large candidate sets score on light columns; the full row
      // is loaded only for actual matches (plain258).
      let map;
      if(idList.length>3000){
        map=new Map(dataStore.lightRowsByIds(TABLES[table].file,idList,searchLightCols(),hydrate)
          .map(r=>[r.id,{...r,_light:true}]));
      }else{
        map=loadRows(TABLES[table].file,idList);
        if(!map){const want=new Set(idList);map=new Map();
          for(const row of load(TABLES[table].file))if(want.has(row.id))map.set(row.id,row);}
      }
      rowByTable.set(table,map);
    }
    for(const i of cand){
      const table=idx.tables[idx.tableIdx[i]];
      if(!PLACE_TABLES.has(table))continue;
      const row=rowByTable.get(table).get(idx.ids[i]);
      if(row)consider(table,row);
    }
  }
  return scored;
}

// Generic-table inject prefilter (plain258): scoring every row of
// a 39k table for 'Dhaka hospital' was the multiword killer. A row
// of the generic table can only match if every non-generic token
// matches it own-field (index candidate), by parent name
// (ancestor set of a parent whose name contains the token), by
// table label, or by river alias. Anything uncertain returns null
// and the caller falls back to the whole light scan.
const PARENT_FIELD_OF={villages:'village_id','city-areas':'city_area_id',
 'municipality-areas':'municipality_area_id',mouzas:'mouza_id',unions:'union_id',
 'special-units':'special_unit_id',thanas:'thana_id',municipalities:'municipality_id',
 'city-corporations':'city_corporation_id',upazilas:'upazila_id',districts:'district_id',
 divisions:'division_id',rivers:'parent_river_id',postcodes:'postcode_id'};
function genericAllowedIds(table,tokens,tokenCand){
 const phrase=new Set();
 tokens.forEach((t,i)=>{if(GENERIC_TABLE[foldBn(t)]===table)phrase.add(i);});
 for(let i=0;i+1<tokens.length;i++)
   if(GENERIC_TABLE[foldBn(tokens[i]+' '+tokens[i+1])]===table){phrase.add(i);phrase.add(i+1);}
 const others=tokens.map((t,i)=>[t,i]).filter(([,i])=>!phrase.has(i));
 if(!others.length)return null;
 let allowed=null;
 for(const [token,ti] of others){
   // A candidate list that hit the cap is truncated: rows absent
   // from it may still match this token, so it cannot prefilter.
   let candTotal=0;for(const v of tokenCand[ti].values())candTotal+=v.length;
   if(candTotal>=CANDIDATE_CAP)continue;
   const ftok=foldTerm(token);
   if(ftok&&(TABLE_LABEL_FOLDED[table]||'').includes(ftok))continue;
   const set=new Set(tokenCand[ti].get(table)||[]);
   if(table==='rivers'&&RIVER_ALIAS[token])
     for(const r of load('rivers'))if((r.name_bn||'').includes(RIVER_ALIAS[token]))set.add(r.id);
   let parentMatches=0;
   for(const [pt,field] of Object.entries(PARENT_FIELD_OF)){
     if(pt===table)continue;
     const filters=TABLES[table].filters||[];
     if(!filters.includes(field)&&!filters.includes(field.replace(/_id$/,'_ids')))continue;
     const candIds=tokenCand[ti].get(pt);
     if(!candIds||!candIds.length)continue;
     const parents=dataStore.lightRowsByIds(TABLES[pt].file,candIds,['id','name_bn','name_en']);
     for(const pr of parents){
       const bn=normName(pr.name_bn),en=normName(pr.name_en);
       if(!(bn.includes(token)||en.includes(token)
         ||(ftok&&(foldBn(bn).includes(ftok)||foldBn(en).includes(ftok)))))continue;
       if(++parentMatches>64)return null;
       for(const id of ancestorCtx(field,pr.id).setFor(table))set.add(id);
     }
   }
   allowed=allowed?new Set([...allowed].filter(id=>set.has(id))):set;
   if(!allowed.size)break;
 }
 return allowed;
}
function searchMultiPage(tokens){
  const byTable=new Map();const injected=new Set();
  const add=(table,id)=>{if(!PLACE_TABLES.has(table))return;if(!byTable.has(table))byTable.set(table,new Set());byTable.get(table).add(id);};
  let indexOk=true;const tokenCand=[];
  for(const token of tokens){
    const cand=indexCandidates(token,foldTerm(token));
    if(cand===null){indexOk=false;break;}
    const idx=_searchIndex;const per=new Map();tokenCand.push(per);
    for(const i of cand){add(idx.tables[idx.tableIdx[i]],idx.ids[i]);
      const t=idx.tables[idx.tableIdx[i]];
      if(!per.has(t))per.set(t,[]);per.get(t).push(idx.ids[i]);}
    if(RIVER_ALIAS[token])
      for(const r of load('rivers'))if((r.name_bn||'').includes(RIVER_ALIAS[token]))add('rivers',r.id);
  }
  if(indexOk){
    const genericTables=new Set();
    for(const token of tokens){const g=GENERIC_TABLE[foldBn(token)];if(g)genericTables.add(g);}
    for(let i=0;i+1<tokens.length;i++){
      const g=GENERIC_TABLE[foldBn(tokens[i]+' '+tokens[i+1])];if(g)genericTables.add(g);
    }
    for(const g of genericTables)if(PLACE_TABLES.has(g)&&!NO_INJECT.has(g)&&TABLES[g])injected.add(g);
  }
  for(const g of injected)if(!byTable.has(g))byTable.set(g,new Set());
  const scored=[];
  const consider=(table,row)=>{
    const sc=matchScoreMulti(table,row,tokens);
    if(sc!==null)scored.push({s:sc,table,row,len:nameLenOf(row)});
  };
  if(!indexOk){
    for(const [table,cfg] of Object.entries(TABLES)){
      if(!PLACE_TABLES.has(table))continue;
      for(const row of load(cfg.file))consider(table,row);
    }
    return scored;
  }
  for(const [table,idSet] of byTable){
    if(!TABLES[table])continue;
    if(injected.has(table)){
      // Generic-table inject (39k health rows for 'Dhaka hospital'):
      // prefilter to rows that can match the other tokens, score
      // light columns; matches stay light until the slice hydrates.
      const allowed=genericAllowedIds(table,tokens,tokenCand);
      const rows=allowed
        ? dataStore.lightRowsByIds(TABLES[table].file,[...allowed],searchLightCols(),hydrate)
        : dataStore.lightRows(TABLES[table].file,searchLightCols(),hydrate);
      for(const row of rows)consider(table,{...row,_light:true});
    }else if(idSet.size>3000){
      const allowed=genericAllowedIds(table,tokens,tokenCand);
      const ids=allowed?[...idSet].filter(id=>allowed.has(id)):[...idSet];
      for(const row of dataStore.lightRowsByIds(TABLES[table].file,ids,searchLightCols(),hydrate))
        consider(table,{...row,_light:true});
    }else{
      const map=loadRows(TABLES[table].file,[...idSet]);
      if(map)for(const row of map.values())consider(table,row);
      else for(const row of load(TABLES[table].file))if(idSet.has(row.id))consider(table,row);
    }
  }
  return scored;
}
function searchAllPageCompute(nt,ft){
  const genericWord=GENERIC_TABLE[foldBn(nt)];
  const generic=PLACE_TABLES.has(genericWord)?genericWord:null;
  // Short-query guard (plain250): 1-2 character non-digit terms
  // (q=a, q=ab) match a third of the database; generic table words
  // (চর, বিল) and digit codes (51, 1000) still search normally.
  const core=nt.replace(/[^\p{L}\p{M}\p{N}]/gu,'');
  if(core.length<3&&!/^\d+$/.test(core)&&!generic)return [];
  if(generic&&generic!=='villages'&&TABLES[generic]){
    const own=dataStore.lightRows(TABLES[generic].file,['id','name_bn','name_en'])
      .map((row,i)=>({s:i/100000,table:generic,row:{...row,_light:true},len:nameLenOf(row)}));
    const others=searchSinglePage(nt,ft).filter(x=>x.table!==generic)
      .map(x=>({s:x.s+10,table:x.table,row:x.row,len:x.len}));
    return own.concat(others);
  }
  const tokens=queryTokens(nt);
  if(tokens.length>=2)return searchMultiPage(tokens);
  if(tokens.length===1&&tokens[0]!==nt){nt=tokens[0];ft=foldTerm(nt);}
  const scored=searchSinglePage(nt,ft);
  const alias=RIVER_ALIAS[nt];
  if(alias){
    const seen=new Set(scored.map(x=>x.table+':'+x.row.id));
    for(const row of load('rivers')){
      if(!(row.name_bn||'').includes(alias)||seen.has('rivers:'+row.id))continue;
      scored.push({s:row.name_bn===alias?0:1,table:'rivers',row,len:nameLenOf(row)});
    }
  }
  return scored;
}
// Bounded search-result memo (plain254, mirrors handler.js):
// repeat queries re-scored every candidate after purge/restart or
// with different page/sort params. Data changes only on deploy
// (new process). Huge generic results are not pinned; callers
// sort/mutate, so hand out a copy.
const searchMemoPage=new Map();let searchMemoPageRows=0;
function searchAllPage(nt,ft){
 const key=nt+'\0'+(ft||'');
 const hit=searchMemoPage.get(key);
 if(hit){searchMemoPage.delete(key);searchMemoPage.set(key,hit);return hit.slice();}
 const scored=searchAllPageCompute(nt,ft);
 // Row budget, not entry count: a generic স্কুল result is 36k
 // scored objects (~4MB) and was exactly the repeat cost worth
 // caching; 60k rows bounds each memo; page+API share the process.
 searchMemoPage.set(key,scored);searchMemoPageRows+=scored.length;
 while(searchMemoPage.size>48||searchMemoPageRows>60000){
   const k=searchMemoPage.keys().next().value;
   if(k===key)break;
   searchMemoPageRows-=searchMemoPage.get(k).length;searchMemoPage.delete(k);
 }
 return scored.slice();
}
// Shared error page (round 24): 400/404/405 all render BN/EN, noindex,
// no-store (status!==200 below), with a way back — list (when a table is
// involved), search and home. Previously 404 linked only one place and
// bad filters had no error page at all (silent 0 / unfiltered list).
function errorPage(status,headingBn,headingEn,msgBn,msgEn,table){
 const cfg=table&&TABLES[table];
 const links=[];
 if(cfg)links.push(`<a href="/${table}${langQ()}#main">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</a>`);
 links.push(`<a href="/search${langQ()}#results">${L('খুঁজুন','Search')}</a>`);
 links.push(`<a href="/${langQ()}">${L('বাংলাদেশ জিও','Bangladesh Geo')}</a>`);
 return render({title:L(headingBn+' — Bangladesh Geo',headingEn+' — Bangladesh Geo'),
   description:L(msgBn,msgEn),canonical:SITE+'/'+(cfg?table:''),noindex:true,
   tab:cfg?TABLE_TAB[table]:null},
   `<section class="seo-prerender"><h2>${L(headingBn,headingEn)}</h2>`
   +`<p>${esc(L(msgBn,msgEn))}</p><p>${links.join(' · ')}</p></section>`,status);
}

// Canonical URL redirect (round 39): case, trailing/double slash,
// underscore slug (data-file name), non-canonical id form (leading
// zero, +id, id.0, Bengali digits) and merged-away duplicate ids all
// 301 to the one canonical /<table>/<id>[/<name-en-slug>] URL instead of 404 or a
// duplicate 200. MERGED_IDS: duplicate rows deleted in the tourist /
// mass-grave dedupe rounds, mapped to the keeper row that absorbed
// them, so old shared/indexed URLs keep working. Ids are never reused.
const MERGED_IDS={'tourist-places':{255:248,594:376,611:907,680:675,731:762,816:849,868:771,876:681,880:819,884:619,929:907,934:699,975:681,998:667,1027:82,1028:1,1031:25,1033:49,1046:162,1075:131,1076:130,1077:132,1079:205,1082:206,1096:124,1120:1032,1130:332,1131:278,1192:339,1264:433,1270:428,1288:458,1295:467,1312:466,1332:499,1333:506,1345:516,1377:379,1384:830,1428:773,1464:226,1474:1467,1477:1470,1482:226,1496:628,1509:724,1523:700,1527:702,1539:703,1559:738,1567:735,1607:756,1608:281,1642:366,1659:514,1662:354,1668:416,1702:150,1716:110,1740:196,1743:202,1774:568,1785:588,1803:1406,1819:1798,1822:819,1833:829,1868:770,1883:636,1903:631,1907:933,1915:935,1963:532,1968:325,1970:278,1971:278,1979:303,1982:321,2011:490,2017:466,2030:441,2036:439,2039:1423,2056:1029,2070:1722,2082:60,2107:737,2128:639,2140:609,2168:82,2169:80,2175:570},'mass-graves':{377:821,1047:596,1154:627},'railway-stations':{572:291},'hatbazars':{79:88,91:89,187:164,570:569,698:709,773:769,776:754,777:767,779:755,782:757,785:765,787:768,790:771,791:756,793:772,794:763,926:915,962:969,963:973,964:967,972:961,1746:1761,1749:1748,1991:1971,2748:2739,2770:2769,2775:2781,2822:2806,2824:2820,3053:3052,3176:3175,3371:3353,3494:3491,3912:3903,4087:4076,4100:4080,4103:4078,4192:4190,4243:4242,4257:4259,4260:4258,4261:5966,4262:5966,4271:332,4274:355,4275:349,4279:352,4280:355,4286:4285,4302:4301,4309:4308,4310:425,4313:4312,4315:432,4317:422,4323:423,4327:4316,4329:4319,4333:3135,4334:3138,4342:4346,4355:462,4356:4354,4357:469,4360:4359,4369:4370,4384:4383,4403:4448,4408:4458,4424:4423,4475:4474,4504:4491,4514:4515,4527:4529,4528:4529,4570:607,4585:712,4594:862,4601:6293,4603:55,4608:3294,4663:4662,4673:6412,4683:4682,4691:1058,4727:3334,4741:4734,4801:6574,4842:1341,4863:1415,4864:5370,4884:1434,4885:1444,4891:1446,4919:4918,4926:116,4936:6887,4941:1490,4943:1500,4992:6995,5010:5013,5015:123,5057:5056,5090:7182,5103:1754,5107:1763,5109:3405,5127:5128,5129:1842,5135:5134,5137:5136,5146:1872,5155:7305,5183:1997,5185:1996,5186:1996,5214:5213,5299:379,5300:379,5314:5312,5320:5319,5347:3644,5349:3624,5357:5359,5373:5365,5381:5380,5386:5384,5401:3649,5404:4188,5408:5407,5415:2564,5427:2579,5432:2611,5433:5430,5467:5463,5491:203,5501:2682,5508:5509,5516:5511,5518:5507,5520:8154,5541:5536,5566:3162,5600:5599,5608:2836,5609:2841,5610:2835,5612:5611,5613:3839,5619:3835,5666:5662,5673:2932,5676:2957,5683:8517,5684:8517,5691:2963,5705:3005,5707:5698,5709:3004,5715:2994,5721:5720,5740:5739,5749:5748,5752:5751,5753:5751,5773:5763,5780:5779,5802:5771,5853:4028,6522:6521,6866:6860,6867:6861,6869:6865,7036:7035,7109:7108,7510:7509,7568:7567,7708:7707,7761:7760,7769:7768,7781:7780,7783:7780,7853:7852,7858:7857,7871:7870,8250:8249}};
function canonId(s){
 try{s=decodeURIComponent(s);}catch(e){return null;}
 s=s.trim().replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c));
 const m=s.match(/^\+?(\d+)(?:\.0+)?$/);
 return m?m[1].replace(/^0+(?=\d)/,''):null;
}
function canonSlug(s){
 try{s=decodeURIComponent(s);}catch(e){return null;}
 return s.trim().toLowerCase().replace(/_/g,'-');
}


// Related lists on a detail page (Jumman, 2026-12-31, plain259):
// only the direct child level renders its full table inline
// (division -> districts, district -> upazilas + city corporations,
// upazila -> unions + thanas + municipalities + special units,
// union -> villages + mouzas, city corporation -> city areas +
// thanas + mouzas, municipality -> municipality areas + mouzas,
// mouza -> villages + city/municipality areas, special unit ->
// villages, postcode -> post offices, river -> distributaries).
// Every other related category is ONE link table: name, count and
// a 'সম্পূর্ণ তালিকা দেখুন' link to the filtered list — a division
// page no longer inlines 41 tables. Detail facts above stay exact.
// JS on/off identical. Counts for the
// detail facts come from precomputed SQLite related counts
// (scripts/build-related-counts.js; regenerate after data changes);
// ?q= search-filtered detail and a missing counts file count from
// the rows themselves. RELATED mirrors the API parent filters
// exactly; rows match with matchesParent, so detail counts equal
// API filter counts.
const DETAIL_FK={divisions:'division_id',districts:'district_id',upazilas:'upazila_id',unions:'union_id',villages:'village_id',thanas:'thana_id',postcodes:'postcode_id','city-corporations':'city_corporation_id',municipalities:'municipality_id','special-units':'special_unit_id','city-areas':'city_area_id','municipality-areas':'municipality_area_id',mouzas:'mouza_id'};
const RELATED={
  division_id:['districts','upazilas','unions','villages','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches','mouzas','hatbazars','fire-stations','bus-terminals'],
  district_id:['upazilas','unions','villages','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches','mouzas','hatbazars','fire-stations','bus-terminals'],
  upazila_id:['unions','villages','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches','mouzas','hatbazars','fire-stations','bus-terminals'],
  union_id:['villages','mass-graves','tourist-places','universities','railway-stations','airports','ports','health-facilities','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','mouzas','hatbazars','fire-stations','bus-terminals'],
  village_id:['mass-graves','tourist-places','universities','railway-stations','airports','ports','health-facilities','medical-colleges','gi-products','export-processing-zones'],
  city_area_id:['tourist-places','mass-graves','universities','railway-stations','airports','ports','health-facilities'],
  thana_id:['tourist-places','post-offices','mass-graves','universities','railway-stations','airports','ports','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches','fire-stations','bus-terminals'],
  postcode_id:['post-offices'],
  city_corporation_id:['city-areas','thanas','post-offices','mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities','primary-schools','power-plants','bank-branches','mouzas'],
  municipality_id:['municipality-areas','mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities','primary-schools','power-plants','mouzas'],
  municipality_area_id:['mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities'],
  special_unit_id:['villages'],
  mouza_id:['villages','city-areas','municipality-areas'],
};
function relatedTablesFor(table){
 const fk=DETAIL_FK[table],ch=CHILDREN[table];
 let relTables=fk?(RELATED[fk]||[]).filter(t=>t!==table):[];
 if(ch)relTables=[ch[0],...relTables.filter(t=>t!==ch[0])];
 if(table==='rivers')relTables=['rivers','ports'];
 return {fk,ch,relTables};
}
const INLINE_CHILDREN={divisions:['districts'],
 districts:['upazilas','city-corporations'],
 upazilas:['unions','thanas','municipalities','special-units'],
 unions:['villages','mouzas'],
 'city-corporations':['city-areas','thanas','mouzas'],
 municipalities:['municipality-areas','mouzas'],
 mouzas:['villages','city-areas','municipality-areas'],
 'special-units':['villages'],postcodes:['post-offices'],rivers:['rivers']};
const isInlineChild=(table,t)=>(INLINE_CHILDREN[table]||[]).includes(t);
// One link table for every non-inline related category: name |
// count (সম্পূর্ণ তালিকা দেখুন). The link is the filtered list
// itself, so its total equals the count shown (junction relations
// included: river -> ports via river_ids). Row ids keep the old
// #table-<region> anchors the detail-facts counts link to.
function relatedLinkTableHtml(table,row,entries,q){
 const {fk,ch}=relatedTablesFor(table);
 const rows=entries.map(([t,count])=>{
   const region=relatedRegion(ch,t);
   const params=new URLSearchParams();
   if(table==='rivers'&&t==='ports')params.set('river_ids',row.id);
   else if(fk)params.set(fk,row.id);
   if(q&&q.q)params.set('q',q.q);
   if(isEn())params.set('lang','en');
   const name=isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn;
   const countTxt=isEn()?bnNum(count):bnNum(count)+'টি';
   return `<tr id="table-${region}"><td>${esc(name)}</td>`
     +`<td class="num">${countTxt} (<a href="/${t}?${params.toString()}">${L('সম্পূর্ণ তালিকা দেখুন','View full list')}</a>)</td></tr>`;
 }).join('');
 return TR('related-links')
  +`<h3 class="section-title">${L('সম্পর্কিত তালিকা','Related lists')}</h3>`
  +'<div class="table-wrap" tabindex="0"><table class="data-table related-links-table"><thead><tr>'
  +`<th>${L('তালিকা','List')}</th><th>${L('সংখ্যা','Count')}</th>`
  +`</tr></thead><tbody>${rows}</tbody></table></div>`+TRE;
}
const relatedRegion=(ch,t)=>ch&&t===ch[0]?'child':t==='tourist-places'?'tourist':'rel-'+t;
const relatedParamNames=(ch,t)=>ch&&t===ch[0]?['page','sort','order']
  :t==='tourist-places'?['touristPage','tsort','torder']
  :['page_'+t,'sort_'+t,'order_'+t];
function relatedCountsFor(table,row){
 const fk=DETAIL_FK[table];
 const field=table==='rivers'?'rivers':fk;
 return field?dataStore.relatedCounts(field,row.id):null;
}
const relRowsCache=new Map(); // BN/EN/fragment/page variants re-render same section
function relatedRowsFor(table,row,t){
 const key=table+':'+row.id+':'+t,hit=relRowsCache.get(key);
 if(hit)return hit;
 const rows=relatedRowsScan(table,row,t);
 lruSet(relRowsCache,key,rows,256);return rows;
}
function relatedRowsScan(table,row,t){
 if(table==='rivers'&&t==='rivers'){
   const ids=dataStore.idsMatching('rivers','parent_river_id',null,row.id,[]);
   if(ids){const map=loadRows('rivers',[...ids]);
     return [...ids].sort((a,b)=>a-b).map(id=>map.get(id)).filter(Boolean);}
   return load('rivers').filter(r=>r.parent_river_id===row.id);
 }
 if(table==='rivers'&&t==='ports'){
   const ids=dataStore.idsMatching('ports','river_id','river_ids',row.id,[]);
   if(ids){const map=loadRows('ports',[...ids]);
     return [...ids].sort((a,b)=>a-b).map(id=>map.get(id)).filter(Boolean);}
   return load('ports').filter(r=>Array.isArray(r.river_ids)&&r.river_ids.includes(row.id));
 }
 const ctx=ancestorCtx(DETAIL_FK[table],row.id);
 const ids=[...ctx.setFor(t)].sort((a,b)=>a-b);
 const map=loadRows(TABLES[t].file,ids);
 return map?ids.map(id=>map.get(id)).filter(Boolean)
   :load(TABLES[t].file).filter(r=>ctx.test(r));
}
// Tables whose hydrate() is a no-op (or field reorder only), so raw
// first-rows extraction needs no derived fields. Junction/derived
// tables (rivers, thanas, post-offices, tourist-places, ...) load
// parsed and early-exit instead — they are all small.
const RAW_FIRST_OK=new Set(['divisions','districts','upazilas','unions','villages',
 'city-areas','municipality-areas','special-units','health-facilities',
 'education-institutions','primary-schools','power-plants','cantonments',
 'hatbazars','fire-stations','bus-terminals','mouzas','bank-branches',
 'medical-colleges','gas-fields','gi-products','export-processing-zones',
 'weather-stations']);
// First `need` related rows only (plain250): a detail section shows
// 10 rows and its count is precomputed, so scanning/parsing whole
// tables (district detail: ~359k rows over 40 tables) was pure
// waste. Order is table order, exactly as the full filter gave.
const relFirstCache=new Map();
const listFirstCache=new Map();
function relatedFirstRows(table,row,t,need,offset){
 if(table==='rivers')return null;
 // Cache collected rows (plain250): RAW tables are never parsed,
 // so without this every warm detail re-gunzipped villages/
 // primary/health/... just to re-collect the same first 10 rows.
 const cacheKey=table+':'+row.id+':'+t+':'+(offset||0)+':'+need;
 const cached=relFirstCache.get(cacheKey);
 if(cached){relFirstCache.delete(cacheKey);relFirstCache.set(cacheKey,cached);return cached;}
 const rows=relatedFirstRowsCompute(table,row,t,need,offset||0);
 if(rows)lruSet(relFirstCache,cacheKey,rows,256);
 return rows;
}
function relatedFirstIds(table,row,t){
 return dataStore.relatedFirst(DETAIL_FK[table],row.id,t);
}
function sortOrderIds(table,field,order){
 return dataStore.sortOrderIds('page',table,field,order);
}
function relatedFirstRowsCompute(table,row,t,need,offset){
 const fk=DETAIL_FK[table];
 // Precomputed first-10 ids (plain255): distinct district/division/
 // upazila pages re-gunzipped + regex-scanned every section table
 // (~0.8-1.7s cold); the first page is known at build time
 // (scripts/build-related-first.js, regenerate after data change).
 // Extract only those rows; any miss falls back to the scan below.
 if(!offset&&need<=10){
   const ids=relatedFirstIds(table,row,t);
   if(ids&&ids.length){
     const map=loadRows(TABLES[t].file,ids.slice(0,need));
     if(map&&map.size===Math.min(need,ids.length))
       return ids.slice(0,need).map(id=>map.get(id));
   }
 }
 const ctx=ancestorCtx(fk,row.id);
 const test=f=>ctx.test(f);
 if(RAW_FIRST_OK.has(t)){
   const ids=[...ctx.setFor(t)].sort((a,b)=>a-b).slice(offset,offset+need);
   const map=loadRows(TABLES[t].file,ids);
   if(map)return ids.map(id=>map.get(id)).filter(Boolean);
 }
 const rows=[];let seen=0;
 for(const r of load(TABLES[t].file)){
   if(test(r)){if(seen++>=offset)rows.push(r);if(rows.length>=need)break;}
 }
 return rows;
}
function relatedSentenceHtml(table,row,t,count){
 const isKids=table==='rivers'&&t==='rivers';
 return isKids?(isEn()
   ?`<strong>${bnNum(count)}</strong> distributaries listed with us so far of <a href="${detailPath('rivers',row)}?lang=en">${esc(nm(row))}</a>:`
   :`<a href="${detailPath('rivers',row)}">${esc(nm(row))}</a>-এর আমাদের কাছে তালিকাভুক্ত <strong>${bnNum(count)}টি</strong> শাখা নদী:`)
  :listSentenceHtml(t,count,row,table);
}
function relatedSectionHtml(table,row,t,rows0,q,detailParams,totalCount){
 const {ch}=relatedTablesFor(table);
 const [pp,sp,op]=relatedParamNames(ch,t);
 const region=relatedRegion(ch,t);
 const isKids=table==='rivers'&&t==='rivers';
 // Precomputed count + no q/sort: collect only the rows this page
 // shows (plain250). dataTable slices by pg.offset, so the first
 // offset+perPage rows render identically to the full list.
 if(totalCount!=null&&!q.q&&!sortState(q,sp,op).sort){
   const pg=pageInfo(q,totalCount,pp);
   const rows=relatedFirstRows(table,row,t,pg.perPage,pg.offset);
   if(rows){
     const html=TR(region)
      +`<h3 class="section-title">${esc(isKids?L('শাখা নদীসমূহ','Distributaries'):(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn))}</h3>`
      +sectionHead(`<p>${relatedSentenceHtml(table,row,t,totalCount)}</p>`,'table-'+region,'sentence')
      +dataTable(t,rows,pg,detailPath(table,row),detailParams,{pageParam:pp,sortParam:sp,orderParam:op,anchor:'table-'+region,sliced:true})
      +TRE;
     return {html,rows,pg,region,total:totalCount};
   }
 }
 const rows=sortRows(t,qFilter(rows0||relatedRowsFor(table,row,t),q.q,t),{sort:q[sp],order:q[op]});
 if(q.q&&!rows.length)return null;
 const pg=pageInfo(q,rows.length,pp);
 const html=TR(region)
  +`<h3 class="section-title">${esc(isKids?L('শাখা নদীসমূহ','Distributaries'):(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn))}</h3>`
  +sectionHead(`<p>${relatedSentenceHtml(table,row,t,rows.length)}</p>`,'table-'+region,'sentence')
  +dataTable(t,rows,pg,detailPath(table,row),detailParams,{pageParam:pp,sortParam:sp,orderParam:op,anchor:'table-'+region,sliced:true})
  +TRE;
 return {html,rows,pg,region,total:rows.length};
}
function detailParamsFor(table,q,relTables){
 const {ch}=relatedTablesFor(table);
 const detailParams={};
 if(q.perPage)detailParams.perPage=q.perPage;
 if(q.q)detailParams.q=q.q; // one ?q= filters every related table below
 for(const t of relTables){const [pp,sp,op]=relatedParamNames(ch,t);
  if(q[pp]&&q[pp]!=='1')detailParams[pp]=q[pp];
  if(sortState(q,sp,op).sort){detailParams[sp]=q[sp];detailParams[op]=sortState(q,sp,op).order;}}
 return detailParams;
}
// One related section on its own (?fragment=table&region=…): SPA
// sort/pager fetches only this section, so the server loads one
// table instead of rendering the whole detail page and
// regex-extracting the region from it.
function detailFragmentHtml(parts,q){
 if(!Object.hasOwn(TABLES,parts[0])||(parts.length!==2&&parts.length!==3))return null;
 const table=parts[0],row=byId(table,parts[1]);
 if(!row)return null;
 const {ch,relTables}=relatedTablesFor(table);
 const t=relTables.find(x=>relatedRegion(ch,x)===q.region);
 if(!t)return null;
 const counts=q.q?null:relatedCountsFor(table,row);
 const section=relatedSectionHtml(table,row,t,null,
   q,detailParamsFor(table,q,relTables),counts?counts[t]:null);
 return section?section.html:null;
}
const SLUG_ALIAS={browse:'divisions',city:'city-corporations',
 municipality:'municipalities',massgraves:'mass-graves',
 tourist:'tourist-places',special:'special-units'};
const PAGE_SLUGS=new Set([...Object.keys(TABLES),'search','sources',
 'analysis',...TRUST_SLUGS]);
const TAB_TABLE={browse:'divisions',districts:'districts',upazilas:'upazilas',
 unions:'unions',villages:'villages',city:'city-corporations',
 'city-areas':'city-areas',municipality:'municipalities',
 'municipality-areas':'municipality-areas',massgraves:'mass-graves',
 postcodes:'postcodes',thanas:'thanas','post-offices':'post-offices',
 tourist:'tourist-places',rivers:'rivers',haors:'haors',bils:'bils',
 islands:'islands',chars:'chars',hills:'hills',waterfalls:'waterfalls',
 forests:'forests','railway-stations':'railway-stations',airports:'airports',
 ports:'ports',universities:'universities',special:'special-units'};
// Canonical route for a raw path, or null when the shape is not a real
// route (unknown slug, extra segment) — those stay 404, no redirect hop.
function canonicalRoute(raw){
 const segs=raw.split('/').filter(Boolean);
 if(!segs.length)return '';
 let slug=canonSlug(segs[0]); if(slug===null)return null;
 slug=SLUG_ALIAS[slug]||slug;
 if(!PAGE_SLUGS.has(slug))return null;
 if(segs.length===1)return slug;
 if((segs.length===2||segs.length===3)&&Object.hasOwn(TABLES,slug)){
   const id=canonId(segs[1]); if(id===null)return null;
   const keeper=MERGED_IDS[slug]&&MERGED_IDS[slug][id];
   const row=byId(slug,keeper||id);
   // Unknown id: keep plain form so the detail branch 404s (no slug
   // redirect hop for a record that does not exist).
   return row?detailPath(slug,row).slice(1):(segs.length===3?null:slug+'/'+(keeper||id));
 }
 return null;
}
// Old SPA URLs (/?tab=&detail=&q=) server-side 301 to the route URLs —
// mirrors app.js legacyRedirect, which only ran JS-on; JS-off and
// crawlers got the home page with a home canonical (round 39).
function legacyTarget(q){
 const hasLegacy=['tab','detail','filter','division','district','upazila',
   'union','city','municipality','city_filter','municipality_filter',
   'massgraves_filter','postcodes_filter','thanas_filter']
   .some(k=>q[k]!==undefined)
   ||Object.keys(q).some(k=>k.endsWith('_shown'));
 if(!hasLegacy&&q.q===undefined)return null;
 const out=new URLSearchParams();
 if((q.lang||'').toLowerCase()==='en')out.set('lang','en');
 const shownKey={browse:'browse_shown',city:'city_shown',
   municipality:'municipality_shown',massgraves:'massgraves_shown',
   postcodes:'postcodes_shown',thanas:'thanas_shown'};
 const tab=q.tab||'browse';
 if(shownKey[tab]&&+q[shownKey[tab]]>10)
   out.set('page',Math.ceil(+q[shownKey[tab]]/10));
 let path='/',term=q.q||'';
 const det=q.detail;
 if(det&&det.includes(':')){
   const [tb0,id0]=det.split(':');
   let tb=canonSlug(tb0||''); tb=tb&&(SLUG_ALIAS[tb]||tb);
   const id=id0?canonId(id0):null;
   if(tb&&Object.hasOwn(TABLES,tb)&&id){
     const keeper=MERGED_IDS[tb]&&MERGED_IDS[tb][id];
     path=detailPathById(tb,keeper||id);
     term=term||q[tab+'_filter']||q.filter||'';
   }
 }else if(tab==='browse'){
   if(q.union){path='/villages';out.set('union_id',q.union);}
   else if(q.upazila){path='/unions';out.set('upazila_id',q.upazila);}
   else if(q.district){path='/upazilas';out.set('district_id',q.district);}
   else if(q.division){path='/districts';out.set('division_id',q.division);}
   else path='/divisions';
   term=term||q.filter||'';
   if(term&&!q.union&&!q.upazila&&!q.district&&!q.division&&q.q!==undefined)
     path='/search';
 }else if(tab==='city'){
   if(q.city){path='/city-areas';out.set('city_corporation_id',q.city);}
   else path='/city-corporations';
   term=term||q.city_filter||'';
 }else if(tab==='municipality'){
   if(q.municipality){path='/municipality-areas';
     out.set('municipality_id',q.municipality);}
   else path='/municipalities';
   term=term||q.municipality_filter||'';
 }else if(TAB_TABLE[tab]){
   path='/'+TAB_TABLE[tab];term=term||q[tab+'_filter']||'';
 }else if(term)path='/search';
 if(term)out.set('q',term);
 const qs=out.toString();
 return path+(qs?'?'+qs:'');
}
function redirect301(req,res,target){
 res.statusCode=301;
 res.setHeader('Location',target);
 res.setHeader('Cache-Control',CACHE_CDN); // CDN-only: browser max-age=0, so a redirect can never loop from browser cache (2026-12-28 loop was max-age=86400)
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(req.method==='HEAD'?''
   :`<!DOCTYPE html><title>Redirect</title><a href="${esc(target)}">${esc(target)}</a>`);
}
// plain153 SEO: sort/filter/perPage/q/unknown-parameter variants of a
// list (or detail/home/analysis) URL are near-duplicates of the clean
// URL — noindex,follow with canonical to the clean URL, so crawlers
// consolidate instead of indexing every sort/filter combination.
// Plain pagination (?page=2 alone on a list) stays indexable with a
// self canonical: its content is genuinely different rows. lang and
// the internal fragment/region fetch params are not dirty.
const dirtyParams=q=>Object.keys(q).filter(k=>!['lang','fragment','region'].includes(k));
const etagCache=new Map(); // url -> {etag,length}, LRU-capped in handler
module.exports=async(req,res)=>{
 const url=new URL(req.url,'http://x');
 // ?path= is the internal rewrite parameter: only honoured on the
 // function path itself. On a pretty URL it used to override the route
 // (/villages?path=districts served districts) — now stripped by 301.
 const internal=url.pathname==='/api/page';
 const raw=internal?(url.searchParams.get('path')||'')
   :url.pathname.replace(/^\//,'');
 let parts=raw.split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);delete q.path;
 // The detail rewrite's named :id segment is also injected into the
 // query (/divisions/1?path=divisions/1&id=1). That injected id equal
 // to the route id is not a user filter: the unknown-filter check
 // below rejected it with 400, breaking every detail page on Vercel
 // while list/search/API worked (preview, 2026-12-28). A differing
 // ?id= stays and is still rejected as before.
 const injectedId=(parts.length===2||parts.length===3)&&q.id===parts[1];
 if(injectedId)delete q.id;
 // Same for the slug rewrite's named :slug segment (injected ?slug=):
 // equal to the route slug it is rewrite plumbing, not a user param —
 // left in, it polluted canonical redirects and copy-link URLs.
 const injectedSlug=parts.length===3&&q.slug===parts[2];
 if(injectedSlug)delete q.slug;
 if(req.method==='GET'||req.method==='HEAD'){
   const canon=canonicalRoute(raw);
   const legacy=canon===''?legacyTarget(q):null;
   if(legacy)return redirect301(req,res,legacy);
   if(canon!==null){
     const params=new URLSearchParams(url.searchParams);
     params.delete('path');if(injectedId)params.delete('id');if(injectedSlug)params.delete('slug');
     // Vercel rewrites inject ?path=<route> into req.url while keeping
     // the pretty pathname (/search?path=search&q=…). That injected
     // value equals this route, so it is not a user override: stripping
     // it by 301 looped forever, because the rewrite re-injected it on
     // the redirected request (preview /search loop, 2026-12-28). Only
     // a path value that differs from the route is an override attempt.
     const injected=url.searchParams.get('path');
     let changed=(!internal&&injected!==null
       &&injected!==raw&&injected!==canon);
     if(params.has('lang')){
       if(params.get('lang').toLowerCase()==='en'){
         if(params.get('lang')!=='en'){params.set('lang','en');changed=true;}
       }else{params.delete('lang');changed=true;}
     }
     const target='/'+canon;
     const current=internal?('/'+raw):url.pathname;
     if(target!==current||changed){
       const qs=params.toString();
       return redirect301(req,res,target+(qs?'?'+qs:''));
     }
   }
 }
 // ETag/HEAD cache (plain250): output is deterministic per deploy,
 // so a repeat conditional/HEAD request answers from the cached
 // hash+length instead of re-rendering then hashing the whole page
 // (If-None-Match used to save bandwidth, never CPU). Only 200
 // non-fallback responses are cached, keyed by the full URL.
 if(req.method==='GET'||req.method==='HEAD'){
   const hit=etagCache.get(req.url);
   if(hit&&(req.method==='HEAD'||req.headers['if-none-match']===hit.etag)){
     res.setHeader('Content-Type','text/html; charset=utf-8');
     res.setHeader('Cache-Control',CACHE_OK);
     res.setHeader('ETag',hit.etag);
     res.setHeader('Content-Length',hit.length);
     res.statusCode=req.method==='HEAD'?200:304;
     return res.end();
   }
 }
 currentLang=q.lang==='en'?'en':'bn';
 // Route path, not the function path: through the production rewrite
 // url.pathname is /api/page, which sent the JS-off language toggle
 // home from every page (round 39).
 currentPath='/'+parts.join('/');
 const cq=new URLSearchParams(url.searchParams);cq.delete('path');if(injectedId)cq.delete('id');if(injectedSlug)cq.delete('slug');currentQuery=cq.toString();
 let out,fragmentHtml=null;
 try{
  // Round 24 validation (see ALL_FILTERS note): reject what would
  // otherwise silently mislead, before any route renders.
  const listTable=parts.length===1&&Object.hasOwn(TABLES,parts[0])?parts[0]:null;
  // Combined post-offices/postcodes page: the primary table's filters
  // rule (UI mirrors its API); the second list is filtered by whichever
  // of them it also supports.
  const supported=listTable?new Set(TABLES[listTable].filters):new Set();
  const rangeSupported=listTable?new Set(rangeParams(listTable)):new Set();
  const badFilter=Object.keys(q).find(k=>((ALL_FILTERS.has(k)||ALL_RANGE_PARAMS.has(k))&&!supported.has(k)&&!rangeSupported.has(k))
    ||['id','limit','offset'].includes(k));
  const badRange=listTable?validateRanges(listTable,q):null;
  const emptyFilter=listTable&&[...supported].find(f=>q[f]==='');
  const badSort=parts[0]!=='analysis'&&Object.keys(q).find(k=>
    ((k==='sort'||k==='tsort'||k.startsWith('sort_'))&&!SORT_KEYS.has(q[k]))
    ||((k==='order'||k==='torder'||k.startsWith('order_'))&&!['asc','desc'].includes(q[k])));
  fragmentHtml=(req.method==='GET'||req.method==='HEAD')
    &&q.fragment==='table'&&q.region&&!badSort&&(q.q||'').length<=200
    ?detailFragmentHtml(parts,q):null;
  if(fragmentHtml!==null)
    out={html:fragmentHtml,status:200};
  else if(req.method!=='GET'&&req.method!=='HEAD')
    out=errorPage(405,'পদ্ধতি চলবে না','Method not allowed',
      'এই পৃষ্ঠা শুধু পড়ার জন্য।','This page is read-only.',listTable);
  else if((q.q||'').length>200)
    out=errorPage(400,'খোঁজার লেখা বড়','Search text too long',
      'খোঁজার লেখা ২০০ অক্ষরের বেশি হতে পারবে না।',
      'Search text must be at most 200 characters.',listTable);
  else if(badFilter)
    out=errorPage(400,'ভুল ফিল্টার','Unknown filter',
      `“${badFilter}” ফিল্টার এই তালিকায় চলবে না। সমর্থিত ফিল্টার JSON API-তে দেখুন।`,
      `The “${badFilter}” filter does not apply to this list. See the JSON API for supported filters.`,listTable);
  else if(badRange)
    out=errorPage(400,'ভুল পরিসর','Invalid range',
      'সংখ্যার পরিসর ঠিক নয়: মান সংখ্যা হতে হবে এবং সর্বনিম্ন সর্বোচ্চের বেশি হতে পারবে না।',
      'Invalid numeric range: values must be numbers and min must not exceed max.',listTable);
  else if(emptyFilter)
    out=errorPage(400,'ফাঁকা ফিল্টার','Empty filter',
      `“${emptyFilter}” ফিল্টারের মান ফাঁকা রাখা যাবে না।`,
      `The “${emptyFilter}” filter must not be empty.`,listTable);
  else if(badSort)
    out=errorPage(400,'ভুল সাজানো','Unknown sort',
      `“${badSort}” দিয়ে এভাবে সাজানো যাবে না।`,
      `Cannot sort by “${badSort}” that way.`,listTable);
  else if(parts[0]==='analysis'&&parts.length===1&&q.section&&!ANALYSIS_SECTIONS.some(x=>x[0]===q.section)){
    out=errorPage(400,'ভুল বিষয়','Unknown topic',
      'এই বিশ্লেষণের বিষয়টি নেই।','This analysis topic does not exist.',null);
  }else if(parts[0]==='analysis'&&parts.length===1){
    const sec=ANALYSIS_SECTIONS.find(x=>x[0]===analysisSection(q));
    out=render({title:(sec?L(sec[1]+' — বিশ্লেষণ — Bangladesh Geo',sec[2]+' — Analysis — Bangladesh Geo'):L('বিশ্লেষণ — Bangladesh Geo','Analysis — Bangladesh Geo')),
      description:L('বাংলাদেশের বিভাগ ও জেলার তুলনামূলক বিশ্লেষণ: জনসংখ্যা, গ্রাম, ইউনিয়ন, নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস ও বিশ্ববিদ্যালয়।',
        'Comparative analysis of the divisions and districts of Bangladesh: population, villages, unions, rivers, haors, tourist places, post offices and universities.'),
      canonical:SITE+'/analysis'+(sec?'?section='+sec[0]:''),
      noindex:Object.keys(q).some(k=>!['lang','section'].includes(k)),tab:'analysis',
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('বিশ্লেষণ','Analysis'),url:SITE+'/analysis',inLanguage:currentLang}},
      analysisHtml(q));
  }else if(TRUST_SLUGS.includes(parts[0])&&parts.length===1){
    const p=sourcesTrust().TRUST_PAGES[parts[0]];
    out=render({title:L(p.bn+' — Bangladesh Geo',p.en+' — Bangladesh Geo'),
      description:L(p.descBn,p.descEn),
      canonical:SITE+'/'+parts[0],noindex:dirtyParams(q).length>0,tab:null,
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L(p.bn,p.en),url:SITE+'/'+parts[0],inLanguage:currentLang}},
      trustPageHtml(parts[0]));
  }else if(parts[0]==='sources'&&parts.length===1){
    out=render({title:L('তথ্যসূত্র — Bangladesh Geo','Sources — Bangladesh Geo'),
      description:L('Bangladesh Geo-র প্রতিটি তালিকার তথ্যসূত্র: গ্রাম, ইউনিয়ন, থানা, নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস, বিশ্ববিদ্যালয় — সরকারি সূত্র আগে, সহায়ক সূত্র আলাদা করে বলা।',
        'Sources for every Bangladesh Geo list: villages, unions, thanas, rivers, haors, tourist places, post offices, universities — government sources first, supporting sources labelled.'),
      canonical:SITE+'/sources',noindex:dirtyParams(q).length>0,tab:null,
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('তথ্যসূত্র','Sources'),url:SITE+'/sources',inLanguage:currentLang}},
      sourcesPageHtml());
  }else if(parts[0]==='search'&&parts.length===1){
    const term=(q.q||'').trim();
    let body=`<section class="seo-prerender" id="results"><h2>${L('খোঁজা হয়েছে','Results for')}${term?' “'+esc(term)+'”':''}</h2>`
      +pageSearchHtml('/search',{...(isEn()?{lang:'en'}:{})},term,L('স্থান খুঁজুন…','Search places…'),true);
    if(!term){
      body+=`<p>${L('খুঁজতে উপরে গ্রাম, নদী, ভ্রমণের জায়গা বা হাটবাজারের নাম লিখুন।','Type a village, river, tourist place or hatbazar name above to search.')}</p>`;
    }
    if(term){
      const norm=v=>String(v||'').normalize('NFC').trim().toLowerCase();
      const nt=norm(term),ft=/[\p{L}\p{N}]/u.test(nt)?foldTerm(nt):null;
      const scored=/[\p{L}\p{N}]/u.test(nt)?searchAllPage(nt,ft):[];
      scored.sort((a,b)=>boostScore(a.s,a.table,nt)-boostScore(b.s,b.table,nt)||tableRank(a.table)-tableRank(b.table)||a.len-b.len);
      const groups={};for(const x of scored)(groups[x.table]=groups[x.table]||[]).push(x.row);
      const sortParams={q:term,...(isEn()?{lang:'en'}:{}),...(q.perPage?{perPage:q.perPage}:{})};
      for(const t of Object.keys(groups)){
        if(q['page_'+t])sortParams['page_'+t]=q['page_'+t];
        if(sortState(q,'sort_'+t,'order_'+t).sort){sortParams['sort_'+t]=q['sort_'+t];sortParams['order_'+t]=sortState(q,'sort_'+t,'order_'+t).order;}
      }
      body+=isEn()?`<p class="meta">Total <strong>${bnNum(scored.length)}</strong> ${scored.length===1?'result':'results'}</p>`
        :`<p class="meta">মোট <strong>${bnNum(scored.length)}টি</strong> ফলাফল</p>`;
      if(!scored.length)body+=`<p>${L('কিছু পাওয়া যায়নি। বানান বদলে আবার খুঁজুন।','Nothing found. Try a different spelling.')}</p>`;
      // Grouped search order (Jumman, 2026-12-28): relevance first —
      // best score in the group, table rank breaking score ties (so
      // পদ্মা puts rivers before same-name villages) — then result
      // count descending. Zero-result tables never appear (groups
      // come from scored rows).
      const bestScore={};
      for(const x of scored){const b=boostScore(x.s,x.table,nt);
        if(bestScore[x.table]===undefined||b<bestScore[x.table])bestScore[x.table]=b;}
      const groupEntries=Object.entries(groups).filter(([,rows])=>rows.length)
        .sort((a,b)=>bestScore[a[0]]-bestScore[b[0]]
          ||tableRank(a[0])-tableRank(b[0])
          ||b[1].length-a[1].length);
      for(const [table,rows] of groupEntries){
        const gpg=pageInfo(q,rows.length,'page_'+table);
        let grows;
        if(sortState(q,'sort_'+table,'order_'+table).sort){
          const full=rows.some(r=>r._light)
            ? [...loadRows(TABLES[table].file,rows.map(r=>r.id)).values()] : rows;
          // loadRows returns id order; restore scored order for stable ties.
          const byIdMap=new Map(full.map(r=>[r.id,r]));
          grows=sortRows(table,rows.map(r=>byIdMap.get(r.id)||r),{sort:q['sort_'+table],order:q['order_'+table]});
        }else{
          grows=rows.slice();
          const slice=grows.slice(gpg.offset,gpg.offset+gpg.perPage);
          if(slice.some(r=>r._light)){
            const map=loadRows(TABLES[table].file,slice.map(r=>r.id));
            for(let i=0;i<slice.length;i++)grows[gpg.offset+i]=map.get(slice[i].id)||slice[i];
          }
        }
        body+=TR('search-'+table)+sectionHead(`<h3><a href="/${table}${langQ()}#table-main">${esc(isEn()?TABLES[table].en:TABLES[table].bn)}</a> (${bnNum(rows.length)})</h3>`,'table-search-'+table)
          +dataTable(table,grows,gpg,'/search',sortParams,{pageParam:'page_'+table,sortParam:'sort_'+table,orderParam:'order_'+table,anchor:'table-search-'+table})+TRE;
      }
      body+=`<p>${L('তথ্যসূত্র: প্রতিটি তালিকার সূত্র তথ্যসূত্র পেজে দেওয়া আছে।','Source: each list’s source is named on the Sources page.')}</p>`;
    }
    body+=`<p>${apiLink('search',{...(term?{q:term}:{}),...(q.perPage?{perPage:q.perPage}:{})})}</p></section>`;
    out=render({title:L(`খুঁজুন: ${term} — Bangladesh Geo`,`Search: ${term} — Bangladesh Geo`),
      description:L(`বাংলাদেশের স্থান খুঁজুন: গ্রাম, মৌজা, ইউনিয়ন, থানা, উপজেলা, নদী, হাওর, ভ্রমণের জায়গা, হাটবাজার ও স্টেশন।`,
        `Search places in Bangladesh: villages, mouzas, unions, thanas, upazilas, rivers, haors, tourist places, hatbazars and stations.`),
      canonical:SITE+'/search',noindex:true,tab:null},body);
  }else if(Object.hasOwn(TABLES,parts[0])&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    const PARENT_TABLE={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',union_id:'unions',thana_id:'thanas',city_corporation_id:'city-corporations',municipality_id:'municipalities',village_id:'villages',city_area_id:'city-areas',municipality_area_id:'municipality-areas',special_unit_id:'special-units',mouza_id:'mouzas',postcode_id:'postcodes'};
    // Plain / single-parent-filter list (plain250): first page rows
    // from raw extraction + precomputed total, no whole-table parse
    // (/villages was 1.2s cold for 10 rows). q/sort/range/other
    // filters take the full path below, unchanged.
    let rows=null,total=null,rowsSliced=false;
    {
      const filterKeys=cfg.filters.filter(f=>q[f]!==undefined);
      const rangeKeys=rangeParams(table).filter(f=>q[f]!==undefined);
      const pf=filterKeys.length===1&&PARENT_FILTERS.has(filterKeys[0])
        ? filterKeys[0] : null;
      // Precomputed name sort (plain255): cold /villages?sort=name_bn
      // parsed + collator-sorted 90,049 rows (~1.1s) for 10 rows.
      // First-2000 ids per big table/field/order are build-time
      // (scripts/build-sort-orders.js); deeper/filtered/q sorts
      // keep the full path below.
      const st=sortState(q);
      if(!q.q&&!rangeKeys.length&&!filterKeys.length
         &&(st.sort==='name_bn'||st.sort==='name_en')){
        const ids=sortOrderIds(table,st.sort,st.order);
        const t=dataStore.COUNTS[cfg.file];
        if(ids&&t!=null){
          const pg0=pageInfo(q,t);
          const want=ids.slice(pg0.offset,pg0.offset+pg0.perPage);
          const map=loadRows(cfg.file,want);
          if(map&&map.size===want.length){
            rows=want.map(id=>map.get(id));total=t;rowsSliced=true;
          }
        }
      }
      if(!rows&&!q.q&&!rangeKeys.length&&!filterKeys.length
         &&NUMERIC_SORT[sortState(q).sort]){
        const st2=sortState(q);
        const pg0=pageInfo(q,dataStore.COUNTS[cfg.file]||0);
        const pageIds=dataStore.sortedIdsPage(table,cfg.file,NUMERIC_SORT[st2.sort],st2.order,pg0.offset,pg0.perPage);
        if(pageIds){
          const map=loadRows(cfg.file,pageIds.ids);
          if(map){rows=pageIds.ids.map(id=>map.get(id)).filter(Boolean);
            total=pageIds.total;rowsSliced=true;}
        }
      }
      if(!rows&&!q.q&&!sortState(q).sort&&!rangeKeys.length
         &&(filterKeys.length===0||pf)&&RAW_FIRST_OK.has(table)){
        let t=filterKeys.length===0?dataStore.COUNTS[cfg.file]:null;
        if(pf){
          const counts=relatedCountsFor(PARENT_TABLE[pf],{id:q[pf]});
          t=counts?counts[table]:null;
        }
        if(t!=null){
          const pg0=pageInfo(q,t);
          const need=pg0.offset+pg0.perPage;
          {
            const cacheKey=table+'|'+(pf?pf+'='+q[pf]:'')+'|'+pg0.offset+'|'+pg0.perPage;
            rows=listFirstCache.get(cacheKey)||null;
            if(rows)rowsSliced=true;
            if(!rows){
              if(pf){
                const ctx=ancestorCtx(pf,q[pf]);
                const ids=[...ctx.setFor(table)].sort((a,b)=>a-b)
                  .slice(pg0.offset,pg0.offset+pg0.perPage);
                const map=loadRows(cfg.file,ids);
                rows=map?ids.map(id=>map.get(id)).filter(Boolean):null;
                if(rows)rowsSliced=true;
              }else{
                rows=dataStore.rowsSlice(cfg.file,pg0.offset,pg0.perPage,hydrate);
                rowsSliced=true;
              }
              if(rows)lruSet(listFirstCache,cacheKey,rows,128);
            }
            if(rows)total=t;
          }
        }
      }
    }
    if(!rows){
      // Start from candidate/range ids in SQL/index, not whole table.
      let startIds=null;
      if(q.q){
        const nt=String(q.q).normalize('NFC').trim().toLowerCase();
        const generic=GENERIC_TABLE[foldBn(nt)];
        const tokens=queryTokens(nt);
        if(generic!==table||generic==='villages'){
          if(tokens.length>=2)startIds=multiCandidateIds(table,tokens);
          else if(!(table==='rivers'&&RIVER_ALIAS[nt]))
            startIds=candidateIdSet(table,nt,foldTerm(nt));
        }
      }
      for(const f of cfg.filters){
        if(q[f]===undefined)continue;
        let ids=null;
        if(PARENT_FILTERS.has(f))ids=ancestorCtx(f,q[f]).setFor(table);
        else if(!CATEGORY_FIELDS.has(f)&&f!=='tag')
          ids=dataStore.idsWhereStored(cfg.file,f,String(q[f]));
        if(ids)startIds=startIds?new Set([...startIds].filter(id=>ids.has(id))):new Set(ids);
      }
      for(const f of rangeParams(table)){
        if(q[f]===undefined)continue;
        const field=f.replace(/^(min|max)_/,'');
        const lo=q['min_'+field]!==undefined?parseRangeValue(q['min_'+field]):null;
        const hi=q['max_'+field]!==undefined?parseRangeValue(q['max_'+field]):null;
        const ids=dataStore.rangeIds(table,cfg.file,field,lo,hi);
        if(ids)startIds=startIds?new Set([...startIds].filter(id=>ids.has(id))):ids;
      }
      if(startIds){
        const ids=[...startIds].sort((a,b)=>a-b);
        const map=loadRows(cfg.file,ids);
        rows=map?ids.map(id=>map.get(id)).filter(Boolean):load(cfg.file);
      }else rows=load(cfg.file);
      for(const f of cfg.filters)if(q[f]!==undefined)rows=applyFilter(rows,f,q[f],table);
      rows=applyRanges(table,rows,q);
      rows=qFilter(rows,q.q,table);
      rows=sortRows(table,rows,q);
      total=rows.length;
    }
    const parentHint=Object.keys(PARENT_TABLE).filter(f=>cfg.filters.includes(f)&&q[f])
      .map(f=>{const r=byId(PARENT_TABLE[f],q[f]);return r?nm(r):null;}).filter(Boolean).join(', ');
    const parentField=['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','special_unit_id','municipality_id','city_corporation_id','upazila_id','district_id','division_id']
      .find(f=>cfg.filters.includes(f)&&q[f]);
    const parentTable=parentField?PARENT_TABLE[parentField]:null;
    const parentRow=parentField?byId(parentTable,q[parentField]):null;
    const sentence=listSentence(table,total,parentRow);
    const title=isEn()
      ?`${cfg.pluralEn} (${cfg.pluralBn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`
      :`${cfg.pluralBn} (${cfg.pluralEn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`;
    const desc=isEn()
      ?`${sentence.replace(/:$/,'')}. The list with Bengali and English names and sources is given here.`
      :`${sentence.replace(/:$/,'')}। বাংলা ও ইংরেজি নামসহ তালিকা ও তথ্যসূত্র এখানে দেওয়া আছে।`;
    const pg=pageInfo(q,total);
    const filterParams={};for(const f of [...cfg.filters,...rangeParams(table)])if(q[f]!==undefined)filterParams[f]=q[f];
    const sortParams=sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{};
    const dirty=dirtyParams(q);
    const onlyPage=dirty.length===1&&dirty[0]==='page';
    const listNoindex=dirty.length>0&&!onlyPage;
    const canonQuery=onlyPage&&pg.page>1?'page='+pg.page:'';
    const jsonld={'@context':'https://schema.org','@graph':[
      {'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:L('বাংলাদেশ জিও','Bangladesh Geo'),item:SITE+'/'},
        {'@type':'ListItem',position:2,name:isEn()?cfg.pluralEn:cfg.pluralBn,item:SITE+'/'+table}]},
      itemListLd(table,rows,total,sentence.replace(/:$/,''),pg,rowsSliced)]};
    // Combined tab (Jumman, 2026-12-26): পোস্ট অফিস ও পোস্টকোড is ONE tab,
    // so its page shows BOTH lists — post offices first, then postcodes
    // (and the reverse on /postcodes). One search filters both; each list
    // paginates/sorts independently (page_postcodes / sort_postcodes …).
    const combined=table==='post-offices'?'postcodes':table==='postcodes'?'post-offices':null;
    let combinedHtml='',combinedState={},combinedApiParams=null;
    if(combined){
      let rows2=load(TABLES[combined].file);
      for(const f of TABLES[combined].filters)
        if(q[f]!==undefined)rows2=applyFilter(rows2,f,q[f],combined);
      rows2=qFilter(rows2,q.q,combined);
      const st2=sortState(q,'sort_'+combined,'order_'+combined);
      rows2=sortRows(combined,rows2,{sort:q['sort_'+combined],order:q['order_'+combined]});
      const total2=rows2.length,pg2=pageInfo(q,total2,'page_'+combined);
      if(pg2.page>1)combinedState['page_'+combined]=pg2.page;
      if(st2.sort){combinedState['sort_'+combined]=st2.sort;combinedState['order_'+combined]=st2.order;}
      const params2={...filterParams,...sortParams,...(q.q?{q:q.q}:{}),
        ...(q.perPage?{perPage:q.perPage}:{}),...(pg.page>1?{page:pg.page}:{}),...combinedState};
      const combinedFilters=new Set([...TABLES[combined].filters,...rangeParams(combined)]);
      combinedApiParams={...Object.fromEntries(Object.entries(filterParams).filter(([k])=>combinedFilters.has(k))),
        ...(q.q?{q:q.q}:{}),...(st2.sort?{sort:st2.sort,order:st2.order}:{}),
        ...(pg2.page>1?{page:pg2.page}:{}),...(pg2.perPage!==10?{perPage:pg2.perPage}:{})};
      // Empty second list (search/filter matched nothing) is hidden,
      // not shown as a 0-count section (Jumman, 2026-12-28).
      combinedHtml=total2?TR('rel-'+combined)
        +`<h3 class="section-title">${esc(isEn()?TABLES[combined].pluralEn:TABLES[combined].pluralBn)}</h3>`
        +sectionHead(`<p>${listSentenceHtml(combined,total2,parentRow,parentTable)}</p>`,'table-rel-'+combined,'sentence')
        +(isEn()
          ?`<p class="meta">Total <strong>${bnNum(total2)}</strong> · Page ${bnNum(pg2.page)}/${bnNum(pg2.totalPages)} · Showing ${bnNum(total2?pg2.offset+1:0)}–${bnNum(Math.min(pg2.offset+pg2.perPage,total2))}</p>`
          :`<p class="meta">মোট <strong>${bnNum(total2)}টি</strong> · পৃষ্ঠা ${bnNum(pg2.page)}/${bnNum(pg2.totalPages)} · দেখানো হচ্ছে ${bnNum(total2?pg2.offset+1:0)}–${bnNum(Math.min(pg2.offset+pg2.perPage,total2))}</p>`)
        +dataTable(combined,rows2,pg2,'/'+table,params2,
          {pageParam:'page_'+combined,sortParam:'sort_'+combined,orderParam:'order_'+combined,anchor:'table-rel-'+combined})
        +TRE:'';
    }
    const heading=combined?L('পোস্ট অফিস ও পোস্টকোডসমূহ','Post Offices & Postcodes')
      :(isEn()?cfg.pluralEn:cfg.pluralBn);
    out=render({title:(combined?`${heading} — Bangladesh Geo`:title)+(pg.page>1?L(` — পৃষ্ঠা ${bnNum(pg.page)}`,` — Page ${pg.page}`):''),description:desc,canonical:SITE+'/'+table+(canonQuery?'?'+canonQuery:''),noindex:listNoindex,jsonld,tab:TABLE_TAB[table]},
      `<section class="seo-prerender"><h2>${esc(heading)}</h2>`
      +pageSearchHtml('/'+table,{...filterParams,...sortParams,...Object.fromEntries(Object.entries(combinedState).filter(([k])=>!k.startsWith('page_'))),...(isEn()?{lang:'en'}:{})},q.q,
        combined?L('সব টেবিলে খুঁজুন…','Search all tables…'):L('এই তালিকায় খুঁজুন…','Search this list…'))
      +`${TR()}${combined?`<h3 class="section-title">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</h3>`+sectionHead(`<p>${listSentenceHtml(table,total,parentRow,parentTable)}</p>`,'table-main','sentence'):sectionHead(`<p>${listSentenceHtml(table,total,parentRow,parentTable)}</p>`,'table-main','sentence')}`
      +(table==='tourist-places'?touristFilter({...filterParams,...sortParams,...(q.q?{q:q.q}:{})},q.type,q.tag)
      :table==='forests'?forestFilter({...filterParams,...sortParams,...(q.q?{q:q.q}:{})},q.type):'')
      +(isEn()
        ?`<p class="meta">Total <strong>${bnNum(total)}</strong> · Page ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · Showing ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`
        :`<p class="meta">মোট <strong>${bnNum(total)}টি</strong> · পৃষ্ঠা ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · দেখানো হচ্ছে ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`)
      +`${linkList(table,rows,pg,'/'+table,{...filterParams,...sortParams,...combinedState,...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})},{anchor:'table-main',sliced:rowsSliced})}${TRE}`
      +combinedHtml
      +`<p>${esc(sourceLine(table))}</p>`
      +(combined?`<p>${esc(sourceLine(combined))}</p>`:'')
      +`<p>${apiLink(table,{...filterParams,...sortParams,...(q.q?{q:q.q}:{}),...(pg.page>1?{page:pg.page}:{}),...(pg.perPage!==10?{perPage:pg.perPage}:{})})}${combined?` · ${apiLink(combined,combinedApiParams,'JSON API ('+(isEn()?TABLES[combined].pluralEn:TABLES[combined].pluralBn)+')')}`:''}</p></section>`);
  }else if(Object.hasOwn(TABLES,parts[0])&&(parts.length===2||parts.length===3)){
    const table=parts[0],cfg=TABLES[table],row=byId(table,parts[1]);
    if(!row){
      out=errorPage(404,'পাওয়া যায়নি','Not found',
        'এই তথ্য পাওয়া যায়নি।','This record was not found.',table);
    }else{
      const chain=parents(table,row);
      const chainBn=chain.map(p=>nm(p.row)).filter(Boolean).join(', ');
      const otherName=isEn()?row.name_bn:row.name_en;
      const title=`${nm(row)}${otherName&&nm(row)!==otherName?' ('+otherName+')':''} — ${isEn()?cfg.en:cfg.bn}${chainBn?', '+chainBn:''} | Bangladesh Geo`;
      const desc=describe(table,row,chain);
      const crumbs=[{table:null,row:null,label:L('বাংলাদেশ জিও','Bangladesh Geo'),href:'/'+langQ()}]
        .concat(chain.slice().reverse().map(p=>({label:nm(p.row),href:detailPath(p.table,p.row)+langQ()})))
        .concat([{label:nm(row),href:detailPath(table,row)+langQ()}]);
      const jsonld={'@context':'https://schema.org','@graph':[
        {'@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.label,item:SITE+c.href}))},
        {'@type':'Place',name:nmEn(row),alternateName:nm(row),description:desc,url:SITE+detailPath(table,row),
         ...(chain.length?{containedInPlace:chain.map(p=>({'@type':'Place',name:nm(p.row),url:SITE+detailPath(p.table,p.row)}))}:{}),
         ...(row.latitude!=null&&row.longitude!=null?{geo:{'@type':'GeoCoordinates',latitude:row.latitude,longitude:row.longitude}}:{})},
        ...(whereQuestion(table,row,chain)?[{'@type':'FAQPage',mainEntity:[{'@type':'Question',name:whereQuestion(table,row,chain),acceptedAnswer:{'@type':'Answer',text:describeParts(table,row,chain)[0]}}]}]:[]),
      ]};
      // Every list that sits under this parent: child table first, then
      // the rest. Round 42: RELATED mirrors the API parent filters
      // exactly (every table whose API accepts this fk), and rows are
      // matched with matchesParent — the same derived-chain rule as
      // /api/<table>?<fk>= — so detail counts equal API filter counts.
      // Before, division/district/upazila pages hid unions/villages/
      // city-areas/municipality-areas/special-units, city-corporation
      // and municipality pages hid most of their lists, and direct-fk
      // matching undercounted derived rows (e.g. post offices under an
      // upazila via their thana). Dead entries with no such filter or
      // field (union/village/city-area -> postcodes/post-offices,
      // thana -> postcodes) are gone.
      let relatedHtml='';const extraCounts=[];
      const {fk,ch,relTables}=relatedTablesFor(table);
      // Precomputed counts (see RELATED note above); ?q= or a
      // missing counts file counts from the rows below.
      const counts=q.q?null:relatedCountsFor(table,row);
      let relData;
      if(counts){
        relData=relTables.filter(t=>counts[t]>0).map(t=>[t,null,counts[t]]);
      }else{
        const relKey=fk?table+':'+row.id:null;
        relData=relKey?relCache.get(relKey):null;
        if(!relData){
          relData=relTables.filter(t=>table!=='rivers')
            .map(t=>[t,relatedRowsFor(table,row,t)])
            .filter(([,rows])=>rows.length)
            .map(([t,rows])=>[t,rows,rows.length]);
          if(table==='rivers'){
            // Rivers are parents of their distributaries
            // (parent_river_id) and of the ports on them
            // (port_rivers junction; Jumman, 2026-12-26).
            const kids=relatedRowsFor(table,row,'rivers');
            if(kids.length)relData.push(['rivers',kids,kids.length]);
            const riverPorts=relatedRowsFor(table,row,'ports');
            if(riverPorts.length)relData.push(['ports',riverPorts,riverPorts.length]);
          }
          if(relKey)lruSet(relCache,relKey,relData,48);
        }
      }
      for(const [t,,count] of relData){
        const region=relatedRegion(ch,t);
        extraCounts.push([table==='rivers'&&t==='rivers'?L('শাখা নদীসমূহ','Distributaries')
          :(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn),
          // Explicit detail path (not bare #anchor): the count must
          // land on this page's related section even when copied,
          // middle-clicked, or clicked from a ?q=-filtered detail
          // where that section is hidden (Jumman, 2026-12-28).
          `<a href="${detailPath(table,row)}${langQ()}#table-${region}">${isEn()?bnNum(count):bnNum(count)+'টি'}</a>`]);}
      // Each related table paginates/sorts independently; child keeps
      // the plain ?page=&sort= names, tourist its touristPage/tsort.
      const detailParams=detailParamsFor(table,q,relData.map(([t])=>t));
      let shownRelated=0;
      const linkEntries=[];
      relData.forEach(([t,rows0,count])=>{
        if(!isInlineChild(table,t)){
          // Link-table row; with ?q= the count is the filtered
          // count and the link carries the same q, so they match.
          const n=q.q?qFilter(rows0||relatedRowsFor(table,row,t),q.q,t).length:count;
          if(n>0){linkEntries.push([t,n]);shownRelated++;}
          return;
        }
        const section=relatedSectionHtml(table,row,t,
          rows0,q,detailParams,counts?count:null);
        // Search-filtered empty related lists are hidden, not shown
        // as 0-count sections (Jumman, 2026-12-28).
        if(!section)return;
        shownRelated++;
        relatedHtml+=section.html;
        if(ch&&t===ch[0])jsonld['@graph'].push(itemListLd(t,section.rows,section.total,listSentence(t,section.total,row).replace(/:$/,''),section.pg));
      });
      if(linkEntries.length)relatedHtml+=relatedLinkTableHtml(table,row,linkEntries,q);
      const prerender=`<section class="seo-prerender"><nav aria-label="breadcrumb">`
        +crumbs.map(c=>`<a href="${c.href}">${esc(c.label)}</a>`).join(' › ')
        +`</nav><h2 class="detail-title">${esc(nm(row))}${otherName&&nm(row)!==otherName?' ('+esc(otherName)+')':''}</h2>`
        +detailFacts(table,row,extraCounts,chain,describeHtml(table,row,chain))
        +detailMapPlaceholder(row,chain)
        +(relData.length?pageSearchHtml(detailPath(table,row),
          {...Object.fromEntries(Object.entries(detailParams).filter(([k])=>k!=='q'&&!k.startsWith('page')&&k!=='touristPage')),
           ...(isEn()?{lang:'en'}:{})},q.q,L('সব টেবিলে খুঁজুন…','Search all tables…')):'')
        +(q.q&&relData.length&&!shownRelated
          ?`<p>${L('কিছু পাওয়া যায়নি। বানান বদলে আবার খুঁজুন।','Nothing found. Try a different spelling.')}</p>`:'')
        +relatedHtml
        // Table-level note (বিশেষ দ্রষ্টব্য / তথ্যসূত্র) belongs under the
        // list only, once at its end — never on a detail page (Jumman,
        // 2026-12-27). Row-specific facts above stay.
        +`<p><a href="/api/${table}/${row.id}">JSON API</a> · <a href="/${table}${langQ()}">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</a></p></section>`;
      out=render({title,description:desc,canonical:SITE+detailPath(table,row),noindex:dirtyParams(q).length>0,jsonld,tab:TABLE_TAB[table]},prerender);
    }
  }else if(parts.length){
    out=errorPage(404,'পাওয়া যায়নি','Not found',
      'এই পৃষ্ঠাটি পাওয়া যায়নি।','This page was not found.',null);
  }else{
    out=render({title:L('বাংলাদেশ জিও — Bangladesh Geo | গ্রাম, নদী, ভ্রমণের জায়গাসহ বাংলাদেশের উন্মুক্ত তথ্য',
        'Bangladesh Geo — বাংলাদেশ জিও | Open data on Bangladesh: villages, rivers, tourist places and more'),
      description:L('Bangladesh Geo — বিভাগ থেকে গ্রাম পর্যন্ত বাংলাদেশের প্রশাসনিক কাঠামোর উন্মুক্ত তথ্য: ৯০,০৪৯ গ্রাম, ৪,৫৮২ ইউনিয়ন, ৬৩৯ থানা; সঙ্গে ১,৪১৫ নদী, ৩১৩ হাওর, ২,২৪৮ ভ্রমণের জায়গা, ৯,৭৮৮ পোস্ট অফিস, ৫৭১ রেলস্টেশন ও ১৮১ বিশ্ববিদ্যালয়, প্রতিটি তার parent জায়গার সঙ্গে যুক্ত। Bilingual relational dataset, free API ও UI।',
        'Bangladesh Geo — open data on the administrative structure of Bangladesh from division to village: 90,049 villages, 4,582 unions, 639 thanas; plus 1,415 rivers, 313 haors, 2,248 tourist places, 9,788 post offices, 571 railway stations and 181 universities, each linked to its parent place. Bilingual relational dataset with free API and UI.'),
      canonical:SITE+'/',noindex:dirtyParams(q).length>0},
      `<section class="seo-prerender"><h2>${L('বিভাগসমূহ','Divisions')}</h2>`
      +pageSearchHtml('/',{...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(isEn()?{lang:'en'}:{})},q.q,L('এই তালিকায় খুঁজুন…','Search this list…'))
      +`${TR()}${sectionHead(`<p>${listSentenceHtml('divisions',qFilter(load('divisions'),q.q,'divisions').length,null,null)}</p>`,'table-main','sentence')}`
      +dataTable('divisions',sortRows('divisions',qFilter(load('divisions'),q.q,'divisions'),q),pageInfo(q,qFilter(load('divisions'),q.q,'divisions').length),'/',{...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})},{anchor:'table-main'})
      +TRE+`<p>${esc(sourceLine('divisions'))}</p><p>${apiLink('divisions',{...(q.q?{q:q.q}:{}),...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...((parseInt(q.page,10)||1)>1?{page:parseInt(q.page,10)}:{}),...(q.perPage&&parseInt(q.perPage,10)!==10?{perPage:q.perPage}:{})})}</p></section>`);
  }
 }catch(e){
   // Never break the UI for SEO: fall back to plain shell.
   out={html:getTemplate(),status:200,noCache:true};
 }
 if(q.fragment==='table'&&out.status===200&&fragmentHtml===null){
   const name=(q.region||'').replace(/[^a-z-]/g,'');
   const re=name?new RegExp('<!--table-region-start:'+name+'-->([\\s\\S]*?)<!--table-region-end-->')
                :/<!--table-region-start:[a-z-]+-->([\s\S]*?)<!--table-region-end-->/;
   const m=out.html.match(re);
   out={html:m?m[1]:'',status:m?200:404};
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 // Error-fallback shell (exception) stays no-store; deterministic
 // 4xx are CDN-cached (data cannot change within a deployment).
 res.setHeader('Cache-Control',(out.status===200&&!out.noCache)?CACHE_OK
   :(out.status>=400&&out.status<500)?CACHE_CDN:'no-store');
 res.setHeader('ETag',etag);
 res.setHeader('Content-Length',Buffer.byteLength(out.html));
 if(out.status===200&&!out.noCache)
   lruSet(etagCache,req.url,{etag,length:Buffer.byteLength(out.html)},512);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(req.method==='HEAD'?'':out.html);
};

// For api-server/scripts/build-related-counts.js only (not HTTP).
module.exports._load=load;
module.exports._warmSearch=searchIndex; // server.js idle warmup
module.exports._TABLES=TABLES;
module.exports._matchesParent=matchesParent;
module.exports._RELATED=RELATED;
module.exports._DETAIL_FK=DETAIL_FK;
module.exports._byId=byId;
module.exports._CHAIN_LINKS=CHAIN_LINKS;
module.exports._PLURAL_FIELD=PLURAL_FIELD;
module.exports._sortRows=sortRows;
module.exports._areaStats=areaStats;
