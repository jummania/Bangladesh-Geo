// Server-side meta injection + crawler prerender for UI routes.
// UI URL mirrors API: /villages/8191 here, /api/villages/8191 for JSON.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SITE='https://geo.jummania.com';
// Data last-updated date (Jumman, 2026-12-26): shown as plain text in the
// footer so time-sensitive statuses (e.g. a port under construction) are
// not misleading later. Update this ONE constant when data changes;
// never render today's date automatically. shell.html/app.js carry the
// same text as fallback/JS-toggle mirror — keep them in sync.
const DATA_UPDATED='2026-12-28';
const lastUpdatedText=()=>{const [y,m,d]=DATA_UPDATED.split('-').map(Number);
 const bnM=['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
 const enM=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const bn=n=>String(n).replace(/\d/g,c=>'০১২৩৪৫৬৭৮৯'[c]);
 return isEn()?`Last updated: ${d} ${enM[m-1]} ${y}`:`সর্বশেষ হালনাগাদ: ${bn(d)} ${bnM[m-1]} ${bn(y)}`;};
const TABLES={
 divisions:{file:'divisions',filters:['formed_year'],bn:'বিভাগ',en:'Division',pluralBn:'বিভাগসমূহ',pluralEn:'Divisions'},
 districts:{file:'districts',filters:['division_id','formed_year'],bn:'জেলা',en:'District',pluralBn:'জেলাসমূহ',pluralEn:'Districts'},
 upazilas:{file:'upazilas',filters:['district_id','division_id','formed_year'],bn:'উপজেলা',en:'Upazila',pluralBn:'উপজেলাসমূহ',pluralEn:'Upazilas'},
 unions:{file:'unions',filters:['upazila_id','district_id','division_id'],bn:'ইউনিয়ন',en:'Union',pluralBn:'ইউনিয়নসমূহ',pluralEn:'Unions'},
 villages:{file:'villages',filters:['union_id','special_unit_id','upazila_id','district_id','division_id'],bn:'গ্রাম',en:'Village',pluralBn:'গ্রামসমূহ',pluralEn:'Villages'},
 'city-corporations':{file:'city_corporations',filters:['district_id','division_id','formed_year'],bn:'সিটি কর্পোরেশন',en:'City Corporation',pluralBn:'সিটি কর্পোরেশনসমূহ',pluralEn:'City Corporations'},
 'city-areas':{file:'city_areas',filters:['city_corporation_id','district_id','division_id','ward'],bn:'সিটি এলাকা',en:'City Area',pluralBn:'সিটি এলাকাসমূহ',pluralEn:'City Areas'},
 municipalities:{file:'municipalities',filters:['upazila_id','district_id','division_id'],bn:'পৌরসভা',en:'Municipality',pluralBn:'পৌরসভাসমূহ',pluralEn:'Municipalities'},
 'municipality-areas':{file:'municipality_areas',filters:['municipality_id','upazila_id','district_id','division_id','ward'],bn:'পৌর এলাকা',en:'Municipality Area',pluralBn:'পৌর এলাকাসমূহ',pluralEn:'Municipality Areas'},
 'special-units':{file:'special_units',filters:['upazila_id','district_id','division_id','type'],bn:'বিশেষ ইউনিট',en:'Special Unit',pluralBn:'বিশেষ ইউনিটসমূহ',pluralEn:'Special Units'},
 'mass-graves':{file:'mass_graves',filters:['village_id','city_area_id','municipality_area_id','union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type'],bn:'বধ্যভূমি ও গণকবর',en:'Killing Field & Mass Grave',pluralBn:'বধ্যভূমি ও গণকবর',pluralEn:'Killing Fields & Mass Graves'},
 postcodes:{file:'postcodes',filters:['upazila_id','district_id','division_id','postcode'],bn:'পোস্টকোড',en:'Postcode',pluralBn:'পোস্টকোডসমূহ',pluralEn:'Postcodes'},
 thanas:{file:'thanas',filters:['upazila_id','city_corporation_id','district_id','division_id','type_bn'],bn:'থানা',en:'Thana',pluralBn:'থানাসমূহ',pluralEn:'Thanas'},
 'post-offices':{file:'post_offices',filters:['thana_id','upazila_id','city_corporation_id','district_id','division_id','postcode_id','postcode','type'],bn:'পোস্ট অফিস',en:'Post Office',pluralBn:'পোস্ট অফিসসমূহ',pluralEn:'Post Offices'},
 'tourist-places':{file:'tourist_places',filters:['village_id','city_area_id','municipality_area_id','union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id'],bn:'ভ্রমণের জায়গা',en:'Tourist Place',pluralBn:'ভ্রমণের জায়গাসমূহ',pluralEn:'Tourist Places'},
 rivers:{file:'rivers',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','parent_river_id','length_km','source_mouth','outfall_mouth'],bn:'নদী',en:'River',pluralBn:'নদীসমূহ',pluralEn:'Rivers'},
 haors:{file:'haors',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha'],bn:'হাওর',en:'Haor',pluralBn:'হাওরসমূহ',pluralEn:'Haors'},
 bils:{file:'bils',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha'],bn:'বিল',en:'Bil',pluralBn:'বিলসমূহ',pluralEn:'Bils'},
 islands:{file:'islands',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','status','area_ha'],bn:'দ্বীপ',en:'Island',pluralBn:'দ্বীপসমূহ',pluralEn:'Islands'},
 chars:{file:'chars',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','type','area_ha'],bn:'চর',en:'Char',pluralBn:'চরসমূহ',pluralEn:'Chars'},
 hills:{file:'hills',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','height_m'],bn:'পাহাড়',en:'Hill',pluralBn:'পাহাড়সমূহ',pluralEn:'Hills'},
 waterfalls:{file:'waterfalls',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids'],bn:'ঝরনা',en:'Waterfall',pluralBn:'ঝরনাসমূহ',pluralEn:'Waterfalls'},
 forests:{file:'forests',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','type','area_ha','established_year'],bn:'বন ও জাতীয় উদ্যান',en:'Forest & National Park',pluralBn:'বন ও জাতীয় উদ্যানসমূহ',pluralEn:'Forests & National Parks'},
 'railway-stations':{file:'railway_stations',filters:['village_id','city_area_id','municipality_area_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','station_code','type','status_bn','train_count','platforms','tracks','parking','bicycle','disabled_access','line_en','line_bn','opened_year','closed_year'],bn:'রেলস্টেশন',en:'Railway Station',pluralBn:'রেলস্টেশনসমূহ',pluralEn:'Railway Stations'},
 airports:{file:'airports',filters:['village_id','city_area_id','municipality_area_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','type','operator_en','elevation_m','authority'],bn:'বিমানবন্দর',en:'Airport',pluralBn:'বিমানবন্দরসমূহ',pluralEn:'Airports'},
 ports:{file:'ports',filters:['village_id','city_area_id','municipality_area_id','union_id','union_ids','thana_id','thana_ids','municipality_id','municipality_ids','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','river_ids','type','status'],bn:'নদী-বন্দর',en:'River Port',pluralBn:'নদী-বন্দরসমূহ',pluralEn:'River Ports'},
 'health-facilities':{file:'health_facilities',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','code','type','type_bn','agency','is_private','beds'],bn:'স্বাস্থ্য প্রতিষ্ঠান',en:'Health Facility',pluralBn:'স্বাস্থ্য প্রতিষ্ঠানসমূহ',pluralEn:'Health Facilities'},
 'education-institutions':{file:'education_institutions',filters:['thana_id','upazila_id','district_id','division_id','eiin','type','level','management','is_mpo','post_office_en'],bn:'শিক্ষা প্রতিষ্ঠান',en:'Education Institution',pluralBn:'শিক্ষা প্রতিষ্ঠানসমূহ',pluralEn:'Education Institutions'},
 'primary-schools':{file:'primary_schools',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','code','type','teachers','students','cluster_en','cluster_bn'],bn:'সরকারি প্রাথমিক বিদ্যালয়',en:'Govt. Primary School',pluralBn:'সরকারি প্রাথমিক বিদ্যালয়সমূহ',pluralEn:'Govt. Primary Schools'},
 'power-plants':{file:'power_plants',filters:['union_id','thana_id','municipality_id','upazila_id','district_id','division_id','fuel','owner_en','ownership','status','capacity_mw'],bn:'বিদ্যুৎকেন্দ্র',en:'Power Plant',pluralBn:'বিদ্যুৎকেন্দ্রসমূহ',pluralEn:'Power Plants'},
 cantonments:{file:'cantonments',filters:['union_id','thana_id','upazila_id','district_id','division_id'],bn:'সেনানিবাস',en:'Cantonment',pluralBn:'সেনানিবাসসমূহ',pluralEn:'Cantonments'},
 'bank-branches':{file:'bank_branches',filters:['thana_id','upazila_id','district_id','division_id','bank_en','bank_code','branch_code','is_head_office'],bn:'ব্যাংক শাখা',en:'Bank Branch',pluralBn:'ব্যাংক শাখাসমূহ',pluralEn:'Bank Branches'},
 'medical-colleges':{file:'medical_colleges',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type','seats'],bn:'মেডিকেল কলেজ',en:'Medical College',pluralBn:'মেডিকেল কলেজসমূহ',pluralEn:'Medical Colleges'},
 'gas-fields':{file:'gas_fields',filters:['union_id','thana_id','upazila_id','district_id','division_id','status','discovery_year'],bn:'গ্যাসক্ষেত্র',en:'Gas Field',pluralBn:'গ্যাসক্ষেত্রসমূহ',pluralEn:'Gas Fields'},
 'gi-products':{file:'gi_products',filters:['union_id','thana_id','upazila_id','district_id','division_id','application_year','certificate_year'],bn:'ভৌগোলিক নির্দেশক পণ্য',en:'GI Product',pluralBn:'ভৌগোলিক নির্দেশক পণ্যসমূহ',pluralEn:'GI Products'},
 'export-processing-zones':{file:'export_processing_zones',filters:['union_id','thana_id','upazila_id','district_id','division_id','type','status','established_year','area_acres'],bn:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল',en:'Export Processing Zone',pluralBn:'রপ্তানি প্রক্রিয়াকরণ অঞ্চলসমূহ',pluralEn:'Export Processing Zones'},
 'weather-stations':{file:'weather_stations',filters:['union_id','thana_id','upazila_id','district_id','division_id','established_year','altitude_m'],bn:'আবহাওয়া কেন্দ্র',en:'Weather Station',pluralBn:'আবহাওয়া কেন্দ্রসমূহ',pluralEn:'Weather Stations'},
 universities:{file:'universities',filters:['village_id','city_area_id','municipality_area_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','type','eiin','established_year'],bn:'বিশ্ববিদ্যালয়',en:'University',pluralBn:'বিশ্ববিদ্যালয়সমূহ',pluralEn:'Universities'},
};
const TABLE_TAB={divisions:'browse',districts:'districts',upazilas:'upazilas',unions:'unions',villages:'villages',
 'city-corporations':'city','city-areas':'city-areas',municipalities:'municipality','municipality-areas':'municipality-areas',
 'special-units':'special','mass-graves':'massgraves',postcodes:'postcodes',thanas:'thanas','post-offices':'postcodes','tourist-places':'tourist',rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',chars:'chars',hills:'hills',waterfalls:'waterfalls',forests:'forests','railway-stations':'railway-stations',airports:'airports',ports:'ports',universities:'universities','health-facilities':'health-facilities','medical-colleges':'medical-colleges','gas-fields':'gas-fields','gi-products':'gi-products','export-processing-zones':'export-processing-zones','weather-stations':'weather-stations','education-institutions':'education-institutions','primary-schools':'primary-schools','bank-branches':'bank-branches',cantonments:'cantonments','power-plants':'power-plants'};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
};
const cache={};
// Lightweight (2026-12-28): detail related lists filter ~38 tables
// (287k rows) per request. Data only changes on redeploy (new
// process), so memoize per detail page, capped; rows are references
// into the already-loaded tables, sort/filter never mutate them.
const relCache=new Map();
const collator=new Intl.Collator('bn',{numeric:true});
const bnFmt=new Intl.NumberFormat('bn-BD');
function load(name){
 if(cache[name])return cache[name];
 const dir=path.join(__dirname,'..','data');
 const parts=(load._files||(load._files=fs.readdirSync(dir))).filter(f=>f.startsWith(name+'.json.gz.part')).sort();
 const gz=parts.length?Buffer.concat(parts.map(f=>fs.readFileSync(path.join(dir,f))))
   :fs.readFileSync(path.join(dir,name+'.json.gz'));
 const data=JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
 cache[name]=data;hydrate(name,data);return data;
}
// Field order (Jumman, 2026-12-27): id first, then parent ids
// smallest-to-largest (village/city-area/municipality-area -> union/
// thana/municipality -> upazila -> city corporation -> district ->
// division), then name_bn/name_en and the rest. Stored JSON/CSV/SQL
// already follow it; derived/enriched fields are placed by this too.
const FIELD_ORDER=['id','village_id','city_area_id','municipality_area_id','union_id','union_bn','union_en','union_ids','thana_id','thana_bn','thana_en','thana_ids','thana_resolved_id','municipality_id','municipality_bn','municipality_en','municipality_ids','special_unit_id','upazila_id','upazila_bn','upazila_en','upazila_ids','city_corporation_id','city_corporation_bn','city_corporation_en','district_id','district_bn','district_en','district_ids','division_id','division_bn','division_en','division_ids','parent_river_id','parent_river_bn','parent_river_en','river_id','river_ids','rivers','postcode_id','postcode','name_bn','name_en','registered_name_bn','registered_name_en','type','type_bn','type_en'];
const FIELD_RANK=new Map(FIELD_ORDER.map((k,i)=>[k,i]));FIELD_RANK.set('nearest_parent',1000);
function reorderRow(row){
 // Stored rows already follow the order; sorting 90k villages on
 // every cold load was pure waste. Stable sort would keep a
 // rank-sorted row as-is, so skipping is identical.
 let prev=-1,ordered=true;
 for(const k of Object.keys(row)){const r=FIELD_RANK.get(k)??100;if(r<prev){ordered=false;break;}prev=r;}
 if(ordered)return row;
 const entries=Object.entries(row).sort((a,b)=>(FIELD_RANK.get(a[0])??100)-(FIELD_RANK.get(b[0])??100));
 for(const k of Object.keys(row))delete row[k];
 for(const [k,v] of entries)row[k]=v;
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
 for(const r of data)reorderRow(r);
 return data;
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
// Detail URL slug (Jumman, 2026-12-28): /<table>/<id>/<name-en-slug>,
// e.g. /divisions/6/sylhet. The id stays the identity (same-name places
// never collide); the slug is name_en lowercased, hyphenated, derived
// only from the stored English name — never transliterated/guessed.
// Rows with no name_en (rivers, waterfalls, most haors/mass-graves/
// tourist places) keep the plain /<table>/<id> canonical URL. Any
// wrong/missing/extra slug 301s to the one canonical form; the JSON
// API URL (/api/<table>/<id>) is unchanged.
const slugOf=row=>{
 if(!row||!row.name_en)return null;
 const slug=String(row.name_en).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/&/g,' and ').replace(/['\u2019]/g,'')
  .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 return slug||null;};
const detailPath=(table,row)=>row?'/'+table+'/'+row.id+(slugOf(row)?'/'+slugOf(row):''):null;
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
 municipality_area_id:'municipality-areas',union_id:'unions',
 special_unit_id:'special-units',municipality_id:'municipalities',
 city_corporation_id:'city-corporations',thana_id:'thanas',
 upazila_id:'upazilas',district_id:'districts',postcode_id:'postcodes',
 union_ids:'unions',thana_ids:'thanas',municipality_ids:'municipalities'};
const CHAIN_ENTRIES=Object.entries(CHAIN_LINKS); // hoisted: villages filter scans 90,049 rows
const PLURAL_FIELD={division_id:'division_ids',district_id:'district_ids',
 upazila_id:'upazila_ids',union_id:'union_ids',thana_id:'thana_ids',
 municipality_id:'municipality_ids'};
const parentMatchCache=new WeakMap(); // shared parent rows (one union -> ~20 villages)
function matchesParent(row,field,value,depth){
 depth=depth||0;
 let cacheKey=null,cached=null;
 if(depth>0){cacheKey=field+'='+value;cached=parentMatchCache.get(row);
   if(cached&&cached.has(cacheKey))return cached.get(cacheKey);}
 let result=false;
 if(row[field]!=null&&String(row[field])===String(value))result=true;
 else{
   const plural=PLURAL_FIELD[field]&&row[PLURAL_FIELD[field]];
   if(Array.isArray(plural)&&plural.map(String).includes(String(value)))result=true;
   else if(depth<6){
     for(const [link,table] of CHAIN_ENTRIES){
       if(link===field||row[link]==null||!TABLES[table])continue;
       const ids=Array.isArray(row[link])?row[link]:[row[link]];
       for(const id of ids){
         const parent=byId(table,id);
         if(parent&&matchesParent(parent,field,value,depth+1)){result=true;break;}
       }
       if(result)break;
     }
   }
 }
 if(cacheKey){if(!cached){cached=new Map();parentMatchCache.set(row,cached);}cached.set(cacheKey,result);}
 return result;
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
 'village_id','city_area_id','municipality_area_id','special_unit_id']);
// Round 61 (mirrors handler.js): type/status filters exist on every
// table carrying the field and match exact category labels/aliases
// (round 60 search semantics), not raw-string equality -- ?type=
// সরকারি/public/Public all mean the same 61 universities, and a
// known-but-unsupported category param is now a 400 instead of the
// silent unfiltered list (?status= on islands showed all 108).
const applyFilter=(rows,f,value)=>{
 if(CATEGORY_FIELDS.has(f)){
   const term=String(value).normalize('NFC').trim().toLowerCase(),ft=foldTerm(term);
   return rows.filter(r=>{const v=categoryVals(r,f);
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
const fmtDec=(v,d)=>new Intl.NumberFormat(isEn()?'en-US':'bn-BD',{minimumFractionDigits:d,maximumFractionDigits:d}).format(Number(v));
// Nonzero share never rounds to 0%: below 0.01% it reads <0.01%
// (89,051 of 90,049 villages showed দেশের ০% / 0.00% before).
const sharePct=v=>v>0&&v<0.01?'<'+fmtDec(0.01,2):fmtDec(v,2);
const SOURCES={
 postcodes:'তথ্যসূত্র: বাংলাদেশ ডাক বিভাগ (bdpost.gov.bd) ও ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম একডাক (ekdak.com) তালিকার সঙ্গে যাচাই করা পোস্টকোড; আনুমানিক অক্ষাংশ-দ্রাঘিমাংশ GeoNames (CC BY 4.0, geonames.org) থেকে যাচাই করে।',
 thanas:'তথ্যসূত্র: নতুন থানা NICAR অনুমোদন অনুযায়ী (সরকারি); মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া — সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত পাওয়া যায়নি।',
 'post-offices':'তথ্যসূত্র: একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্মের পোস্ট অফিস তালিকা (৯,৭৮৮টি); বাংলা নাম যাচাই করা সূত্র থেকে; যাচাই হয়নি এমন নাম জানা নেই।',
 'mass-graves':'তথ্যসূত্র: মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের বধ্যভূমি ও গণকবরের তালিকা (সরকারি); সহায়ক সংগ্রামের নোটবুক।',
 'tourist-places':'তথ্যসূত্র: বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর ও Beautiful Bangladesh (সরকারি); সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24 ও TravelerBD।',
 haors:'বিশেষ দ্রষ্টব্য: এই তালিকা মৎস্য অধিদপ্তরের "হাওড় সংক্রান্ত তথ্য" ছক অনুযায়ী (হালনাগাদ ২৩ জুন ২০২৫, fisheries.gov.bd), ৭ জেলার ৩০৯টি হাওর, সঙ্গে হাওর বোর্ডের Master Plan (২০১২, DBHWD Dec 2016) থেকে সাম্প্রতিক অস্তিত্ব যাচাই করা আরও ৫টি — মোট ৩১৩টি। Master Plan অনুযায়ী হাওর ৩৭৩টি; দুই সরকারি তালিকার সংখ্যায় অমিল আছে, বাকিগুলো যাচাইাধীন।',
 bils:'বিশেষ দ্রষ্টব্য: এই তালিকা DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD তথ্য) অনুযায়ী চিহ্নিত ২,৮৪৪টি বিল (Annexure 4-এর ২,৮২৫ + উইকিপিডিয়া ও আদার ব্যাপারী থেকে যাচাই করা ১৯) — দেশের সব বিল নয়; সরকারি হিসাবে বিলের সংখ্যা অনেক বেশি (হাওর অঞ্চলেই প্রায় ৬,৩০০, FAP 6 1994)।',
 islands:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) অনুযায়ী উপকূলীয় দ্বীপ — পুরোনো তথ্য, ভাঙন ও পলিতে দ্বীপ-চর বদলায়; দেশের সব দ্বীপ নয়; একটি বিলীন দ্বীপ (পূর্বাশা) detail-এ চিহ্নিত আছে।',
 chars:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory (Mar 2002) অনুযায়ী উপকূলীয় চর (বিচ্ছিন্ন ও সংলগ্ন) — পুরোনো তথ্য, চর ভাঙে ও গড়ে; অভ্যন্তরীণ নদীর চর এতে নেই, দেশের সব চর নয়।',
 hills:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ পাহাড়-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার পর্বতের তালিকা ও বিষয়শ্রেণী অনুযায়ী। উচ্চতা GPS-ভিত্তিক; সরকারিভাবে স্বীকৃত সর্বোচ্চ চূড়া তাজিং ডং (বিজয়), GPS মাপে সাকা হাফং সর্বোচ্চ।',
 waterfalls:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ ঝরনা-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার জলপ্রপাত বিষয়শ্রেণী অনুযায়ী, অবস্থান যাচাই করা।',
 forests:'বিশেষ দ্রষ্টব্য: স্থলভাগের সংরক্ষিত বনাঞ্চল — জাতীয় উদ্যান ১৯, বন্যপ্রাণী অভয়ারণ্য ১৯, ইকোপার্ক ১০, সাফারি পার্ক ২ ও অন্যান্য ৩; বন অধিদপ্তরের ঘোষণা অনুযায়ী (উইকিপিডিয়া তালিকা)। সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য এতে নেই।',
 'railway-stations':'বিশেষ দ্রষ্টব্য: ট্রেন সংখ্যা বাংলাদেশ রেলওয়ের app.rail.bd (সরকারি) থেকে; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD মিলিয়ে ৫৭১টি — সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা প্রকাশিত নেই; নিষ্ক্রিয়/বন্ধ স্টেশনও তালিকায় আছে, অবস্থা detail-এ চিহ্নিত।',
 airports:'বিশেষ দ্রষ্টব্য: বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) অনুযায়ী; আন্তর্জাতিক ৩, অভ্যন্তরীণ চালু ৫, পূর্বানুমতি ৩, সেবা নেই ৩, প্রস্তাবিত ১।',
 ports:'বিশেষ দ্রষ্টব্য: সমুদ্রবন্দর ৪, স্থলবন্দর ২৪ (ঘোষিত; চিলাহাটি, দৌলতগঞ্জ ও তেগামুখ বন্ধ, বাল্লা স্থগিত — অবস্থা কলামে চিহ্নিত), নদীবন্দর ৫৬ — সংশ্লিষ্ট কর্তৃপক্ষের তালিকা অনুযায়ী।',
 'education-institutions':'তথ্যসূত্র: বাংলাদেশ শিক্ষাতথ্য ও পরিসংখ্যান ব্যুরো (BANBEIS) শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ (banbeis.gov.bd) — স্কুল ১৯,৭১৮, মাদ্রাসা ৯,২৫৯, কলেজ ৩,৩৬২, স্কুল ও কলেজ ১,৫১৪, কারিগরি ২,৩৫৩, প্রফেশনাল ১৭৩, সরকারি বিশ্ববিদ্যালয় ৪৭, বেসরকারি বিশ্ববিদ্যালয় ১০৮; EIIN duplicate ৩২৮ বাদে মোট ৩৬,৫৩৪টি। নাম শুধু ইংরেজিতে (BANBEIS-এ বাংলা নাম নেই), email প্রকাশ করা হয়নি; parent থানা/উপজেলা নাম মিলিয়ে (থানা ৩৩,৬২১, উপজেলা ২,৭৯৫, শুধু জেলা ১১৮)। প্রাথমিক বিদ্যালয়ের আলাদা তালিকা BANBEIS Excel-এ নেই। বিশ্ববিদ্যালয়ের হালনাগাদ তালিকা UGC অনুযায়ী বিশ্ববিদ্যালয়সমূহে (১৮১টি)। সরকারি প্রাথমিক বিদ্যালয়ের তালিকা সরকারি প্রাথমিক বিদ্যালয়সমূহে (৬৫,৫৬৯টি, IPEMIS)।',
 'primary-schools':'তথ্যসূত্র: প্রাথমিক শিক্ষা অধিদপ্তরের IPEMIS বিদ্যালয় তালিকা (ipemis.dpe.gov.bd/search-school), ২৮ ডিসেম্বর ২০২৬ সংগৃহীত — সরকারি প্রাথমিক বিদ্যালয় ৩৯,১৬০, সদ্য জাতীয়করণকৃত বিদ্যালয় ২৬,৩৪৪, পরীক্ষণ বিদ্যালয় ৬৫; মোট ৬৫,৫৬৯টি। শিক্ষক ৩,৭২,৯৮০ জন, শিক্ষার্থী ১,০০,০২,২০৪ জন (১০টি বিদ্যালয়ে শিক্ষার্থী সংখ্যা নেই) — IPEMIS-এর সরকারি মোটের সঙ্গে মিলেছে। বেসরকারি ও কিন্ডারগার্টেন বিদ্যালয় এই তালিকায় নেই। parent সবচেয়ে ছোট মিলানো স্তর (ইউনিয়ন ৫৫,১২৫, পৌরসভা ৩,৫২১, থানা ৬১৯, সিটি কর্পোরেশন ৮৩৬, উপজেলা ৫,২৭৪, শুধু জেলা ১৯৪)।',
 'power-plants':'তথ্যসূত্র: বাংলাদেশ বিদ্যুৎ উন্নয়ন বোর্ডের (BPDB) দৈনিক বিদ্যুৎ উৎপাদন প্রতিবেদন, ২১ নভেম্বর ২০২৬ — “Plants in operation” তালিকা মূল সূত্র। আমাদের কাছে তালিকাভুক্ত ১৩৬টি বিদ্যুৎকেন্দ্র/ব্লক (চালু ১৩৫টি, রূপপুর পারমাণবিক বিদ্যুৎ কেন্দ্রের প্রথম ইউনিট পরীক্ষামূলক চালু), মোট স্থাপিত ক্ষমতা ২৭,৬৪৫ মেগাওয়াট। এক সারি = BPDB রেজিস্টারের একটি এন্ট্রি/ব্লক; একই ক্রমিকের a/b উপ-ইউনিট একত্র করা হয়েছে। আমদানি করা বিদ্যুৎ (আদানি গোড্ডা, ভারত; ভেড়ামারা HVDC; ত্রিপুরা; নেপাল), ক্যাপটিভ কেন্দ্র (মালঞ্চ), কমিশনিং পর্যায়ের রূপসা ৮০০ মেগাওয়াট এবং চুক্তি-মেয়াদোত্তীর্ণ কেন্দ্র (মেঘনাঘাট MPL ৪৫০, সিরাজগঞ্জ ২ মেগাওয়াট বায়ু) ধরা হয়নি। বাংলা নাম শুধু যাচাই করা ক্ষেত্রে দেওয়া, বাকিগুলোতে নেই। অবস্থান (সবচেয়ে ছোট parent) সহায়ক সূত্রে যাচাই করা; যেখানে উপজেলার নিচে যাচাই হয়নি সেখানে জেলাই parent।',
 cantonments:'তথ্যসূত্র: বাংলাদেশ সেনাবাহিনীর অফিসিয়াল Cantonment Locations তালিকা (join.army.mil.bd) মূল সূত্র — ২৭টি; সেখানে না থাকা যমুনা, মিঠামইন, বরিশাল ও পদ্মা সেনানিবাস প্রতিরক্ষা মন্ত্রণালয়ের ১২ মার্চ ২০২৫ নাম-পরিবর্তন প্রজ্ঞাপন অনুযায়ী (পূর্বনামসহ), লালমনিরহাট ও সিলেট সেনানিবাস ISPR-এর সরকারি প্রকাশনা অনুযায়ী এবং গুইমারা সেনানিবাস সহায়ক সূত্রে যাচাই করে যোগ করা — আমাদের কাছে তালিকাভুক্ত মোট ৩৪টি। সেনাবাহিনীর তালিকাটি পুরনো (নতুন সেনানিবাসগুলো নেই), তাই তালিকা সম্পূর্ণ বলে দাবি করা হচ্ছে না; বাংলাদেশ সামরিক একাডেমি (ভাটিয়ারী) শিক্ষাপ্রতিষ্ঠান বলে সেনানিবাস হিসেবে ধরা হয়নি। বরিশাল সেনানিবাস মূলত বাকেরগঞ্জ উপজেলার লেবুখালীতে, অংশ দুমকি-মির্জাগঞ্জ দিকেও বিস্তৃত।',
 'bank-branches':'তথ্যসূত্র: বাংলাদেশ ব্যাংক, Banking Statistics Division — List of Reporting Branches and their Code Numbers of All Scheduled Banks in Bangladesh as on 31 August 2026 (bb.org.bd/econdata/bs/geo_bank.pdf) — ৬১টি তফসিলি ব্যাংকের ১১,৫৩৩টি reporting branch, প্রধান কার্যালয় ৬০টি এর অন্তর্ভুক্ত। নাম শুধু ইংরেজিতে (সোর্সে বাংলা নাম নেই); sub-branch ও agent outlet এই তালিকায় নেই। parent থানা/উপজেলা নাম মিলিয়ে (থানা ১১,২২৭, উপজেলা ৩০৪, শুধু জেলা ২)।',
 'medical-colleges':'তথ্যসূত্র: স্বাস্থ্য শিক্ষা অধিদপ্তর (DGME) পোর্টালের সরকারি ও বেসরকারি মেডিকেল কলেজ তালিকা — সরকারি ৪০, বেসরকারি ৬৮, সশস্ত্র বাহিনী ৭, মোট ১১৫টি; আসন DGME তালিকা অনুযায়ী (৮টি সরকারি কলেজে ডেন্টাল ইউনিটের আসনসহ); বাংলা নাম সহায়ক বাংলা উইকিপিডিয়া থেকে; সর্বনিম্ন প্যারেন্ট যাচাই করা ঠিকানা থেকে (ইউনিয়ন ৮, থানা ৫০, পৌরসভা ১৫, উপজেলা ৩০, সিটি কর্পোরেশন ১১, শুধু জেলা ১)।',
 'gas-fields':'তথ্যসূত্র: বাংলাদেশ অর্থনৈতিক সমীক্ষা ২০২৪-ভিত্তিক NCTB পাঠ্যবইয়ের ২৯টি গ্যাসক্ষেত্রের তালিকা (উৎপাদন চলছে ২০, শুরু হয়নি ৪, স্থগিত ৫); আবিষ্কারের বছর ও সর্বনিম্ন অবস্থান সহায়ক সূত্র থেকে যাচাই করা; ছাতকের মূল অবস্থান দোয়ারাবাজার উপজেলার টেংরাটিলা; কুতুবদিয়া ও সাঙ্গু বঙ্গোপসাগরে সমুদ্রভিত্তিক ক্ষেত্র বলে নিকটবর্তী জেলাই parent, বিবরণে offshore অবস্থান দেওয়া।',
 'gi-products':'তথ্যসূত্র: পেটেন্ট, ডিজাইন ও ট্রেডমার্ক অধিদপ্তর (DPDT)-এর মঞ্জুরকৃত ভৌগোলিক নির্দেশক (GI) পণ্যের তালিকা — নিবন্ধন নং ১–৬৭; আবেদনের বছর DPDT অনুযায়ী, সনদের বছর সহায়ক বাংলা উইকিপিডিয়া থেকে; সবচেয়ে ছোট যাচাই করা parent: ইউনিয়ন ২, থানা ১, উপজেলা ১৩, জেলা ৪২, বিভাগ ৪; দেশব্যাপী ৫টি পণ্যের parent নেই; নামে শুধু পণ্য, জায়গা এলাকা/জেলা কলামে — পূর্ণ নিবন্ধিত নাম detail-এ।',
 'export-processing-zones':'তথ্যসূত্র: বাংলাদেশ রপ্তানি প্রক্রিয়াকরণ অঞ্চল কর্তৃপক্ষ (BEPZA) — চালু ৮টি EPZ ও ২টি BEPZA অর্থনৈতিক অঞ্চল; নির্মাণাধীন ও প্রস্তাবিত অঞ্চল এই তালিকায় নেই।',
 'weather-stations':'তথ্যসূত্র: বাংলাদেশ আবহাওয়া অধিদপ্তর (BMD), Changing Climate of Bangladesh (২০২৪) সারণি ১.১ (৩৫টি) ও BMD দৈনিক পূর্বাভাসের আরও ১৬টি — মোট ৫১টি পর্যবেক্ষণ কেন্দ্র, অক্ষাংশ-দ্রাঘিমাংশ ও প্রতিষ্ঠার বছরসহ।',
 'health-facilities':'তথ্যসূত্র: স্বাস্থ্য অধিদপ্তর (DGHS) Facility Registry — ৩৯,৪৫৮টি স্বাস্থ্য প্রতিষ্ঠান; parent সবচেয়ে ছোট মিলানো স্তর (ইউনিয়ন/থানা/পৌরসভা/উপজেলা/জেলা); ৩৪টি বড় প্রতিষ্ঠানের parent সহায়ক উইকিপিডিয়া/medic.bd ঠিকানা দিয়ে যাচাই করা, email/mobile প্রকাশ করা হয়নি।',
 universities:'বিশেষ দ্রষ্টব্য: UGC-র তালিকা অনুযায়ী সরকারি ৬১, বেসরকারি ১১৬, আন্তর্জাতিক ৩, সিবিএইচই ১ — মোট ১৮১টি; EIIN BANBEIS শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ থেকে (১৫৫টির, বাকি ২৬টি ওই তালিকায় নেই)।',
 rivers:'বিশেষ দ্রষ্টব্য: এই তালিকা সরকারি "বাংলাদেশের নদ-নদীর তালিকা" (১লা বৈশাখ ১৪৩২) অনুযায়ী — পানি সম্পদ মন্ত্রণালয়, নৌপরিবহন মন্ত্রণালয়, বাংলাদেশ পানি উন্নয়ন বোর্ড ও জাতীয় নদী রক্ষা কমিশনের যৌথ তালিকা, মোট ১,৪১৫টি নদী।',
};
const SOURCES_EN={
 postcodes:'Source: Postcodes cross-checked with Bangladesh Post (bdpost.gov.bd) and ekdak.com, the digital service platform of Bangladesh Post Office (Government of Bangladesh); approximate latitude-longitude from GeoNames (CC BY 4.0, geonames.org), validated.',
 thanas:'Source: new thanas per NICAR approvals (government); base list from supporting Bengali Wikipedia — no published official complete list found.',
 'post-offices':'Source: ekdak.com — digital service platform of Bangladesh Post Office (Government of Bangladesh), post office list (9,788); Bengali names from verified sources; where unverified, name not known.',
 'mass-graves':'Source: Ministry of Liberation War Affairs list of killing fields and mass graves (government); supporting Songramer Notebook.',
 'tourist-places':'Source: Bangladesh Parjatan Corporation (parjatan.gov.bd), Department of Archaeology and Beautiful Bangladesh (government); supporting VromonGuide, Bengali Wikipedia, Wikivoyage, Unseen Bangladesh, Goofly24 and TravelerBD.',
 haors:'Note: this list follows the Department of Fisheries haor table (updated 23 June 2025, fisheries.gov.bd) — 309 haors in 7 districts, plus 5 from the Haor Board Master Plan (2012, DBHWD Dec 2016) whose recent existence was verified — 313 total. The Master Plan counts 373; the two official lists differ and the rest remain under verification.',
 bils:'Note: 2,844 identified bils (2,825 from Annexure 4 + 19 verified from Wikipedia and Adar Bepari) from DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD data) — not all bils of the country; official estimates are far higher (about 6,300 in the haor region alone, FAP 6 1994).',
 islands:'Note: coastal islands from the PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) — old data; islands and chars change with erosion and accretion; not all islands of the country; one vanished island (Purbasha) is marked on its detail page.',
 chars:'Note: coastal chars (detached and attached) from the PDO-ICZM/WARPO Inventory (Mar 2002) — old data; chars erode and form anew; inland river chars are not included; not all chars of the country.',
 hills:'Note: no official complete hill list exists; this follows Bengali Wikipedia peak list and categories. Heights are GPS-based; officially recognised highest is Tazing Dong (Bijoy), by GPS Saka Haphong is highest.',
 waterfalls:'Note: no official complete waterfall list exists; this follows the Bengali Wikipedia waterfall category with verified locations.',
 forests:'Note: terrestrial protected forests — 19 national parks, 19 wildlife sanctuaries, 10 ecoparks, 2 safari parks, 3 others; per Forest Department declarations (Wikipedia list). Marine protected areas and dolphin sanctuaries are not included.',
 'railway-stations':'Note: train counts from Bangladesh Railway app.rail.bd (government); base list of 571 from supporting Bengali Wikipedia and RailTrack BD — no official complete station list is published; inactive/closed stations are included, with status marked on the detail page.',
 airports:'Note: per Civil Aviation Authority of Bangladesh (CAAB); 3 international, 5 domestic operational, 3 prior approval, 3 no service, 1 planned.',
 ports:'Note: 4 sea ports, 24 land ports (declared; Chilahati, Daulatganj and Tegamukh closed, Balla suspended — marked in the status column), 56 river ports — per respective authorities.',
 'education-institutions':'Source: Bangladesh Bureau of Educational Information and Statistics (BANBEIS) list of educational institutions 2024 (banbeis.gov.bd) — schools 19,718, madrasas 9,259, colleges 3,362, schools & colleges 1,514, technical 2,353, professional 173, public universities 47, private universities 108; 36,534 total after removing 328 duplicate EIIN rows. Names are English only (BANBEIS has no Bengali names); email not published; parent matched by thana/upazila name (thana 33,621, upazila 2,795, district-only 118). No separate primary-school list in the BANBEIS Excel files. For the current university list see Universities (181, per UGC). For government primary schools see Govt. Primary Schools (65,569, IPEMIS).',
 'primary-schools':'Source: Directorate of Primary Education IPEMIS school directory (ipemis.dpe.gov.bd/search-school), collected 28 December 2026 — Govt. Primary Schools 39,160, Newly Nationalized Schools 26,344, Experimental Schools 65; 65,569 total. Teachers 372,980, students 10,002,204 (student count missing for 10 schools) — matching the official IPEMIS totals. Private and kindergarten schools are not in this list. Smallest matched parent (union 55,125, municipality 3,521, thana 619, city corporation 836, upazila 5,274, district-only 194).',
 'power-plants':'Source: Bangladesh Power Development Board (BPDB) Daily Electricity Generation Report, 21 November 2026 — the “Plants in operation” register as base. 136 power plants/blocks listed with us (135 operating; Rooppur Nuclear Power Plant Unit 1 on test run), total installed capacity 27,645 MW. One row = one BPDB register entry/block; a/b sub-units under one serial are merged. Imported power (Adani Godda in India, Bheramara HVDC, Tripura, Nepal), the captive Malancha plant, the Rupsha 800 MW plant still commissioning, and contract-expired plants (Meghnaghat MPL 450 MW, Sirajganj 2 MW wind) are excluded. Bengali names are given only where verified. Location (smallest parent) verified from supporting sources; district is the parent where nothing smaller could be verified.',
 cantonments:'Source: Bangladesh Army official Cantonment Locations list (join.army.mil.bd) as base — 27; Jamuna, Mithamoin, Barishal and Padma cantonments, absent there, added per the Ministry of Defence renaming notification of 12 March 2025 (with former names), Lalmonirhat and Sylhet cantonments per official ISPR releases, and Guimara Cantonment verified from supporting sources — 34 listed with us. The Army list is old (newer cantonments missing), so completeness is not claimed; Bangladesh Military Academy (Bhatiari) is an academy, not counted as a cantonment. Barishal Cantonment is mainly in Bakerganj Upazila (Lebukhali), with part extending toward Dumki-Mirzaganj.',
 'bank-branches':'Source: Bangladesh Bank, Banking Statistics Division — List of Reporting Branches and their Code Numbers of All Scheduled Banks in Bangladesh as on 31 August 2026 (bb.org.bd/econdata/bs/geo_bank.pdf) — 11,533 reporting branches of 61 scheduled banks, including 60 head offices. Names are English only (the source has no Bengali names); sub-branches and agent outlets are not in this list. Parent matched by thana/upazila name (thana 11,227, upazila 304, district-only 2).',
 'medical-colleges':'Source: Directorate General of Medical Education (DGME) portal list of public and private medical colleges — 40 public, 68 private, 7 armed forces, 115 total; seats per DGME (including dental-unit seats at 8 public colleges); Bengali names from supporting Bengali Wikipedia; smallest parent from verified addresses (union 8, thana 50, municipality 15, upazila 30, city corporation 11, district-only 1).',
 'gas-fields':'Source: 29 gas fields listed in the NCTB textbook based on Bangladesh Economic Survey 2024 (20 producing, 4 not started, 5 postponed); discovery year and smallest verified location from supporting sources; Chhatak is mainly at Tengratila in Dowarabazar Upazila; Kutubdia and Sangu are offshore in the Bay of Bengal, so the nearest district is the parent and the offshore location is stated in the description.',
 'gi-products':'Source: Department of Patents, Designs and Trademarks (DPDT) granted geographical indication (GI) list — registration nos. 1-67; application year per DPDT, certificate year from supporting Bengali Wikipedia; smallest verified parent: union 2, thana 1, upazila 13, district 42, division 4; 5 nationwide products have no parent; the name is the product only, the place is in the area/district columns — the full registered name is on the detail page.',
 'export-processing-zones':'Source: Bangladesh Export Processing Zones Authority (BEPZA) — 8 operating EPZs, 2 BEPZA economic zones, 2 under development (Jashore, Patuakhali) and 2 planned (Rangpur, Sirajganj) — status shown.',
 'weather-stations':'Source: Bangladesh Meteorological Department (BMD), Changing Climate of Bangladesh (2024), Table 1.1 (35 observatories) plus 16 daily-reporting stations from the BMD forecast table — 51 total; coordinates from BAMIS where listed.',
 'health-facilities':'Source: Directorate General of Health Services (DGHS) Facility Registry — 39,458 health facilities; smallest matched parent (union/thana/municipality/upazila/district); parent of 34 major facilities verified from supporting Wikipedia/medic.bd addresses; email/mobile not published.',
 universities:'Note: per UGC list - 61 public, 116 private, 3 international, 1 CBHE - 181 in total; EIIN from BANBEIS list of educational institutions 2024 (155 of them; the other 26 are not in that list).',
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

let totalsCache=null;
function totals(){
 if(totalsCache)return totalsCache;
 // Precomputed totals (data/totals.json.gz, regenerate when data changes).
 try{const raw=load('totals');const T={};
   for(const [k,v] of Object.entries(raw))T[k]={population:v[0],households:v[1],
     population_male:v[2],population_female:v[3],population_hijra:v[4]};
   totalsCache=T;return T;}catch(e){/* fall through to compute */}
 const T={};const add=(t,id,r)=>{if(id==null)return;const k=t+':'+id;const o=T[k]||(T[k]={population:0,households:0,population_male:0,population_female:0,population_hijra:0});
  o.population+=Number(r.population)||0;o.households+=Number(r.households)||0;
  o.population_male+=Number(r.population_male)||0;o.population_female+=Number(r.population_female)||0;
  o.population_hijra+=Number(r.population_hijra)||0;};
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
function rowTotals(table,row){
 if(row.population!=null)return row;
 return totals()[table+':'+row.id]||null;
}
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
function describeParts(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${nm(row)} is ${/^[aeiou]/i.test(cfg.en)&&!/^(union|university)/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
  const locEn=row.location_text_en?row.location_text_en+' area, ':'';
  const flowEn=flowClause(table,row,false);
  if(flowEn)first+=flowEn;
  else if(chain.length||locEn)first+=`, located in ${locEn}${chain.map(p=>parentEn(p)).join(', ')}`;
  first+='.';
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
 first+='।';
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
function describeHtml(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${esc(nm(row))} is ${/^[aeiou]/i.test(cfg.en)&&!/^(union|university)/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
  const locEn=row.location_text_en?esc(row.location_text_en)+' area, ':'';
  const flowEnH=flowClause(table,row,true);
  if(flowEnH)first+=flowEnH;
  else if(chain.length||locEn)first+=`, located in ${locEn}${chain.map(p=>`<a href="${detailPath(p.table,p.row)}?lang=en">${esc(parentEn(p))}</a>`).join(', ')}`;
  first+='.';
  const prEn=table==='rivers'?byId('rivers',row.parent_river_id):null;
  if(prEn)first+=` It is a distributary of <a href="${detailPath('rivers',prEn)}?lang=en">${esc(nm(prEn))}</a>.`;
  return `<p class="detail-sentence">${first}</p>`;
 }
 let first=`${esc(nm(row))} একটি ${cfg.bn}`;
 const loc=row.location_text_bn?esc(locative(row.location_text_bn+' এলাকা'))+', ':'';
 const flowBnH=flowClause(table,row,true);
 if(flowBnH)first+=flowBnH;
 else if(chain.length||loc)first+=`, যা ${loc}${chain.map(p=>`<a href="${detailPath(p.table,p.row)}">${esc(parentLoc(p))}</a>`).join(', ')} অবস্থিত`;
 first+='।';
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
function areaStats(level){
 const divs=load('divisions'),dists=load('districts'),upas=load('upazilas'),
       unions=load('unions'),villages=load('villages'),tourist=load('tourist_places'),
       graves=load('mass_graves'),thanas=load('thanas'),postcodes=load('postcodes'),
       postOffices=load('post_offices');
 // Newer datasets (2026-12-26): many-to-many rows carry district_ids/
 // division_ids; a river/haor/bil spanning several districts is counted
 // in each one it flows through (basis note shown once on the page).
 const nature={rivers:load('rivers'),haors:load('haors'),bils:load('bils'),
   islands:load('islands'),chars:load('chars'),hills:load('hills'),
   waterfalls:load('waterfalls'),forests:load('forests')};
 const services={railway:load('railway_stations'),airports:load('airports'),
   ports:load('ports'),universities:load('universities')};
 const distDiv={},upaDist={},unionUpa={},specUpa={},ccDist={};
 for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
 for(const d of dists)distDiv[d.id]=d.division_id;
 for(const u of upas)upaDist[u.id]=u.district_id;
 for(const u of unions)unionUpa[u.id]=u.upazila_id;
 for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
 const villageUpa=v=>unionUpa[v.union_id]||specUpa[v.special_unit_id];
 const upaDiv=id=>distDiv[upaDist[id]],unionDiv=id=>upaDiv(unionUpa[id]);
 const keyOf={
  division:{district:d=>d.division_id,upazila:u=>distDiv[u.district_id],union:u=>upaDiv(u.upazila_id),
    village:v=>upaDiv(villageUpa(v)),tourist:t=>t.division_id,grave:g=>g.division_id,
    thana:t=>distDiv[t.district_id],postcode:t=>distDiv[t.district_id]},
  district:{district:d=>d.id,upazila:u=>u.district_id,union:u=>upaDist[u.upazila_id],
    village:v=>upaDist[villageUpa(v)],tourist:t=>t.district_id,grave:g=>g.district_id,
    thana:t=>t.district_id,postcode:t=>t.district_id}}[level];
 const count=(rows,fn)=>{const c={};for(const r of rows){const k=fn(r);if(k!=null)c[k]=(c[k]||0)+1;}return c;};
 const n={districts:count(dists,keyOf.district),upazilas:count(upas,keyOf.upazila),
   unions:count(unions,keyOf.union),villages:count(villages,keyOf.village),
   tourist:count(tourist,keyOf.tourist),graves:count(graves,keyOf.grave),
   thanas:count(thanas,keyOf.thana),postcodes:count(postcodes,keyOf.postcode),
   postOffices:count(postOffices,r=>level==='division'?r.division_id:r.district_id)};
 const idField=level==='division'?'division_ids':'district_ids';
 const countIds=rows=>{const c={};for(const r of rows)for(const k of new Set(r[idField]||[]))c[k]=(c[k]||0)+1;return c;};
 for(const [k,rows] of Object.entries(nature))n[k]=countIds(rows);
 for(const [k,rows] of Object.entries(services))n[k]=countIds(rows);
 // Newer single-parent tables (clickable audit 2026-12-28): placeCols
 // listed them but areaStats never counted them — analysis showed 0.
 // District/division derive from the smallest parent, same as lists.
 const thanaDist={};for(const t of load('thanas'))thanaDist[t.id]=t.district_id;
 const muniDist={};for(const m of load('municipalities'))muniDist[m.id]=upaDist[m.upazila_id];
 const districtOf=r=>r.district_id||(r.upazila_id&&upaDist[r.upazila_id])
   ||(r.union_id&&upaDist[unionUpa[r.union_id]])||(r.thana_id&&thanaDist[r.thana_id])
   ||(r.municipality_id&&muniDist[r.municipality_id])
   ||(r.city_corporation_id&&ccDist[r.city_corporation_id])||null;
 const newer={'health-facilities':load('health_facilities'),'medical-colleges':load('medical_colleges'),
   'gas-fields':load('gas_fields'),'gi-products':load('gi_products'),
   'export-processing-zones':load('export_processing_zones'),'weather-stations':load('weather_stations'),'education-institutions':load('education_institutions'),'primary-schools':load('primary_schools'),'bank-branches':load('bank_branches'),cantonments:load('cantonments'),'power-plants':load('power_plants')};
 for(const [k,rows] of Object.entries(newer))
   n[k]=count(rows,r=>{const d=districtOf(r);
     return level==='division'?(d?distDiv[d]:r.division_id||null):d;});
 const rows=level==='division'?divs:dists;
 const table=level==='division'?'divisions':'districts';
 return rows.map(d=>{const t=rowTotals(table,d)||{};
   const pop=t.population||0,hh=t.households||0;
   return {d,population:pop,households:hh,male:t.population_male||0,female:t.population_female||0,
     districts:n.districts[d.id]||0,upazilas:n.upazilas[d.id]||0,unions:n.unions[d.id]||0,
     villages:n.villages[d.id]||0,tourist:n.tourist[d.id]||0,graves:n.graves[d.id]||0,
     thanas:n.thanas[d.id]||0,postcodes:n.postcodes[d.id]||0,
     rivers:n.rivers[d.id]||0,haors:n.haors[d.id]||0,bils:n.bils[d.id]||0,
     islands:n.islands[d.id]||0,chars:n.chars[d.id]||0,hills:n.hills[d.id]||0,
     waterfalls:n.waterfalls[d.id]||0,forests:n.forests[d.id]||0,
     railway:n.railway[d.id]||0,airports:n.airports[d.id]||0,
     ports:n.ports[d.id]||0,universities:n.universities[d.id]||0,
     postOffices:n.postOffices[d.id]||0,
     'health-facilities':n['health-facilities'][d.id]||0,'medical-colleges':n['medical-colleges'][d.id]||0,
     'gas-fields':n['gas-fields'][d.id]||0,'gi-products':n['gi-products'][d.id]||0,
     'export-processing-zones':n['export-processing-zones'][d.id]||0,'weather-stations':n['weather-stations'][d.id]||0,'education-institutions':n['education-institutions'][d.id]||0,'primary-schools':n['primary-schools'][d.id]||0,cantonments:n.cantonments[d.id]||0,'power-plants':n['power-plants'][d.id]||0,'bank-branches':n['bank-branches'][d.id]||0,
     gravesShare:graves.length?(n.graves[d.id]||0)/graves.length*100:0,
     postOfficesPerLakh:pop?(n.postOffices[d.id]||0)/pop*100000:0,
     avgHousehold:hh?pop/hh:0,sexRatio:t.population_male?(t.population_female||0)/t.population_male*100:0,
     villagesPerUnion:n.unions[d.id]?(n.villages[d.id]||0)/n.unions[d.id]:0};});
}
function compareTable(heading,stats,cols,sortKey,param,linkTable,q,anchor){
 const total=stats.reduce((a,r)=>a+r.population,0);
 for(const r of stats)r.share=total?r.population/total*100:0;
 if(!cols.some(c=>c[0]===sortKey))sortKey=cols[0][0];
 const rows=[...stats].sort((a,b)=>b[sortKey]-a[sortKey]);
 const dec=k=>['share','avgHousehold','sexRatio','villagesPerUnion','gravesShare','postOfficesPerLakh'].includes(k);
 const keep=Object.entries(q||{}).filter(([k])=>k!==param&&k!=='lang')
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
   postOffices:'post-offices',cantonments:'cantonments','power-plants':'power-plants','bank-branches':'bank-branches'};
 const body=rows.map((r,i)=>`<tr><td class="num">${bnNum(i+1)}</td><td><a href="${detailPath(linkTable,r.d)}${langQ()}">${esc(nm(r.d))}</a></td>`
   +cols.map(([k])=>{const t=COUNT_TABLE[k],v=r[k]||0;
     return `<td class="num">${t&&v?`<a href="/${t}?${linkTable==='divisions'?'division_id':'district_id'}=${r.d.id}${isEn()?'&lang=en':''}#table-main">${fmt(k,v)}</a>`:fmt(k,v)}</td>`;}).join('')+'</tr>').join('');
 return sectionHead(`<h3>${heading}</h3>`,anchor)+`<div class="table-wrap analysis-wrap" id="${anchor}" tabindex="0"><table class="data-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
function extremesHtml(dists){
 dists=dists||areaStats('district');
 const byPop=[...dists].sort((a,b)=>b.population-a.population);
 const upas=load('upazilas').map(u=>({d:u,population:(rowTotals('upazilas',u)||{}).population||0}))
   .sort((a,b)=>b.population-a.population);
 const vils=load('villages').filter(v=>v.population!=null)
   .sort((a,b)=>b.population-a.population);
 const oldest=(rows)=>rows.filter(r=>r.formed_year).sort((a,b)=>a.formed_year-b.formed_year)[0];
 const oldestAll=(rows)=>{const y=oldest(rows).formed_year;return rows.filter(r=>r.formed_year===y);};
 const unionVillages={};for(const v of load('villages'))unionVillages[v.union_id]=(unionVillages[v.union_id]||0)+1;
 const topUnion=load('unions').map(u=>({d:u,n:unionVillages[u.id]||0})).sort((a,b)=>b.n-a.n)[0];
 const topGraves=[...dists].sort((a,b)=>b.graves-a.graves)[0];
 const topBy=k=>[...dists].sort((a,b)=>b[k]-a[k])[0];
 const maxBy=(rows,f)=>rows.filter(r=>r[f]!=null).sort((a,b)=>b[f]-a[f])[0];
 const longestRiver=maxBy(load('rivers'),'length_km');
 const largestHaor=maxBy(load('haors'),'area_ha');
 const largestBil=maxBy(load('bils'),'area_ha');
 const highestHill=maxBy(load('hills'),'height_m');
 const link=(t,r)=>`<a href="${detailPath(t,r)}${langQ()}">${esc(nm(r))}</a>`;
 const rows=[
  [L('সবচেয়ে জনবহুল জেলা','Most populous district'),link('districts',byPop[0].d),bnNum(byPop[0].population)],
  [L('সবচেয়ে কম জনসংখ্যার জেলা','Least populous district'),link('districts',byPop[byPop.length-1].d),bnNum(byPop[byPop.length-1].population)],
  [L('সবচেয়ে জনবহুল উপজেলা','Most populous upazila'),link('upazilas',upas[0].d),bnNum(upas[0].population)],
  [L('সবচেয়ে বড় গ্রাম','Largest village'),link('villages',vils[0]),bnNum(vils[0].population)],
  [L('সবচেয়ে পুরনো জেলা','Oldest district'),link('districts',oldest(load('districts'))),bnYear(oldest(load('districts')).formed_year)],
  [L('সবচেয়ে পুরনো উপজেলা','Oldest upazila'),oldestAll(upas.map(u=>u.d)).map(r=>link('upazilas',r)).join(', '),bnYear(oldest(upas.map(u=>u.d)).formed_year)],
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
function commonNamesHtml(){
 const counts={},districtsOf={};
 const unionUpa={},upaDist={},specUpa={};
 for(const u of load('upazilas'))upaDist[u.id]=u.district_id;
 for(const u of load('unions'))unionUpa[u.id]=u.upazila_id;
 for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
 for(const v of load('villages')){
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
function formedDecadeHtml(){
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
 const natureCols=[['rivers','নদী','Rivers'],['haors','হাওর','Haors'],
  ['bils','বিল','Bils'],['islands','দ্বীপ','Islands'],['chars','চর','Chars'],
  ['hills','পাহাড়','Hills'],['waterfalls','ঝরনা','Waterfalls'],
  ['forests','বন ও জাতীয় উদ্যান','Forests & national parks']];
 const placeCols=[['tourist','ভ্রমণের জায়গা','Tourist places'],
  ['graves','বধ্যভূমি ও গণকবর','Killing fields'],
  ['gravesShare','বধ্যভূমি ও গণকবর (মোটের %)','Killing fields (% of total)'],
  ['railway','রেলস্টেশন','Railway stations'],['airports','বিমানবন্দর','Airports'],
  ['ports','নদী-বন্দর','River Ports'],['universities','বিশ্ববিদ্যালয়','Universities'],['education-institutions','শিক্ষা প্রতিষ্ঠান','Education Institutions'],['primary-schools','সরকারি প্রাথমিক বিদ্যালয়','Govt. Primary Schools'],['health-facilities','স্বাস্থ্য প্রতিষ্ঠান','Health Facilities'],['medical-colleges','মেডিকেল কলেজ','Medical Colleges'],['gas-fields','গ্যাসক্ষেত্র','Gas Fields'],['bank-branches','ব্যাংক শাখা','Bank Branches'],['gi-products','ভৌগোলিক নির্দেশক পণ্য','GI Products'],['export-processing-zones','রপ্তানি প্রক্রিয়াকরণ অঞ্চল','Export Processing Zones'],['weather-stations','আবহাওয়া কেন্দ্র','Weather Stations'],['cantonments','সেনানিবাস','Cantonments'],['power-plants','বিদ্যুৎকেন্দ্র','Power Plants'],
  ['postOffices','পোস্ট অফিস','Post offices'],
  ['postOfficesPerLakh','প্রতি লাখ জনে পোস্ট অফিস','Post offices per lakh people']];
 const basis=`<p class="analysis-note">${L('একাধিক জেলা বা বিভাগে বিস্তৃত নদী, হাওর, বিল, দ্বীপ, চর, পাহাড়, বন ও বন্দর প্রতিটি জেলা ও বিভাগেই গণনা করা হয়েছে, তাই এই টেবিলগুলোর যোগফল মোট সংখ্যার বেশি হতে পারে। বাংলাদেশের বাইরের ১টি বিশ্ববিদ্যালয় কোনো জেলা বা বিভাগে গণনা করা হয়নি। বধ্যভূমি ও গণকবরের শতাংশ আমাদের কাছে তালিকাভুক্ত মোট বধ্যভূমি ও গণকবরের অংশ; প্রতি লাখ জনে পোস্ট অফিসের হিসাব জনশুমারি ২০২২-এর জনসংখ্যা অনুযায়ী।','A river, haor, bil, island, char, hill, forest or port spanning several districts or divisions is counted in each of them, so these tables can add up to more than the national total. One university outside Bangladesh is counted in no district or division. The killing-fields percentage is the share of all killing fields and mass graves listed with us; post offices per lakh people use Census 2022 population.')}</p>`;
 // Lightweight (2026-12-28): areaStats scans ~287k rows; it ran
 // 7x per analysis request (6 tables + extremes). Compute once per
 // request, reuse — still fully dynamic, nothing cached across requests.
 const divStats=areaStats('division'),distStats=areaStats('district');
 return `<section class="seo-prerender"><h2>${L('বিশ্লেষণ','Analysis')}</h2>`
   +compareTable(L('বিভাগীয় তুলনা','Divisional comparison'),divStats,divCols,q.sort,'sort','divisions',q,'analysis-divisions')
   +compareTable(L('জেলার তুলনা','District comparison'),distStats,distCols,q.dsort,'dsort','districts',q,'analysis-districts')
   +basis
   +compareTable(L('প্রকৃতি ও জল: বিভাগ অনুযায়ী','Nature & water by division'),divStats,natureCols,q.nsort,'nsort','divisions',q,'analysis-nature-divisions')
   +compareTable(L('প্রকৃতি ও জল: জেলা অনুযায়ী','Nature & water by district'),distStats,natureCols,q.ndsort,'ndsort','districts',q,'analysis-nature-districts')
   +compareTable(L('জায়গা ও সেবা: বিভাগ অনুযায়ী','Places & services by division'),divStats,placeCols,q.psort,'psort','divisions',q,'analysis-places-divisions')
   +compareTable(L('জায়গা ও সেবা: জেলা অনুযায়ী','Places & services by district'),distStats,placeCols,q.pdsort,'pdsort','districts',q,'analysis-places-districts')
   +extremesHtml(distStats)+commonNamesHtml()+formedDecadeHtml()+analysisNote()
   +`<p>${esc(sourceLine('divisions'))}</p></section>`;
}
// All useful Excel/API fields, shown once as a structured table:
// population breakdown first, then the remaining fields.
function detailFacts(table,row,extraCounts,chain,sentenceHtml){
 const items=[];
 const LABEL_EN={'মোট জনসংখ্যা':'Total population','জনসংখ্যা':'Population','পুরুষ':'Male','নারী':'Female','হিজড়া':'Hijra','খানা':'Households','পোস্টকোড':'Postcode','গঠিত':'Formed','অবস্থান':'Location','ধরন':'Type','ওয়ার্ড':'Ward','ওয়ার্ড কোড':'Ward code','থানা':'Thana','থানা কোড':'Thana code','মৌজা':'Mauza','মৌজা কোড':'Mauza code','গ্রাম কোড':'Village code','BBS কোড':'BBS code','অবস্থান (বিবরণ)':'Location (description)','জনসংখ্যার অবস্থান':'Rank by population','আয়তন':'Area','প্রতিষ্ঠিত':'Established','উচ্চতা':'Height','দৈর্ঘ্য':'Length','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','স্থানীয় নাম':'Local name','মূল নদী':'Parent river','শাখা নদী':'Distributaries','প্রবাহিত জেলা':'Districts it flows through','প্রবাহিত উপজেলা':'Upazilas it flows through','অবস্থিত জেলা':'District','অবস্থিত উপজেলা':'Upazila','ঠিকানা':'Address','রেললাইন':'Railway line','স্টেশন কোড':'Station code','কোড':'Code','শয্যা':'Beds','সংস্থা':'Agency','সরকারি':'Government','ট্রেন চলাচল':'Trains','আগের স্টেশন':'Previous station','পরের স্টেশন':'Next station','চালু':'Opened','বন্ধ':'Closed','প্ল্যাটফর্ম':'Platforms','পার্কিং':'Parking','সাইকেল সুবিধা':'Bicycle facility','প্রতিবন্ধী প্রবেশাধিকার':'Disabled access','পরিচালক':'Operator','IATA কোড':'IATA code','ICAO কোড':'ICAO code','রানওয়ে':'Runway','উচ্চতা (সমুদ্রপৃষ্ঠ)':'Elevation','ঘোষণার তারিখ':'Declaration date','কর্তৃপক্ষ':'Authority','নদী':'River','অবস্থা':'Status','অবস্থার অর্থ':'What this means','ধরনের অর্থ':'What this means','বাপাউবো জোন':'BWDB zone','সীমান্ত নদী':'Border river','প্রবাহ':'Flow','তারিখ':'Date','দাগ নম্বর':'Dag no.','খতিয়ান নম্বর':'Khatian no.','জেলা (সূত্র অনুযায়ী)':'District (according to source)','উপজেলা (সূত্র অনুযায়ী)':'Upazila (according to source)','গ্রাম (সূত্র অনুযায়ী)':'Village (according to source)','ওয়েবসাইট':'Website','ট্র্যাক':'Tracks','প্রবাহিত বিভাগ':'Divisions it flows through','অবস্থিত বিভাগ':'Divisions','অবস্থিত ইউনিয়ন':'Unions','অবস্থিত থানা':'Thanas','অবস্থিত পৌরসভা':'Municipalities','আসন':'Seats','আবিষ্কার':'Discovered','নিবন্ধিত নাম':'Registered name','নিবন্ধন নং':'Registration no.','আবেদন':'Application','সনদ':'Certificate','WMO কোড':'WMO code','শিক্ষক':'Teachers','শিক্ষার্থী':'Students','ক্লাস্টার':'Cluster','স্তর':'Level','পরিচালনা':'Management','এমপিওভুক্ত':'MPO','ডাকঘর':'Post office','পূর্বনাম':'Former name','জ্বালানি':'Fuel','মালিক/পরিচালক':'Owner/Operator','মালিকানা':'Ownership','স্থাপিত ক্ষমতা':'Installed capacity','ক্ষমতা (মেগাওয়াট)':'Capacity (MW)'};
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
 if(pop&&pop.population>0&&['divisions','districts','upazilas','unions','villages'].includes(table)){
   const rows=load(TABLES[table].file);
   let rank=1,country=0;
   for(const r of rows){const t=r.population!=null?r:rowTotals(table,r);
     if(t&&t.population!=null){country+=table==='villages'?0:t.population;
       if(t.population>pop.population)rank++;}}
   if(table==='villages')country=165158616;
   const share=country?pop.population/country*100:0;
   add('জনসংখ্যার অবস্থান',L(`জনসংখ্যায় ${bnNum(rows.length)}টির মধ্যে ${bnNum(rank)} নম্বর, দেশের ${sharePct(share)}%`,
     `rank ${bnNum(rank)} of ${bnNum(rows.length)} by population, ${sharePct(share)}% of the country`));
 }
 if(row.postcode&&row.postcode_id)addHtml('পোস্টকোড',`<a href="${detailPathById('postcodes',row.postcode_id)}${langQ()}">${esc(row.postcode)}</a>`);
 else if(row.postcode)add('পোস্টকোড',row.postcode);
 if(row.upazila_en&&!row.upazila_id)add('উপজেলা (সূত্র অনুযায়ী)',row.upazila_en);
 if(row.formed_year)addHtml('গঠিত',filterCell(table,'formed_year',row.formed_year,isEn()?`in ${bnYear(row.formed_year)}`:`${bnYear(row.formed_year)} সালে`));
 if(row.latitude!=null&&row.longitude!=null)addHtml('অবস্থান',
   `${row.latitude}, ${row.longitude}${row.coordinate_precision&&row.coordinate_precision!=='exact_place'?L(' (আনুমানিক অবস্থান)',' (approximate location)'):''} · <a href="https://www.openstreetmap.org/?mlat=${row.latitude}&amp;mlon=${row.longitude}#map=13/${row.latitude}/${row.longitude}" target="_blank" rel="noopener">${L('মানচিত্রে দেখুন','View on map')}</a>`);
 const typeBn={government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',boddhobhumi:'বধ্যভূমি',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached:'বিচ্ছিন্ন চর',attached:'সংলগ্ন চর',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',killing_field:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',international:'আন্তর্জাতিক',cbhe:'সিবিএইচই',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',planned:'প্রস্তাবিত',epz:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল',economic_zone:'অর্থনৈতিক অঞ্চল'};
 const typeEn={government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',torture_centre:'Torture centre',genocide_site:'Genocide site',boddhobhumi:'Killing field',forest:'Forest',detached:'Detached char',attached:'Attached char',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned'};
 const typeTxt=t=>isEn()?(typeEn[t]||String(t).replace(/_/g,' ')):(typeBn[t]||t);
 if(Array.isArray(row.type))addHtml('ধরন',row.type.map(t=>filterCell(table,'type',t,typeTxt(t))).join(', '));
 else if(row.type)addHtml('ধরন',filterCell(table,'type',row.type,typeTxt(row.type)));
 if(row.type_bn&&!row.type)addHtml('ধরন',filterCell(table,'type_bn',row.type_bn,isEn()?({'মেট্রোপলিটন থানা':'Metropolitan thana','নন-মেট্রোপলিটন থানা':'Non-metropolitan thana'}[row.type_bn]||row.type_bn):row.type_bn));
 else if(!isEn()&&row.type_bn&&row.type_bn!==typeTxt(row.type))addHtml('ধরন',filterCell(table,'type_bn',row.type_bn,row.type_bn));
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
 addHtml('মৌজা',mauzaCell(row.mauza_en||row.mouza));add('মৌজা কোড',row.mauza_code);
 add('গ্রাম কোড',row.village_code);
 add('BBS কোড',row.bbs_code);
 if(row.subdomain)addHtml('ওয়েবসাইট',`<a href="https://${esc(row.subdomain)}" target="_blank" rel="noopener">${esc(row.subdomain)}</a>`);
 const locDesc=isEn()?(row.location_text_en||row.location_text):(row.location_text||row.location_text_bn);
 if(locDesc&&locDesc!==row.location_text_bn&&locDesc!==row.location_text_en)add('অবস্থান (বিবরণ)',locDesc);
 add('ঠিকানা',row.address_bn);
 addHtml('রেললাইন',Array.isArray(row.line_bn)||Array.isArray(row.line_en)?esc(fmtVal(isEn()?(row.line_en||row.line_bn):row.line_bn)):filterCell(table,isEn()?'line_en':'line_bn',isEn()?row.line_en:row.line_bn,isEn()?(row.line_en||row.line_bn):row.line_bn));
 add('স্টেশন কোড',row.station_code);
 if(table==='universities')add('EIIN',row.eiin||'—'); // always shown; dash when BANBEIS list has none (26 of 181)
 if(table==='education-institutions'){add('EIIN',row.eiin);addHtml('স্তর',filterCell(table,'level',row.level,row.level?(isEn()?row.level.replace(/_/g,' '):(LEVEL_BN[row.level]||row.level)):null));addHtml('পরিচালনা',filterCell(table,'management',row.management,row.management?(isEn()?row.management.replace(/_/g,' '):(MGMT_BN[row.management]||row.management)):null));addHtml('এমপিওভুক্ত',row.is_mpo==null?null:filterCell(table,'is_mpo',row.is_mpo,row.is_mpo?L('হ্যাঁ','Yes'):L('না','No')));addHtml('ডাকঘর',filterCell(table,'post_office_en',row.post_office_en,row.post_office_en));}
 if(table==='primary-schools'){add('কোড',row.code);if(row.teachers!=null)addHtml('শিক্ষক',filterCell(table,'teachers',row.teachers,bnNum(row.teachers)));if(row.students!=null)addHtml('শিক্ষার্থী',filterCell(table,'students',row.students,bnNum(row.students)));addHtml('ক্লাস্টার',filterCell(table,isEn()?'cluster_en':'cluster_bn',isEn()?row.cluster_en:row.cluster_bn,isEn()?(row.cluster_en||row.cluster_bn):(row.cluster_bn||row.cluster_en)));}
  if(table==='power-plants'){addHtml('জ্বালানি',filterCell(table,'fuel',row.fuel,isEn()?FUEL_EN[row.fuel]:FUEL_BN[row.fuel]));addHtml('মালিক/পরিচালক',filterCell(table,'owner_en',row.owner_en,row.owner_en));addHtml('মালিকানা',filterCell(table,'ownership',row.ownership,isEn()?OWN_EN[row.ownership]:OWN_BN[row.ownership]));if(row.capacity_mw!=null)add('স্থাপিত ক্ষমতা',bnNum(row.capacity_mw)+(isEn()?' MW':' মেগাওয়াট'));}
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
 search:'Search',try:'Try:',browse:'Divisions',adminGroup:'Administration',natureGroup:'Nature & Water',placesGroup:'Places & Services',transportGroup:'Transport',eduHealthGroup:'Education & Health',economyGroup:'Economy & Resources',analysisTab:'Analysis',specialTab:'Special Units',city:'City Corporations',
 municipality:'Municipalities',massgraves:'Killing Fields & Mass Graves',postcodesTab:'Post Offices & Postcodes',
 thanasTab:'Thanas',postOfficesTab:'Post Offices',touristTab:'Tourist Places',touristTitle:'Tourist Places',massgravesTitle:'Killing Fields & Mass Graves',
 postcodesTitle:'Postcodes',thanasTitle:'Thanas (Police Stations)',postOfficesTitle:'Post Offices',
 riversTab:'Rivers',haorsTab:'Haors',bilsTab:'Bils',islandsTab:'Islands',charsTab:'Chars',hillsTab:'Hills',waterfallsTab:'Waterfalls',forestsTab:'Forests & National Parks',railwayStationsTab:'Railway Stations',airportsTab:'Airports',portsTab:'River Ports',universitiesTab:'Universities',healthFacilitiesTab:'Health Facilities',educationInstitutionsTab:'Education Institutions',primarySchoolsTab:'Govt. Primary Schools',medicalCollegesTab:'Medical Colleges',gasFieldsTab:'Gas Fields',bankBranchesTab:'Bank Branches',giProductsTab:'GI Products',epzTab:'Export Processing Zones',weatherStationsTab:'Weather Stations',cantonmentsTab:'Cantonments',powerPlantsTab:'Power Plants',
 'special-units':'Special Units',loadMore:'Load more',footer:'Sources',
 districts:'Districts',upazilas:'Upazilas',unions:'Unions',villages:'Villages',
 cityAreas:'City Areas',muniAreas:'Municipality Areas',
 footMission:'The administrative structure of Bangladesh from division to village, plus rivers, haors, tourist places, post offices, railway stations and universities — relational, every place linked to its parent place. What is listed with us is what is shown; no uncertain information has been filled in by guessing.',
 footQuick:'Quick Links',footHome:'Home',footSitemap:'Sitemap',footLists:'Lists',
 footTrust:'Trust & Legal',footPrivacy:'Privacy Policy',footTerms:'Terms of Service',
 footDisclaimer:'Disclaimer',footEditorial:'Editorial & Fact-Checking Policy',
 footContact:'Contact',footIssues:'Report an error (GitHub Issues)',
 footCopyright:'© 2026 Bangladesh Geo — Sharif Uddin Jumman (Jummania). All rights reserved.',
 lastUpdated:'Last updated: 28 December 2026',
 footLicence:'Data CC BY 4.0 (credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/) · Code Apache 2.0'};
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
     '<p class="hero-note">Listed with us so far: 90,049 villages, 1,415 rivers, 2,248 tourist places, 9,788 post offices and many more lists. API: <a href="/api">/api</a> · <a href="/search?q=Talshahar&amp;lang=en#results">Search Talshahar</a></p>');
   html=html.split('<small class="brand-alt">Bangladesh Geo</small>').join('<small class="brand-alt">বাংলাদেশ জিও</small>');
   html=html.split('<span class="brand-alt">Bangladesh Geo</span>').join('<span class="brand-alt">বাংলাদেশ জিও</span>');
   html=html.replace(/<a class="chip" href="\/search\?q=[^"]*">[^<]*<\/a>/g,'');
   html=html.replace('<div class="quick">','<div class="quick">');
   html=html.replace(/(<span data-i18n="try">[^<]*<\/span>)/,
     '$1<a class="chip" href="/search?q=Talshahar&amp;lang=en#results">Talshahar</a><a class="chip" href="/search?q=Dhaka&amp;lang=en#results">Dhaka</a><a class="chip" href="/search?q=Sajek&amp;lang=en#results">Sajek</a><a class="chip" href="/search?q=Cox%27s+Bazar&amp;lang=en#results">Cox\'s Bazar</a>');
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
  tourist:'places',postcodes:'places',massgraves:'places',cantonments:'places',
  'gi-products':'economy','export-processing-zones':'economy','gas-fields':'economy','bank-branches':'economy','power-plants':'economy'};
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
const TYPE_BN={government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',
 torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',
 forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',cbhe:'সিবিএইচই',planned:'প্রস্তাবিত', epz:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল', economic_zone:'অর্থনৈতিক অঞ্চল',school:'স্কুল',college:'কলেজ',school_college:'স্কুল ও কলেজ',madrasa:'মাদ্রাসা',technical:'কারিগরি',professional:'প্রফেশনাল',public_university:'সরকারি বিশ্ববিদ্যালয়',private_university:'বেসরকারি বিশ্ববিদ্যালয়'};
const LEVEL_BN={secondary:'মাধ্যমিক',dakhil:'দাখিল',higher_secondary:'উচ্চ মাধ্যমিক',junior_secondary:'নিম্ন মাধ্যমিক',alim:'আলিম',fazil:'ফাজিল',degree_pass:'ডিগ্রি (পাস)',h_s_c_b_m_t:'HSC (বিএমটি)',degree_honors:'ডিগ্রি (অনার্স)',govt_primary_pre_to_eight:'সরকারি প্রাথমিক (প্রাক-অষ্টম)',diploma:'ডিপ্লোমা',s_s_c_vocational:'SSC (ভোকেশনাল)',masters:'মাস্টার্স',kamil:'কামিল',national_skillfull_basic_360:'জাতীয় দক্ষতামান বেসিক ৩৬০',national_skilful_basic_trade:'জাতীয় দক্ষতামান বেসিক ট্রেড',h_s_c_vocational_independent:'HSC (ভোকেশনাল, স্বতন্ত্র)',h_s_c_b_m_independent:'HSC (বিএম, স্বতন্ত্র)',s_s_c_vocational_independent:'SSC (ভোকেশনাল, স্বতন্ত্র)',polytechnic_institute:'পলিটেকনিক ইনস্টিটিউট',technical_school_and_college:'টেকনিক্যাল স্কুল ও কলেজ',one_year_certificate:'এক বছর মেয়াদি সার্টিফিকেট',nurshing_college:'নার্সিং কলেজ',nursing_training_institute:'নার্সিং প্রশিক্ষণ ইনস্টিটিউট',textile_institute:'টেক্সটাইল ইনস্টিটিউট',textile_technology_college:'টেক্সটাইল প্রযুক্তি কলেজ',institute_of_technology:'প্রযুক্তি ইনস্টিটিউট',institute_of_health_technology:'স্বাস্থ্য প্রযুক্তি ইনস্টিটিউট',agriculture_diploma:'কৃষি ডিপ্লোমা',agriculture_training_institute:'কৃষি প্রশিক্ষণ ইনস্টিটিউট',fazil_pass:'ফাজিল (পাস)',law_college:'আইন কলেজ',unani_and_auvedic_college:'ইউনানী ও আয়ুর্বেদিক কলেজ',homeopathic_college:'হোমিওপ্যাথিক কলেজ',diploma_in_commerce:'ডিপ্লোমা ইন কমার্স',art_college:'চারুকলা কলেজ',vtti:'ভোকেশনাল টিচার্স ট্রেনিং ইনস্টিটিউট',technical_training_center:'কারিগরি প্রশিক্ষণ কেন্দ্র',library_and_information_science:'গ্রন্থাগার ও তথ্য বিজ্ঞান',other:'অন্যান্য'};
const MGMT_BN={government:'সরকারি',non_government:'বেসরকারি',autonomous:'স্বায়ত্তশাসিত',cristian_missionary:'খ্রিস্টান মিশনারি',local_government:'স্থানীয় সরকার',cantonment_board:'ক্যান্টনমেন্ট বোর্ড',ngo:'এনজিও',other:'অন্যান্য'};
const TYPE_EN={government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',boddhobhumi:'Killing field',forest:'Forest',torture_centre:'Torture centre',genocide_site:'Genocide site',epz:'Export processing zone',economic_zone:'Economic zone',school:'School',college:'College',school_college:'School & College',madrasa:'Madrasa',technical:'Technical',professional:'Professional',public_university:'Public University',private_university:'Private University'};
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
 const smaller=r.village_id||r.municipality_area_id||r.city_area_id||r.union_id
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
const mauzaCell=v=>v?`<a href="/search?q=${encodeURIComponent(String(v).replace(/\*$/,''))}${isEn()?'&lang=en':''}#results">${esc(v)}</a>`:null;
const mauzaCol=['মৌজা',r=>mauzaCell(r.mauza_en||r.mouza),'mauza'];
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
 'tourist-places':[districtCol],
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
const NUM_COLS=new Set(['formed_year','ward','postcode','length_km','area_ha','height_m','established_year','station_code','iata','beds','seats','discovery_year','registration_no','application_year','area_acres','teachers','students']);
const NO_POP=new Set(['mass-graves','postcodes','thanas','post-offices','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','bank-branches','cantonments','power-plants']);
// Table sorting: ?sort=<column>&order=asc|desc, applied server-side before
// pagination so JS on/off show the same order. Header click toggles
// ছোট থেকে বড় (asc) <-> বড় থেকে ছোট (desc); missing values stay last.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','status','location','postcode','length_km','source_mouth','outfall_mouth','area_ha','nearest_parent','parent_river','river','height_m','established_year','station_code','iata','beds','seats','discovery_year','registration_no','application_year','area_acres','is_government','level','teachers','students']);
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
    // Name columns never fall back to the other language (Jumman,
    // 2026-12-28): each column shows only its own name, dash if missing.
    +(en?`<td>${r.name_en?`<a href="${detailPath(table,r)}?lang=en">${esc(r.name_en)}</a>`:'—'}</td>`
        +`<td>${r.name_bn?`<a href="${detailPath(table,r)}?lang=en">${esc(r.name_bn)}</a>`:'—'}</td>`
       :`<td>${r.name_bn?`<a href="${detailPath(table,r)}">${esc(r.name_bn)}</a>`:'—'}</td>`
        +`<td>${r.name_en?`<a href="${detailPath(table,r)}">${esc(r.name_en)}</a>`:'—'}</td>`)
   +(table==='ports'?`<td>${(r.river_ids||[]).map(id=>placeCell('rivers',id)).filter(Boolean).join(', ')||'—'}</td>`:'')
   +(showArea(table)?`<td>${areaCell(table,r)||'—'}</td>`:'')
   +(NO_POP.has(table)?''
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
  +(NO_POP.has(table)?'':th(L('জনসংখ্যা','Population'),'population')+th(L('খানা','Households'),'households'))
  +cols.map(([label,,key])=>th(isEn()?({'গঠিত বছর':'Formed year','উপজেলা':'Upazila','জেলা':'District','বিভাগ':'Division','মৌজা':'Mauza','ওয়ার্ড':'Ward','ধরন':'Type','ইউনিয়ন':'Union','থানা':'Thana','সিটি কর্পোরেশন':'City Corporation','পৌরসভা':'Municipality','অবস্থান':'Location','পোস্টকোড':'Postcode','মূল নদী':'Parent River','প্রবাহিত উপজেলা':'Flowing Upazilas','দৈর্ঘ্য (কিমি)':'Length (km)','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','আয়তন (হেক্টর)':'Area (hectares)','উচ্চতা (মিটার)':'Height (m)','স্টেশন কোড':'Station code','কোড':'Code','শয্যা':'Beds','সংস্থা':'Agency','সরকারি':'Government','অবস্থা':'Status','প্রতিষ্ঠিত':'Established','আসন':'Seats','আবিষ্কার':'Discovered','নিবন্ধন নং':'Registration no.','আবেদন':'Application','আয়তন (একর)':'Area (acres)','শিক্ষক':'Teachers','শিক্ষার্থী':'Students','স্তর':'Level','জ্বালানি':'Fuel','মালিক/পরিচালক':'Owner/Operator','মালিকানা':'Ownership','ক্ষমতা (মেগাওয়াট)':'Capacity (MW)'}[label]||label):label,key)).join('')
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
function pageSearchHtml(action,hidden,term,placeholder){
 return `<div class="page-search-section" id="page-search"><h3 class="page-search-title">${L('সব টেবিলে খুঁজুন','Search all tables')}</h3>`
  +`<form class="list-filter" method="get" action="${esc(action)}#page-search">`
  +Object.entries(hidden||{}).map(([k,v])=>`<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')
  +`<input type="search" name="q" value="${esc(term||'')}" placeholder="${esc(placeholder)}" aria-label="${L('সব টেবিলে খুঁজুন','Search all tables')}">`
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
// Round 58: table-boost relevance. Same-score ties used name length
// only, so exact পদ্মা river ranked after villages named পদ্মা and
// বিশ্ববিদ্যালয় postcodes interleaved universities. Major tables win
// ties. A generic query naming a table (থানা/নদী/হাওর/বিশ্ববিদ্যালয়…)
// boosts that table by 3: thana names only *contain* থানা (score 2)
// while villages থানাপাড়া *start* with it (score 1), so the first
// page of a থানা search held no thana at all.
const TABLE_BOOST={divisions:0,districts:1,upazilas:2,'city-corporations':3,municipalities:4,thanas:5,unions:6,'special-units':7,rivers:8,haors:9,bils:10,islands:11,chars:12,hills:13,waterfalls:14,forests:15,airports:16,ports:17,universities:18,'railway-stations':19,'tourist-places':20,'mass-graves':21,villages:22,'city-areas':23,'municipality-areas':24,postcodes:25,'post-offices':26,'health-facilities':17,'medical-colleges':18,'gas-fields':15,'gi-products':20,'export-processing-zones':17,'weather-stations':17,'education-institutions':19,'primary-schools':19,'bank-branches':20,cantonments:17,'power-plants':16};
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
const boostScore=(s,table,term)=>GENERIC_TABLE[foldBn(term)]===table?s-3:s;
const tableRank=t=>TABLE_BOOST[t]??99;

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
function itemListLd(table,rows,total,name,pg){
 const slice=pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60);
 const start=pg?pg.offset:0;
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:start+i+1,
   name:nm(r),url:SITE+detailPath(table,r)}))};
}

// Sources runbook: per-dataset source, year, method, limits and refresh step,
// so future updates can follow sources one by one without searching again.
const SOURCES_RUNBOOK=[{"bn": {"limit": "নতুন জেলা/উপজেলা গেজেটে ঘোষণা হলে যোগ করতে হয়", "method": "সরকারি পোর্টাল থেকে সংগৃহীত; জনসংখ্যা census Excel-এর যোগফলে যাচাই", "name": "বিভাগ, জেলা, উপজেলা", "src": "সরকারি ওয়েবসাইট (বিভাগ/জেলা/উপজেলা পোর্টাল, gov.bd) + BBS জনশুমারি ২০২২", "taken": "নাম (বাংলা/ইংরেজি), গঠনের বছর, অবস্থান, ওয়েবসাইট", "update": "NICAR/গেজেটে নতুন বিভাগ-জেলা-উপজেলা ঘোষণা দেখা; census এলে জনসংখ্যা নতুন করে যোগ করা", "year": "২০২২"}, "en": {"limit": "New district/upazila must be added on gazette", "method": "Collected from government portals; population verified as census Excel sums", "name": "Divisions, Districts, Upazilas", "src": "Government websites (division/district/upazila portals, gov.bd) + BBS Census 2022", "taken": "Names (BN/EN), formed year, location, website", "update": "Check NICAR/gazette for new units; re-sum population on new census", "year": "2022"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"]], "tables": ["divisions", "districts", "upazilas"]}, {"bn": {"limit": "বাংলা নাম কিছু গ্রামে এখনো নেই; জিওকোড ২০১৭-এর, কিছু কোড বদলেছে", "method": "Excel মূল তালিকা; বাংলা নাম parent মিলিয়ে; অবস্থান GIS centroid", "name": "ইউনিয়ন, গ্রাম", "src": "BBS জনশুমারি ২০২২ Excel (৬৪ জেলা) + BBS জিওকোড PDF ২০১৭ + BBS GIS/ArcGIS", "taken": "ইংরেজি নাম, কোড, খানা, জনসংখ্যা (Excel); বাংলা নাম (জিওকোড PDF); অক্ষাংশ-দ্রাঘিমাংশ (GIS)", "update": "BBS পৃষ্ঠা থেকে নতুন census Excel ও জিওকোড PDF নামানো; তিনটাই একই সরকারি তালিকার রূপ, আলাদা corroboration নয়", "year": "২০২২ / ২০১৭"}, "en": {"limit": "Some villages still lack Bengali name; geocode is 2017, some codes changed", "method": "Excel is base list; Bengali names matched by parent; location from GIS centroid", "name": "Unions, Villages", "src": "BBS Census 2022 Excel (64 districts) + BBS Geocode PDF 2017 + BBS GIS/ArcGIS", "taken": "English name, code, households, population (Excel); Bengali name (geocode PDF); lat/long (GIS)", "update": "Download new census Excel and geocode PDFs from BBS pages; all three are one official list, not independent corroboration", "year": "2022 / 2017"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"], ["BBS Geocode", "https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d"], ["gis.gov.bd", "https://gis.gov.bd/geoportal-map"]], "tables": ["unions", "villages"]}, {"bn": {"limit": "মোকামতলা ও জৈন্তাপুর পৌরসভা (NICAR ২০২৬) এলাকার তথ্য না পাওয়ায় এখনো যোগ হয়নি; পৌরসভার গঠনের বছরের একক সরকারি তালিকা নেই", "method": "Excel থেকে parent মিলিয়ে; নতুন সিটি কর্পোরেশন গেজেট অনুযায়ী পৌরসভা থেকে সরানো", "name": "সিটি কর্পোরেশন, সিটি এলাকা, পৌরসভা, পৌর এলাকা, বিশেষ ইউনিট", "src": "BBS জনশুমারি ২০২২ Excel + গেজেট (বগুড়া সিটি কর্পোরেশন ২০২৬)", "taken": "নাম, ওয়ার্ড/এলাকা, খানা, জনসংখ্যা, অবস্থান; পৌরসভার গঠনের বছর সরকারি পাতা থেকে যাচাই করা ১২টির, বাকি null", "update": "NICAR/গেজেটে নতুন সিটি কর্পোরেশন-পৌরসভা দেখা; এলাকা/ওয়ার্ডের তালিকা পেলে যোগ করা", "year": "২০২২ / ২০২৬"}, "en": {"limit": "Mokamtola and Jaintapur municipalities (NICAR 2026) not yet added, ward data missing; no single government list of municipality formed years", "method": "From Excel matched by parent; new city corporation moved from municipality per gazette", "name": "City Corporations, City Areas, Municipalities, Municipality Areas, Special Units", "src": "BBS Census 2022 Excel + gazette (Bogura City Corporation 2026)", "taken": "Name, ward/area, households, population, location; municipality formed_year government-verified for 12, null for the rest", "update": "Check NICAR/gazette for new city corporations/municipalities; add when ward list found", "year": "2022 / 2026"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"]], "tables": ["city-corporations", "city-areas", "municipalities", "municipality-areas", "special-units"]}, {"bn": {"limit": "মোট সংখ্যা নিয়ে মতভেদ (৬৩৯ বনাম ৬৪০ দাবি) যাচাই হয়নি; মেট্রো থানার ৯৯টির সিটি কর্পোরেশন parent আছে; বাকি ১১টি সিটি কর্পোরেশনের বাইরে, সবার উপজেলা parent আছে", "method": "তালিকা থেকে parent মিলিয়ে; নতুন থানা সরকারি অনুমোদন যাচাই করে", "name": "থানা", "src": "NICAR অনুমোদন (নতুন থানা, যেমন হালদা) — সরকারি; মূল তালিকা সহায়ক সূত্র বাংলা উইকিপিডিয়া (সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত পাওয়া যায়নি)", "taken": "নাম, জেলা, উপজেলা বা সিটি কর্পোরেশন (সবচেয়ে ছোট parent)", "update": "স্বরাষ্ট্র মন্ত্রণালয়/বাংলাদেশ পুলিশের সরকারি থানা-তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন NICAR অনুমোদন ও উইকিপিডিয়া মিলিয়ে দেখা", "year": "২০২৬"}, "en": {"limit": "Total disputed (639 vs claimed 640), unverified; 99 metro thanas have city corporation parent; the other 11 are outside a city corporation, all with upazila parent", "method": "From list matched by parent; new thana verified from official approval", "name": "Thanas", "src": "NICAR approvals for new thanas (e.g. Halda) — government; base list from supporting source Bengali Wikipedia (no published official complete list found)", "taken": "Name, district, upazila or city corporation (smallest parent)", "update": "Adopt an official Ministry of Home Affairs / Bangladesh Police thana list as base when found; until then compare NICAR approvals and Wikipedia", "year": "2026"}, "links": [["বাংলাদেশের থানার তালিকা", "https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE"]], "tables": ["thanas"]}, {"bn": {"limit": "ekdak অনুযায়ী হালনাগাদ ১,৪০৪টি; bdpost-এ থাকা ৫৫০২ কুলাঘাট রাখা; ১৯টি পুরোনো কোড সরকারি পাতায় যাচাই বাকি", "method": "মূল তালিকা parent মিলিয়ে; পরে ekdak পোস্ট অফিস তালিকার সঙ্গে code-by-code যাচাই", "name": "পোস্টকোড", "src": "একডাক (ekdak.com) — ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম (সরকারি; bdpost.gov.bd থেকে link করা) মূল তালিকা; bdpost.gov.bd জেলাওয়ারী পাতা যাচাই; আনুমানিক অবস্থান সহায়ক GeoNames", "taken": "পোস্টকোড, পোস্ট অফিসের নাম, জেলা-উপজেলা, আনুমানিক অক্ষাংশ-দ্রাঘিমাংশ (GeoNames, CC BY 4.0; parent এলাকা দিয়ে যাচাই করা, ভুল point বাদ)", "update": "bdpost.gov.bd-র জেলাওয়ারী পোস্টকোড পাতা ও ekdak তালিকা ধরে diff দেখা; অমিল কোড সরকারি পাতায় যাচাই করে বদলানো/যোগ করা", "year": "—"}, "en": {"limit": "Updated to 1,404 per ekdak; 5502 Kulaghat kept from bdpost; 19 older codes still to verify on official pages", "method": "Base list matched by parent; later code-by-code check against ekdak post office list", "name": "Postcodes", "src": "ekdak.com — digital service platform of Bangladesh Post Office (government; linked from bdpost.gov.bd), base list; bdpost.gov.bd district pages for verification; approximate location from supporting GeoNames", "taken": "Postcode, post office name, district-upazila, approximate latitude-longitude (GeoNames, CC BY 4.0; validated against parent area, wrong points excluded)", "update": "Diff against bdpost.gov.bd district postcode pages and ekdak list; change/add codes only after official-page verification", "year": "—"}, "links": [["bdpost.gov.bd", "https://bdpost.gov.bd/pages/static-pages/6922e109933eb65569e29c2e"], ["ekdak.com", "https://ekdak.com/thikana/postcode/"], ["GeoNames", "https://www.geonames.org/"]], "tables": ["postcodes"]}, {"bn": {"limit": "ekdak-এ বাংলা নাম নেই; সঠিক অবস্থান (অক্ষাংশ-দ্রাঘিমাংশ) বেশিরভাগের নেই", "method": "ekdak API থেকে; বাংলা নাম যাচাই করা সূত্র ও নিজেদের নাম মিলিয়ে, বাকিগুলোর নাম জানা নেই", "name": "পোস্ট অফিস", "src": "একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্মের পোস্ট অফিস তালিকা (৯,৭৮৮টি)", "taken": "ইংরেজি নাম, ধরন (GPO/HO/SO/TSO/UPO/EDSO/EDBO), পোস্টকোড, থানা-জেলা", "update": "ekdak তালিকা আবার নিয়ে সংখ্যা-diff দেখা; বাংলা নামের নতুন যাচাইযোগ্য সূত্র খোঁজা", "year": "২০২৬"}, "en": {"limit": "ekdak has no Bengali names; exact location missing for most", "method": "From ekdak API; Bengali names from verified sources and own names, for the rest name not known", "name": "Post Offices", "src": "ekdak.com — digital service platform of Bangladesh Post Office (Government of Bangladesh), post office list (9,788)", "taken": "English name, type (GPO/HO/SO/TSO/UPO/EDSO/EDBO), postcode, thana-district", "update": "Re-fetch ekdak list and diff counts; look for verifiable Bengali name source", "year": "2026"}, "links": [["ekdak.com", "https://ekdak.com/thikana/postcode/"]], "tables": ["post-offices"]}, {"bn": {"limit": "সঠিক অবস্থান প্রায় কোনোটারই নেই; duplicate প্রার্থী এখনো আছে; বেশিরভাগের ইংরেজি নাম নেই (৭৫টির আছে)", "method": "দুই তালিকা মিলিয়ে duplicate বাদ; parent যত ছোট পাওয়া যায়", "name": "বধ্যভূমি ও গণকবর", "src": "মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের তালিকা (PDF) — সরকারি; সহায়ক সূত্র সংগ্রামের নোটবুক", "taken": "নাম, ধরন, বিবরণ, অবস্থান", "update": "মন্ত্রণালয়ের নতুন তালিকা আগে দেখা; সংগ্রামের নোটবুকের নতুন post সহায়ক হিসেবে; duplicate জোড়া যাচাই করা", "year": "—"}, "en": {"limit": "Exact location almost none; duplicate candidates remain; most lack English names (75 have one)", "method": "Two lists merged, duplicates removed; smallest parent available", "name": "Killing Fields & Mass Graves", "src": "Ministry of Liberation War Affairs list (PDF) — government; supporting source Songramer Notebook", "taken": "Name, type, description, location", "update": "Check ministry list first; Songramer Notebook posts as supporting; verify duplicate pairs", "year": "—"}, "links": [["সংগ্রামের নোটবুক", "https://songramernotebook.com/killing-fields"]], "tables": ["mass-graves"]}, {"bn": {"limit": "অনেক জায়গার parent এখনো শুধু জেলা; অবস্থান সবার নেই; duplicate প্রার্থী আছে", "method": "সব তালিকা মিলিয়ে duplicate বাদ; নির্দিষ্ট জায়গা ছাড়া row নয়", "name": "ভ্রমণের জায়গা", "src": "বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — সরকারি; সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24, TravelerBD", "taken": "নাম, বিবরণ (উইকিপিডিয়া অগ্রাধিকার), সবচেয়ে ছোট parent, অবস্থান যেখানে যাচাই হয়েছে", "update": "parjatan.gov.bd ও beautifulbangladesh.gov.bd আগে দেখা; সহায়ক তালিকা পরে; নতুন জায়গা নির্দিষ্ট parent-সহ যাচাই করে যোগ করা", "year": "২০২৬"}, "en": {"limit": "Many parents still district-only; location not for all; duplicate candidates remain", "method": "All lists merged, duplicates removed; no row without a specific place", "name": "Tourist Places", "src": "Bangladesh Parjatan Corporation (parjatan.gov.bd), Department of Archaeology, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — government; supporting VromonGuide, Bengali Wikipedia, Wikivoyage, Unseen Bangladesh, Goofly24, TravelerBD", "taken": "Name, description (Wikipedia preferred), smallest parent, location where verified", "update": "Check parjatan.gov.bd and beautifulbangladesh.gov.bd first, supporting lists after; add new places with specific parent after verification", "year": "2026"}, "links": [["parjatan.gov.bd", "https://parjatan.gov.bd/"], ["beautifulbangladesh.gov.bd", "https://beautifulbangladesh.gov.bd/"], ["vromonguide.com", "https://vromonguide.com/"], ["travelerbd.com", "https://travelerbd.com/places"]], "tables": ["tourist-places"]}, {"bn": {"limit": "তালিকা চূড়ান্ত নয় বলে সরকারি সূত্রেই বলা; ইংরেজি নাম বানানো হয়নি", "method": "সরকারি PDF মূল; উইকিপিডিয়া সহায়ক; অমিল চোখে যাচাই", "name": "নদী", "src": "সরকারি \"বাংলাদেশের নদ-নদীর তালিকা\" ১লা বৈশাখ ১৪৩২ (পানি সম্পদ ও নৌপরিবহন মন্ত্রণালয়, BWDB, জাতীয় নদী রক্ষা কমিশন) + BWDB/CEGIS খসড়া প্রতিবেদন এপ্রিল ২০২৪; সহায়ক Social Bangla (উপজেলা পূরণ, সরকারি PDF দিয়ে যাচাই করা)", "taken": "নাম, দৈর্ঘ্য, উৎস-মোহনা, প্রবাহিত জেলা-উপজেলা, মূল নদী", "update": "মন্ত্রণালয়/BWDB-র নতুন তালিকা প্রকাশ হলে PDF নিয়ে সংখ্যা ও নাম diff করা", "year": "১৪৩২ বঙ্গাব্দ / ২০২৪"}, "en": {"limit": "Official source says list is not final; English names not invented", "method": "Official PDF is base; Wikipedia supporting; mismatches checked visually", "name": "Rivers", "src": "Official List of Rivers of Bangladesh, 1 Boishakh 1432 (Ministries of Water Resources and Shipping, BWDB, National River Conservation Commission) + BWDB/CEGIS draft report April 2024; supporting Social Bangla (upazila fills, verified against official PDF)", "taken": "Name, length, source-mouth, flowing districts-upazilas, parent river", "update": "When ministry/BWDB publishes a new list, diff count and names from the PDF", "year": "1432 BS / 2024"}, "links": [], "tables": ["rivers"]}, {"bn": {"limit": "দুই সরকারি সংখ্যায় অমিল (৩১৩ বনাম Master Plan ৩৭৩); বাকিগুলো যাচাইাধীন", "method": "মৎস্য ছকের খণ্ডাংশ মিলিয়ে এক হাওর; Master Plan থেকে যাচাই করা ৫টি যোগ", "name": "হাওর", "src": "মৎস্য অধিদপ্তর \"হাওড় সংক্রান্ত তথ্য\" ছক + DBHWD Master Plan Annexure 2", "taken": "বাংলা নাম, উপজেলা-ইউনিয়ন, আয়তন (হেক্টর)", "update": "fisheries.gov.bd-র ছক আবার দেখা; Master Plan-এর বাকি হাওর অস্তিত্ব যাচাই করে যোগ করা", "year": "২০২৫ (হালনাগাদ ২৩ জুন) / ২০১৬"}, "en": {"limit": "Official counts differ (313 vs Master Plan 373); rest under verification", "method": "Fisheries segments merged into one haor; 5 verified from Master Plan added", "name": "Haors", "src": "Department of Fisheries haor table + DBHWD Master Plan Annexure 2", "taken": "Bengali name, upazila-union, area (hectare)", "update": "Re-check fisheries.gov.bd table; verify existence of remaining Master Plan haors", "year": "2025 (updated 23 June) / 2016"}, "links": [["fisheries.gov.bd", "https://fisheries.gov.bd/pages/static-pages/6922df4a933eb65569e21132"], ["DBHWD Annexure 2 PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/3a6ad7abdeb24865b3abadacd469c854.pdf"]], "tables": ["haors"]}, {"bn": {"limit": "দেশের সব বিল নয় (হাওর অঞ্চলেই প্রায় ৬,৩০০); বেশিরভাগের বাংলা নাম এখনো নেই", "method": "উপজেলা-খণ্ডাংশ মিলিয়ে এক বিল; যাচাই করা ১৯টি যোগ; বাংলা নাম নিজেদের নাম মিলিয়ে", "name": "বিল", "src": "DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD তথ্য) — সরকারি; সহায়ক উইকিপিডিয়া ও আদার ব্যাপারী (যাচাই করা ১৯টি)", "taken": "ইংরেজি নাম, উপজেলা-জেলা, আয়তন (হেক্টর)", "update": "DBHWD/WARPO-র নতুন Annexure এলে PDF diff করা; বাংলা নামের সূত্র খোঁজা", "year": "২০১৬"}, "en": {"limit": "Not all bils of the country (about 6,300 in haor region alone); most lack Bengali name", "method": "Upazila segments merged into one bil; 19 verified added; Bengali names matched from own names", "name": "Bils", "src": "DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD data) — government; supporting Wikipedia and Adar Bepari (19 verified)", "taken": "English name, upazila-district, area (hectare)", "update": "Diff new DBHWD/WARPO annexure PDF when published; look for Bengali name source", "year": "2016"}, "links": [["DBHWD Annexure 4 PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/30232900a2ef493ea90cc5c8aff4fc46.pdf"]], "tables": ["bils"]}, {"bn": {"limit": "পুরোনো তথ্য, উপকূলীয় মাত্র; ভাঙন-পলিতে বদলায়; অভ্যন্তরীণ নদীর চর নেই", "method": "Inventory মূল; উইকিপিডিয়া থেকে যাচাই করা যোগ; বিলীন দ্বীপ চিহ্নিত", "name": "দ্বীপ, চর", "src": "PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars — সরকারি; সহায়ক বাংলা উইকিপিডিয়া (যাচাই করা যোগ)", "taken": "নাম, জেলা, ধরন, আয়তন যেখানে আছে", "update": "WARPO/ICZM-এর নতুন inventory খোঁজা; বিলীন/নতুন চরের খবর যাচাই করে হালনাগাদ", "year": "২০০২"}, "en": {"limit": "Old, coastal only; changes with erosion-accretion; inland river chars absent", "method": "Inventory is base; verified Wikipedia additions; vanished island marked", "name": "Islands, Chars", "src": "PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars — government; supporting Bengali Wikipedia (verified additions)", "taken": "Name, district, type, area where given", "update": "Look for new WARPO/ICZM inventory; update vanished/new chars after verification", "year": "2002"}, "links": [["WARPO Inventory PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-warpo/2024/12/08bd9cc64dd4460e9b774e21514a1607.PDF"]], "tables": ["islands", "chars"]}, {"bn": {"limit": "সরকারি পূর্ণাঙ্গ তালিকা নেই; সর্বোচ্চ চূড়া নিয়ে সরকারি ও GPS মাপে অমিল", "method": "তালিকা ও বিষয়শ্রেণীর article মিলিয়ে; অবস্থান ছাড়া নাম যোগ হয়নি", "name": "পাহাড়, ঝরনা", "src": "বাংলা উইকিপিডিয়া — পর্বতের তালিকা ও পাহাড়/জলপ্রপাত বিষয়শ্রেণী (সহায়ক; সরকারি পূর্ণাঙ্গ তালিকা পাওয়া যায়নি)", "taken": "নাম, উচ্চতা যেখানে সূত্রে আছে, উপজেলা-জেলা", "update": "জরিপ অধিদপ্তর (Survey of Bangladesh) বা ভূতাত্ত্বিক জরিপ অধিদপ্তরের সরকারি তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন উইকিপিডিয়া বিষয়শ্রেণী", "year": "২০২৬"}, "en": {"limit": "No official complete list; highest peak differs official vs GPS", "method": "List and category articles merged; names without location not added", "name": "Hills, Waterfalls", "src": "Bengali Wikipedia peak list and hill/waterfall categories (supporting; no official complete list found)", "taken": "Name, height where sourced, upazila-district", "update": "Adopt a Survey of Bangladesh / Geological Survey official list as base when found; until then Wikipedia categories", "year": "2026"}, "links": [], "tables": ["hills", "waterfalls"]}, {"bn": {"limit": "সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য নেই; সংরক্ষিত বনের পূর্ণ তালিকা পাওয়া যায়নি", "method": "দুই ভাষার তালিকা মিলিয়ে; স্থলভাগের বন মাত্র", "name": "বন ও জাতীয় উদ্যান", "src": "বন অধিদপ্তরের ঘোষণা (সরকারি) অনুযায়ী সংরক্ষিত এলাকার তালিকা; তালিকা সংকলনে সহায়ক উইকিপিডিয়া (বাংলা ও ইংরেজি)", "taken": "নাম, ধরন, আয়তন, ঘোষণার বছর, জেলা-উপজেলা", "update": "বন অধিদপ্তর (bforest.gov.bd) নতুন ঘোষণা ও উইকিপিডিয়া তালিকা diff করা", "year": "২০২৬"}, "en": {"limit": "Marine protected areas and dolphin sanctuaries excluded; no complete reserved forest list found", "method": "Both language lists merged; terrestrial forests only", "name": "Forests & National Parks", "src": "Protected areas per Forest Department declarations (government); list compiled with supporting Wikipedia (BN and EN)", "taken": "Name, type, area, declaration year, district-upazila", "update": "Diff Forest Department (bforest.gov.bd) new declarations and Wikipedia list", "year": "2026"}, "links": [], "tables": ["forests"]}, {"bn": {"limit": "সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত নেই; কিছু স্টেশনের অবস্থান/কোডে অমিল", "method": "নিষ্ক্রিয়/বন্ধ স্টেশনও অবস্থা চিহ্নিত করে রাখা; RailTrack থেকে বাংলাদেশি বাদ-পড়া যোগ, ভারতীয় বাদ", "name": "রেলস্টেশন", "src": "বাংলাদেশ রেলওয়ে (railway.gov.bd) — সরকারি; ট্রেন সংখ্যা সহায়ক স্বতন্ত্র app.rail.bd থেকে; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD (সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা প্রকাশিত নেই)", "taken": "নাম, জেলা-উপজেলা, লাইন, পাশের স্টেশন, চালুর বছর, ট্রেন সংখ্যা", "update": "বাংলাদেশ রেলওয়ের সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন app.rail.bd, উইকিপিডিয়া ও RailTrack diff করা", "year": "২০২৬"}, "en": {"limit": "No official complete list published; some locations/codes conflict", "method": "Inactive/closed stations kept with status marked; Bangladeshi missing from RailTrack added, Indian excluded", "name": "Railway Stations", "src": "Bangladesh Railway (railway.gov.bd) — government; train counts from supporting independent app.rail.bd; base list from supporting Bengali Wikipedia and RailTrack BD (no official complete station list published)", "taken": "Name, district-upazila, line, adjacent stations, opened year, train count", "update": "Adopt an official Bangladesh Railway complete station list as base when found; until then diff app.rail.bd, Wikipedia and RailTrack", "year": "2026"}, "links": [["railway.gov.bd", "https://railway.gov.bd/"], ["app.rail.bd", "https://app.rail.bd/stations"], ["RailTrack BD", "https://railtrack.pickedbd.com/stations"]], "tables": ["railway-stations"]}, {"bn": {"limit": "কক্সবাজারের আন্তর্জাতিক মর্যাদা বদলেছে, আবার যাচাই দরকার; সীমিত/সামরিক বিমানঘাঁটিও ধরন চিহ্নিত করে আছে", "method": "CAAB তালিকা মূল; বিস্তারিত উইকিপিডিয়া যাচাই করে", "name": "বিমানবন্দর", "src": "বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) — সরকারি মূল তালিকা; বিস্তারিতে সহায়ক উইকিপিডিয়া", "taken": "নাম, ধরন/অবস্থা, রানওয়ে, পরিচালক, অবস্থান", "update": "CAAB পৃষ্ঠা আবার দেখা; নতুন বিমানবন্দর/মর্যাদা বদলের গেজেট যাচাই করা", "year": "২০২৬"}, "en": {"limit": "Cox's Bazar international status changed, recheck needed; limited/military airfields included with type marked", "method": "CAAB list is base; details verified from Wikipedia", "name": "Airports", "src": "Civil Aviation Authority of Bangladesh (CAAB) — government base list; supporting Wikipedia for details", "taken": "Name, type/status, runway, operator, location", "update": "Re-check CAAB page; verify new airport/status gazettes", "year": "2026"}, "links": [["CAAB airports", "https://new.caab.gov.bd/airportsf.html"]], "tables": ["airports"]}, {"bn": {"limit": "ঘোষিত বন্দর মানেই চালু নয়; অবস্থা সময়ের সঙ্গে বদলায়; অবস্থান বেশিরভাগের নেই", "method": "কর্তৃপক্ষের তালিকা মিলিয়ে; বন্দর-নদী relation আলাদা junction-এ", "name": "নদী-বন্দর", "src": "সমুদ্রবন্দর কর্তৃপক্ষসমূহ, বাংলাদেশ স্থলবন্দর কর্তৃপক্ষ (BLPA) বাজেট ২০২৫-২৬, BIWTA নদীবন্দর তালিকা", "taken": "নাম, ধরন, অবস্থা, নদী, সবচেয়ে ছোট parent", "update": "BLPA বাজেট ও BIWTA SRO নতুন হলে তালিকা diff করা; অবস্থা (চালু/বন্ধ/BOT) আবার যাচাই করা", "year": "২০২৫-২৬ / ২০২৬"}, "en": {"limit": "Declared does not mean operational; status changes over time; location missing for most", "method": "Authority lists merged; port-river relation in separate junction", "name": "River Ports", "src": "Sea port authorities, Bangladesh Land Port Authority (BLPA) Budget 2025-26, BIWTA river port list", "taken": "Name, type, status, river, smallest parent", "update": "Diff new BLPA budget and BIWTA SRO lists; re-verify status (operational/closed/BOT)", "year": "2025-26 / 2026"}, "links": [], "tables": ["ports"]}, {"bn": {"limit": "কিছু বিশ্ববিদ্যালয়ের স্থায়ী ক্যাম্পাস/ঠিকানা নেই; অবস্থান সবার নেই", "method": "UGC তালিকাই মূল; UGC-তে নেই এমন প্রতিষ্ঠান বাদ", "name": "বিশ্ববিদ্যালয়", "src": "বিশ্ববিদ্যালয় মঞ্জুরি কমিশন (UGC) তালিকা — সরকারি, বেসরকারি, আন্তর্জাতিক, CBHE", "taken": "নাম (বাংলা/ইংরেজি), ধরন, ঠিকানা থেকে সবচেয়ে ছোট parent, অবস্থান", "update": "UGC পৃষ্ঠার চার ধরনের সংখ্যা আবার মিলিয়ে দেখা; নতুন অনুমোদন যোগ করা", "year": "২০২৬"}, "en": {"limit": "Some universities lack permanent campus/address; location not for all", "method": "UGC list is base; institutions not in UGC removed", "name": "Universities", "src": "University Grants Commission (UGC) lists — public, private, international, CBHE", "taken": "Name (BN/EN), type, smallest parent from address, location", "update": "Re-check UGC counts for all four types; add new approvals", "year": "2026"}, "links": [["UGC universities", "https://www.ugc.gov.bd/universities"], ["UGC public universities", "https://www.ugc.gov.bd/universities/public-universities"]], "tables": ["universities"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "স্বাস্থ্য প্রতিষ্ঠান", "src": "স্বাস্থ্য অধিদপ্তর (DGHS) Facility Registry", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "Health Facilities", "src": "Directorate General of Health Services (DGHS) Facility Registry", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [["DGHS Facility Registry", "https://hrm.dghs.gov.bd/public/facility-registry/reports/organization-list"]], "tables": ["health-facilities"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "মেডিকেল কলেজ", "src": "স্বাস্থ্য শিক্ষা অধিদপ্তর (DGME) পোর্টাল — সরকারি ৪০, বেসরকারি ৬৮, সশস্ত্র বাহিনী ৭; বাংলা নাম সহায়ক বাংলা উইকিপিডিয়া", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "Medical Colleges", "src": "Directorate General of Medical Education (DGME) portal and Medical Education Division seat list 2026 — 40 public, 68 private, 7 armed forces; Bengali names from supporting Bengali Wikipedia", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [["DGME portal", "https://portal.dgme.gov.bd/public?tab=student-summary"]], "tables": ["medical-colleges"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "গ্যাসক্ষেত্র", "src": "বাংলাদেশ অর্থনৈতিক সমীক্ষা ২০২৪-ভিত্তিক NCTB পাঠ্যবইয়ের তালিকা (২৯টি); আবিষ্কারের বছর ও জেলা সহায়ক সূত্রে যাচাই", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "Gas Fields", "src": "NCTB textbook list based on Bangladesh Economic Survey 2024 (29 fields); discovery year and district verified from supporting sources", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [], "tables": ["gas-fields"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "ভৌগোলিক নির্দেশক পণ্য", "src": "পেটেন্ট, ডিজাইন ও ট্রেডমার্ক অধিদপ্তর (DPDT) মঞ্জুরকৃত GI তালিকা — ৬৭টি", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "GI Products", "src": "Department of Patents, Designs and Trademarks (DPDT) granted GI list — 67 products", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [["DPDT GI list", "https://dpdt.gov.bd/pages/static-pages/6922dff0933eb65569e24bcf"]], "tables": ["gi-products"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "রপ্তানি প্রক্রিয়াকরণ অঞ্চল", "src": "বাংলাদেশ রপ্তানি প্রক্রিয়াকরণ অঞ্চল কর্তৃপক্ষ (BEPZA) — চালু ৮টি EPZ, ২টি অর্থনৈতিক অঞ্চল, উন্নয়নাধীন ২টি (যশোর, পটুয়াখালী) ও প্রস্তাবিত ২টি (রংপুর, সিরাজগঞ্জ) — অবস্থা দেখানো", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "Export Processing Zones", "src": "Bangladesh Export Processing Zones Authority (BEPZA) — 8 operating EPZs and 2 economic zones", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [["BEPZA", "https://bepza.gov.bd/"]], "tables": ["export-processing-zones"]}, {"bn": {"limit": "—", "method": "সরকারি তালিকা থেকে; parent সবচেয়ে ছোট যাচাই করা স্তর", "name": "আবহাওয়া কেন্দ্র", "src": "বাংলাদেশ আবহাওয়া অধিদপ্তর (BMD), Changing Climate of Bangladesh (২০২৪) সারণি ১.১ (৩৫টি) ও BMD দৈনিক পূর্বাভাসের আরও ১৬টি — মোট ৫১টি", "taken": "নাম ও তালিকার তথ্য", "update": "সরকারি তালিকা হালনাগাদ হলে diff করা", "year": "২০২৬"}, "en": {"limit": "—", "method": "From government list; smallest verified parent", "name": "Weather Stations", "src": "Bangladesh Meteorological Department (BMD), Changing Climate of Bangladesh (2024), Table 1.1 — 35 stations", "taken": "Name and list fields", "update": "Diff when government list updates", "year": "2026"}, "links": [], "tables": ["weather-stations"]}, {"bn": {"limit": "নাম শুধু ইংরেজিতে; প্রাথমিক বিদ্যালয়ের আলাদা তালিকা Excel-এ নেই; বিশ্ববিদ্যালয়ের নাম পুরনো হতে পারে", "method": "৮টি Excel একত্র করে EIIN duplicate ৩২৮ বাদ; থানা/উপজেলা নাম মিলিয়ে parent", "name": "শিক্ষা প্রতিষ্ঠান", "src": "বাংলাদেশ শিক্ষাতথ্য ও পরিসংখ্যান ব্যুরো (BANBEIS), শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ (banbeis.gov.bd)", "taken": "নাম (ইংরেজি), EIIN, ধরন, স্তর, পরিচালনা, এমপিও, ডাকঘর, থানা/জেলা", "update": "নতুন survey বছরের Excel এলে আবার download করে merge", "year": "২০২৪"}, "en": {"limit": "English names only; no separate primary-school list in the Excel files; university names may be old", "method": "8 Excel files merged, 328 duplicate EIIN rows removed; parent matched by thana/upazila name", "name": "Education institutions", "src": "Bangladesh Bureau of Educational Information and Statistics (BANBEIS), list of educational institutions 2024 (banbeis.gov.bd)", "taken": "Name (English), EIIN, type, level, management, MPO, post office, thana/district", "update": "Re-download and merge when a new survey year is published", "year": "2024"}, "tables": ["education-institutions"], "links": [["BANBEIS", "https://banbeis.gov.bd/"]]}, {"bn": {"limit": "বেসরকারি ও কিন্ডারগার্টেন বিদ্যালয় নেই; ১০টি বিদ্যালয়ে শিক্ষার্থী সংখ্যা নেই; parent নাম মিলিয়ে, ১৯৪টি শুধু জেলা", "method": "IPEMIS public directory জেলাওয়ারী সংগ্রহ; শিক্ষক/শিক্ষার্থী মোট সরকারি school-stat মোটের সঙ্গে মিলিয়ে যাচাই; parent সবচেয়ে ছোট মিলানো স্তর (ইউনিয়ন ৫৫,১২৫, পৌরসভা ৩,৫২১, থানা ৬১৯, সিটি কর্পোরেশন ৮৩৬, উপজেলা ৫,২৭৪, শুধু জেলা ১৯৪)", "name": "সরকারি প্রাথমিক বিদ্যালয়", "src": "প্রাথমিক শিক্ষা অধিদপ্তর (DPE) IPEMIS বিদ্যালয় তালিকা (ipemis.dpe.gov.bd/search-school)", "taken": "নাম (বাংলা/ইংরেজি), কোড, ধরন, শিক্ষক, শিক্ষার্থী, ক্লাস্টার, ইউনিয়ন/থানা/পৌরসভা/উপজেলা/জেলা", "update": "IPEMIS directory আবার সংগ্রহ করে code diff; মোট শিক্ষক/শিক্ষার্থী সরকারি মোটের সঙ্গে মিলিয়ে দেখা", "year": "২০২৬ (২৮ ডিসেম্বর সংগৃহীত)"}, "en": {"limit": "Private and kindergarten schools not included; student count missing for 10 schools; parent matched by name, 194 district-only", "method": "IPEMIS public directory collected district by district; teacher/student totals verified against official school-stat totals; smallest matched parent (union 55,125, municipality 3,521, thana 619, city corporation 836, upazila 5,274, district-only 194)", "name": "Govt. Primary Schools", "src": "Directorate of Primary Education (DPE) IPEMIS school directory (ipemis.dpe.gov.bd/search-school)", "taken": "Name (BN/EN), code, type, teachers, students, cluster, union/thana/municipality/upazila/district", "update": "Re-collect IPEMIS directory and diff by code; verify teacher/student totals against official totals", "year": "2026 (collected 28 December)"}, "links": [["IPEMIS school directory", "https://ipemis.dpe.gov.bd/search-school"]], "tables": ["primary-schools"]}, {"bn": {"name": "ব্যাংক শাখা", "src": "বাংলাদেশ ব্যাংক, Banking Statistics Division — সব তফসিলি ব্যাংকের reporting branch তালিকা", "year": "৩১ আগস্ট ২০২৬", "taken": "৬১টি ব্যাংকের ১১,৫৩৩টি শাখা (প্রধান কার্যালয় ৬০টি), ব্যাংক ও শাখা কোড, বিভাগ-জেলা-থানা", "method": "PDF থেকে script দিয়ে parse; থানা/উপজেলা নাম মিলিয়ে parent", "limit": "নাম শুধু ইংরেজিতে; sub-branch ও agent outlet নেই", "update": "বাংলাদেশ ব্যাংক নতুন তালিকা দিলে আবার parse করে FI branch ID দিয়ে diff"}, "en": {"name": "Bank Branches", "src": "Bangladesh Bank, Banking Statistics Division — reporting branches of all scheduled banks", "year": "31 August 2026", "taken": "11,533 branches of 61 banks (60 head offices), bank and branch codes, division-district-thana", "method": "Parsed from PDF by script; parent matched by thana/upazila name", "limit": "English names only; no sub-branches or agent outlets", "update": "Re-parse when Bangladesh Bank publishes a newer list; diff by FI branch ID"}, "links": [["geo_bank.pdf", "https://www.bb.org.bd/econdata/bs/geo_bank.pdf"]], "tables": ["bank-branches"]}, {"bn": {"name": "সেনানিবাস", "src": "বাংলাদেশ সেনাবাহিনীর অফিসিয়াল Cantonment Locations তালিকা (join.army.mil.bd) মূল — ২৭টি; প্রতিরক্ষা মন্ত্রণালয়ের ১২ মার্চ ২০২৫ নাম-পরিবর্তন প্রজ্ঞাপন (যমুনা, মিঠামইন, বরিশাল, পদ্মা), ISPR প্রকাশনা (লালমনিরহাট, সিলেট) ও সহায়ক সূত্র (গুইমারা) থেকে আরও ৭টি — মোট ৩৪টি", "year": "২০২৫ / ২০২৬", "taken": "নাম (বাংলা/ইংরেজি), পূর্বনাম (নাম বদলানো ৪টির), সবচেয়ে ছোট যাচাই করা parent", "method": "সরকারি তালিকা মূল; তালিকার বাইরের প্রতিটি সেনানিবাস আলাদা সরকারি/সহায়ক সূত্রে যাচাই করে যোগ", "limit": "সেনাবাহিনীর তালিকা পুরনো, সম্পূর্ণতার দাবি নেই; বরিশাল সেনানিবাস মূলত বাকেরগঞ্জ উপজেলায় (লেবুখালী), অংশ দুমকি-মির্জাগঞ্জ দিকে; প্রতিষ্ঠার বছর ও অক্ষাংশ-দ্রাঘিমাংশ যাচাই করা সূত্রে না থাকায় নেই", "update": "সেনাবাহিনীর Cantonment Locations পাতা ও প্রতিরক্ষা মন্ত্রণালয়/ISPR-এর নতুন সেনানিবাস ঘোষণা দেখা"}, "en": {"name": "Cantonments", "src": "Bangladesh Army official Cantonment Locations list (join.army.mil.bd) as base — 27; Ministry of Defence renaming notification of 12 March 2025 (Jamuna, Mithamoin, Barishal, Padma), ISPR releases (Lalmonirhat, Sylhet) and supporting sources (Guimara) add 7 more — 34 total", "year": "2025 / 2026", "taken": "Name (BN/EN), former name (4 renamed), smallest verified parent", "method": "Official list as base; each cantonment beyond it verified from a separate official/supporting source before adding", "limit": "Army list is old, completeness not claimed; Barishal Cantonment mainly in Bakerganj Upazila (Lebukhali), part toward Dumki-Mirzaganj; no established year or coordinates without a verified source", "update": "Check the Army Cantonment Locations page and Ministry of Defence/ISPR announcements of new cantonments"}, "links": [["Cantonment Locations", "https://join.army.mil.bd/home/page/cantonment-locations"]], "tables": ["cantonments"]}, {"bn": {"name": "বিদ্যুৎকেন্দ্র", "src": "বাংলাদেশ বিদ্যুৎ উন্নয়ন বোর্ড (BPDB), দৈনিক বিদ্যুৎ উৎপাদন প্রতিবেদন ২১ নভেম্বর ২০২৬ — “Plants in operation” রেজিস্টার মূল (১৩৬টি কেন্দ্র/ব্লক, ২৭,৬৪৫ মেগাওয়াট); অবস্থান সহায়ক সূত্রে যাচাই", "year": "২০২৬", "taken": "নাম (ইংরেজি; বাংলা শুধু যাচাই করা ১০টি), জ্বালানি, মালিক/পরিচালক, মালিকানা, স্থাপিত ক্ষমতা (মেগাওয়াট), অবস্থা, সবচেয়ে ছোট যাচাই করা parent", "method": "BPDB রেজিস্টারের এক এন্ট্রি/ব্লক = এক সারি; একই ক্রমিকের a/b উপ-ইউনিট একত্র; মোট ক্ষমতা BPDB মোট (৩০,৭৯৩) থেকে আমদানি ও মেয়াদোত্তীর্ণ বাদ দিয়ে মিলিয়ে যাচাই", "limit": "আমদানি করা বিদ্যুৎ, ক্যাপটিভ ও কমিশনিং পর্যায়ের কেন্দ্র ধরা হয়নি; রূপপুর প্রথম ইউনিট পরীক্ষামূলক চালু, দ্বিতীয় ইউনিট নির্মাণাধীন বলে নেই; ৮টির parent শুধু জেলা; প্রতিষ্ঠার বছর ও অক্ষাংশ-দ্রাঘিমাংশ যাচাই করা সূত্রে না থাকায় নেই", "update": "BPDB-এর নতুন দৈনিক প্রতিবেদন দেখে নতুন/বন্ধ কেন্দ্র ও ক্ষমতা হালনাগাদ করা"}, "en": {"name": "Power Plants", "src": "Bangladesh Power Development Board (BPDB), Daily Electricity Generation Report 21 November 2026 — “Plants in operation” register as base (136 plants/blocks, 27,645 MW); locations verified from supporting sources", "year": "2026", "taken": "Name (English; Bengali only for 10 verified), fuel, owner/operator, ownership, installed capacity (MW), status, smallest verified parent", "method": "One BPDB register entry/block = one row; a/b sub-units under one serial merged; total capacity cross-checked against the BPDB gross total (30,793 MW) minus imports and contract-expired plants", "limit": "Imported power, captive and commissioning plants excluded; Rooppur Unit 1 on test run, Unit 2 under construction and not counted; 8 plants have district parent only; no commissioned year or coordinates without a verified source", "update": "Check newer BPDB daily reports for new/retired plants and capacity changes"}, "links": [["BPDB Daily Generation Report 21-11-2026", "https://misc.bpdb.gov.bd/storage/daily_archive/summary_20261121_20261125120625.pdf"]], "tables": ["power-plants"]}, {"bn": {"limit": "মূল তালিকা বদলালে junction আবার তৈরি না করলে পুরোনো থেকে যাবে", "method": "মূল row-র parent তথ্য থেকে program দিয়ে তৈরি; হাতে লেখা নয়", "name": "Relation (junction) তালিকা", "src": "উপরের মূল তালিকা থেকেই তৈরি — আলাদা সূত্র নেই", "taken": "নদী/হাওর/বিল/দ্বীপ/চর/পাহাড়/ঝরনা/বন/বন্দর/বিমানবন্দর/রেলস্টেশন/বিশ্ববিদ্যালয় কোন কোন বিভাগ-জেলা-উপজেলায়, বন্দর কোন নদীতে", "update": "যেকোনো মূল তালিকা হালনাগাদের পর junction rebuild + API/UI/sitemap একই change-এ", "year": "—"}, "en": {"limit": "If a main table changes without junction rebuild, relations go stale", "method": "Generated by program from main row parent data; not hand-written", "name": "Relation (junction) tables", "src": "Derived from the main tables above — no separate source", "taken": "Which divisions-districts-upazilas each river/haor/bil/island/char/hill/waterfall/forest/port/airport/station/university flows through or sits in; which river each port is on", "update": "After any main table update, rebuild junctions + API/UI/sitemap in the same change", "year": "—"}, "junctions": true, "links": []}];

// Trust pages (/privacy, /terms, /disclaimer, /editorial-policy), BN+EN.
// Honest content only: the one third-party script in shell.html is Vercel
// Speed Insights; contact is the GitHub repository, no invented email.
const TRUST_PAGES={
 privacy:{bn:'গোপনীয়তা নীতি',en:'Privacy Policy',
  descBn:'Bangladesh Geo-র গোপনীয়তা নীতি: কোনো অ্যাকাউন্ট বা ব্যক্তিগত তথ্য সংগ্রহ করা হয় না।',
  descEn:'Bangladesh Geo privacy policy: no accounts and no personal data collection.',
  bodyBn:`<p>Bangladesh Geo একটি উন্মুক্ত তথ্যের ওয়েবসাইট। এখানে কোনো অ্যাকাউন্ট খোলা যায় না, কোনো ফর্মে ব্যক্তিগত তথ্য নেওয়া হয় না, এবং বিজ্ঞাপন দেখানো হয় না।</p>
<h3>যা সংরক্ষিত হয়</h3>
<ul><li>ভাষার পছন্দ (বাংলা/English) আপনার ব্রাউজারের localStorage-এ থাকে, যাতে পরের বার একই ভাষায় সাইট খোলে। এটি আমাদের সার্ভারে পাঠানো হয় না।</li>
<li>সাইটটি Vercel-এ হোস্ট করা। পেজের গতি মাপার জন্য Vercel Speed Insights-এর একটি ছোট script চলে, যা পেজ লোডের কর্মক্ষমতার তথ্য Vercel-কে পাঠায়। হোস্টিংয়ের স্বাভাবিক server log Vercel রাখতে পারে, যাতে খোঁজার শব্দ ও ভাষার পছন্দ URL-এ থাকলে তাও থাকতে পারে।</li>
<li>ফন্ট Google Fonts থেকে আসে এবং বিস্তারিত পেজে (JavaScript চালু থাকলে) OpenStreetMap-এর মানচিত্র embed হয় — এই সেবাগুলো তাদের নিজস্ব নীতি অনুযায়ী অনুরোধের তথ্য পেতে পারে।</li></ul>
<p>আমরা কোনো ব্যক্তিগত তথ্য বিক্রি বা অন্য কারো সঙ্গে ভাগ করি না, কারণ আমরা তা সংগ্রহই করি না। প্রশ্ন থাকলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানান।</p>`,
  bodyEn:`<p>Bangladesh Geo is an open-data website. There are no accounts, no forms collecting personal data, and no advertising.</p>
<h3>What is stored</h3>
<ul><li>Your language preference (Bengali/English) is kept in your browser's localStorage so the site opens in the same language next time. It is not sent to our server.</li>
<li>The site is hosted on Vercel. A small Vercel Speed Insights script measures page performance and sends performance data to Vercel. Vercel may keep standard hosting server logs, which can include search terms and language choice when they appear in the URL.</li>
<li>Fonts come from Google Fonts, and detail pages (with JavaScript on) embed an OpenStreetMap map — those services may receive request data under their own policies.</li></ul>
<p>We do not sell or share personal data, because we do not collect it. Questions: <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>.</p>`},
 terms:{bn:'ব্যবহারের শর্তাবলি',en:'Terms of Service',
  descBn:'Bangladesh Geo ব্যবহারের শর্তাবলি: তথ্য CC BY 4.0, code Apache 2.0।',
  descEn:'Bangladesh Geo terms of service: data CC BY 4.0, code Apache 2.0.',
  bodyBn:`<p>Bangladesh Geo-র তথ্য ও API সবার জন্য উন্মুক্ত। ব্যবহারের শর্ত শুধু licence-এর শর্ত:</p>
<ul><li><strong>তথ্য:</strong> CC BY 4.0 — ব্যবহার, কপি ও বদলানো যাবে, credit দিতে হবে: “Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/”। ব্যতিক্রম: উইকিপিডিয়া/উইকিভ্রমণের বিবরণ CC BY-SA 4.0 (Wikimedia contributors), GeoNames পোস্টকোড অবস্থান CC BY 4.0 (GeoNames)।</li>
<li><strong>Code:</strong> Apache License 2.0 — repository-র LICENSE ফাইল অনুযায়ী।</li>
<li><strong>API:</strong> যুক্তিসংগত হারে ব্যবহার করুন, যাতে সবার জন্য সেবা চালু থাকে। বড় আকারের তথ্যের জন্য <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a> থেকে JSON/CSV নামিয়ে নেওয়াই ভালো।</li>
<li>তথ্যের নির্ভুলতার কোনো গ্যারান্টি দেওয়া হয় না — <a href="/disclaimer">দাবিত্যাগ</a> দেখুন।</li></ul>`,
  bodyEn:`<p>Bangladesh Geo data and API are open to everyone. The only conditions are the licences:</p>
<ul><li><strong>Data:</strong> CC BY 4.0 — use, copy and adapt with credit: “Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/”. Exceptions: Wikipedia/Wikivoyage description text is CC BY-SA 4.0 (Wikimedia contributors); GeoNames postcode coordinates are CC BY 4.0 (GeoNames).</li>
<li><strong>Code:</strong> Apache License 2.0, per the LICENSE file in the repository.</li>
<li><strong>API:</strong> please use it at a reasonable rate so the service stays up for everyone. For bulk data, download the JSON/CSV from the <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a>.</li>
<li>No guarantee of accuracy is given — see the <a href="/disclaimer?lang=en">Disclaimer</a>.</li></ul>`},
 disclaimer:{bn:'দাবিত্যাগ',en:'Disclaimer',
  descBn:'Bangladesh Geo-র দাবিত্যাগ: তথ্যে ফাঁক থাকতে পারে, সরকারি কাজে মূল সূত্রে যাচাই করুন।',
  descEn:'Bangladesh Geo disclaimer: data may have gaps; verify with the original source for official use.',
  bodyBn:`<p>আমরা যাচাই ছাড়া কোনো তথ্য দেখাই না, তবু তথ্যে ফাঁক ও ভুল থাকতে পারে:</p>
<ul><li>তালিকার সংখ্যা মানে “আমাদের কাছে তালিকাভুক্ত” — বাংলাদেশে এর বাইরে আরও থাকতে পারে। কোনো তালিকাই সম্পূর্ণ বলে দাবি করা হয় না; প্রতিটি তালিকার সূত্র <a href="/sources">তথ্যসূত্র</a> পেজে দেওয়া আছে।</li>
<li>কিছু জায়গার বাংলা নাম, অবস্থান (অক্ষাংশ-দ্রাঘিমাংশ) বা ছোট parent এখনো পাওয়া যায়নি — সেগুলো ফাঁকা রাখা হয়েছে, অনুমান করে বসানো হয়নি। যেখানে অবস্থান আনুমানিক, সেখানে তা চিহ্নিত করা আছে।</li>
<li>বন্দর, বিমানবন্দর ইত্যাদির অবস্থা (চালু/ঘোষিত/নির্মাণাধীন) সময়ের সঙ্গে বদলায়। ফুটারে সর্বশেষ হালনাগাদের তারিখ দেওয়া আছে।</li>
<li>সরকারি, আইনি বা জমি-সংক্রান্ত কাজে এই সাইটের তথ্যের উপর নির্ভর না করে মূল সরকারি সূত্রে যাচাই করুন।</li></ul>
<p>ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানান — যাচাই করে ঠিক করা হবে।</p>`,
  bodyEn:`<p>We show no data without verification, yet gaps and errors can remain:</p>
<ul><li>List counts mean “listed with us so far” — more may exist in Bangladesh beyond our list. No list is claimed complete; each list's source is named on the <a href="/sources?lang=en">Sources</a> page.</li>
<li>Some places still lack a Bengali name, coordinates or a smaller parent — those are left blank, never guessed. Where a location is approximate, it is labelled as such.</li>
<li>Status values (operational/declared/under construction) for ports, airports and the like change over time. The footer shows the last-updated date.</li>
<li>For official, legal or land-related use, verify against the original government source instead of relying on this site.</li></ul>
<p>Found an error? Tell us in <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a> — it will be verified and corrected.</p>`},
 'editorial-policy':{bn:'সম্পাদকীয় ও যাচাই নীতি',en:'Editorial & Fact-Checking Policy',
  descBn:'Bangladesh Geo-র সম্পাদকীয় নীতি: সরকারি সূত্র আগে, যাচাই ছাড়া তথ্য নয়।',
  descEn:'Bangladesh Geo editorial policy: government source first, no data without verification.',
  bodyBn:`<p>এটি একটি সংবেদনশীল তথ্যের প্রকল্প। আমাদের নিয়ম:</p>
<ul><li><strong>সরকারি সূত্র আগে:</strong> দেশভিত্তিক তালিকায় সরকারি সূত্রই মূল credit; বেসরকারি সূত্র সহায়ক হিসেবে স্পষ্টভাবে চিহ্নিত। প্রতিটি তালিকার সূত্র ও বছর <a href="/sources">তথ্যসূত্র</a> পেজে দেওয়া আছে।</li>
<li><strong>যাচাই ছাড়া তথ্য নয়:</strong> নাম, অবস্থান বা parent অনুমান করে বসানো হয় না। পাওয়া না গেলে ফাঁকা থাকে এবং ফাঁকটা স্বীকার করা হয়। সংখ্যা বাড়াতে গোঁজামিল দেওয়া হয় না।</li>
<li><strong>সবচেয়ে ছোট parent:</strong> প্রতিটি জায়গা তার সবচেয়ে কাছের parent-এর সঙ্গে যুক্ত — গ্রাম/এলাকা থেকে ইউনিয়ন/থানা, উপজেলা, জেলা, বিভাগ পর্যন্ত chain ধরে।</li>
<li><strong>সংশোধন:</strong> ভুলের খবর পেলে সূত্রে যাচাই করে ঠিক করা হয়। জানানোর জায়গা <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>।</li>
<li>সর্বশেষ হালনাগাদের তারিখ প্রতিটি পেজের ফুটারে একবারই দেওয়া থাকে।</li></ul>`,
  bodyEn:`<p>This is a sensitive-data project. Our rules:</p>
<ul><li><strong>Government source first:</strong> for country-wide lists the government source carries the primary credit; non-government sources are honestly labelled supporting. Each list's source and year are on the <a href="/sources?lang=en">Sources</a> page.</li>
<li><strong>No data without verification:</strong> names, locations and parents are never guessed. If something cannot be found it stays blank, and the gap is admitted. Counts are never padded.</li>
<li><strong>Smallest parent:</strong> every place is linked to its nearest parent — village/area, then union/thana, upazila, district, division, chain-wise.</li>
<li><strong>Corrections:</strong> reported errors are checked against the source and fixed. Report them in <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>.</li>
<li>The last-updated date appears once, in the footer of every page.</li></ul>`}
};
function trustPageHtml(slug){
 const p=TRUST_PAGES[slug],en=isEn();
 return '<section class="seo-prerender trust-page"><h2>'+esc(en?p.en:p.bn)+'</h2>'
  +(en?p.bodyEn:p.bodyBn)+'</section>';
}
function sourcesPageHtml(){
 const en=isEn();
 const items=SOURCES_RUNBOOK.map(e=>{
  const d=en?e.en:e.bn;
  let count='';
  if(e.tables)count=e.tables.map(t=>bnNum(load(TABLES[t].file).length)).join(' + ');
  else count=bnNum(['river_divisions','river_districts','river_upazilas','haor_divisions','haor_districts','haor_upazilas','bil_divisions','bil_districts','bil_upazilas','island_divisions','island_districts','island_upazilas','char_divisions','char_districts','char_upazilas','hill_divisions','hill_districts','hill_upazilas','waterfall_divisions','waterfall_districts','waterfall_upazilas','forest_divisions','forest_districts','forest_upazilas','port_divisions','port_districts','port_upazilas','port_rivers','airport_divisions','airport_districts','airport_upazilas','railway_station_divisions','railway_station_districts','railway_station_upazilas','university_divisions','university_districts','university_upazilas'].reduce((a,f)=>a+load(f).length,0));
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
  +'<p>'+(en?'Licence: code Apache 2.0, data CC BY 4.0 with credit to Bangladesh Geo by Sharif Uddin Jumman (Jummania). Wikipedia/Wikivoyage description text is CC BY-SA 4.0 (Wikimedia contributors); GeoNames postcode coordinates are CC BY 4.0.'
            :'Licence: code Apache 2.0, data CC BY 4.0 — credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania)। উইকিপিডিয়া/উইকিভ্রমণের বিবরণ CC BY-SA 4.0 (Wikimedia contributors); GeoNames পোস্টকোড অবস্থান CC BY 4.0।')+'</p>'
  +'<p>'+(en?'If you find an error in any data, let us know in <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a> and it will be verified and corrected.'
            :'কোনো তথ্যে ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানালে যাচাই করে ঠিক করা হবে।')+'</p></section>';
}
const normCache=new WeakMap();
const SEARCH_FIELDS=['name_bn','name_en','registered_name_bn','registered_name_en','thana_en','thana_bn','upazila_en','postcode','mauza_en','ward','location_text','location_text_bn','bbs_code','station_code','code','iata','icao','ward_code','mauza_code','village_code','thana_code','type','type_bn','type_en','status','status_bn'];
// Round 60: type/status are displayed (ধরন/অবস্থা columns + detail) but
// were not search fields at all — universities q=সরকারি/public, thanas
// q=মেট্রোপলিটন থানা, ports q=ঘোষিত/চালু, chars q=বিচ্ছিন্ন চর all
// returned 0. Category values match EXACT label only (BN label, EN
// label, raw enum, short alias): substring would trap — সরকারি is
// inside বেসরকারি, মেট্রোপলিটন inside নন-মেট্রোপলিটন, চালু inside
// চালু হয়নি. Aliases are stored '\n'-joined in the field's val slot.
const CATEGORY_FIELDS=new Set(['type','type_bn','type_en','status','status_bn']);
const TYPE_LABEL_BN={government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',cbhe:'সিবিএইচই',planned:'প্রস্তাবিত'};
const TYPE_LABEL_EN={government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',boddhobhumi:'Killing field',forest:'Forest',torture_centre:'Torture centre',genocide_site:'Genocide site'};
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
 if(ck!==null)categoryCache.set(ck,out);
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

// Precomputed search index (2026-12-28, mirrors lib/handler.js):
// data/search_index.json.gz holds each searchable row's joined +
// folded haystack. Queries scan two big strings, then only candidate
// rows are loaded and scored as before — results unchanged. Cold
// search previously norm+folded 730k values and timed out on Vercel.
// Regenerate after data changes: node api-server/scripts/build-search-index.js
let _searchIndex=null,_searchIndexBad=false;
function searchIndex(){
 if(_searchIndex||_searchIndexBad)return _searchIndex;
 try{
  const raw=load('search_index');
  const rows=raw.rows,n=rows.length;
  const tableIdx=new Uint8Array(n),ids=new Int32Array(n);
  const jOff=new Int32Array(n+1),fOff=new Int32Array(n+1);
  const jParts=new Array(n),fParts=new Array(n);
  for(let i=0;i<n;i++){const r=rows[i];tableIdx[i]=r[0];ids[i]=r[1];jParts[i]=r[2];fParts[i]=r[3];
    jOff[i+1]=jOff[i]+r[2].length+1;fOff[i+1]=fOff[i]+r[3].length+1;}
  _searchIndex={tables:raw.tables,tableIdx,ids,jOff,fOff,
    joinedAll:jParts.join('\n'),fjoinedAll:fParts.join('\n')};
  delete cache.search_index;
 }catch(e){_searchIndexBad=true;}
 return _searchIndex;
}
function indexCandidates(term,ft){
 const idx=searchIndex();if(!idx)return null;
 const found=new Set();
 const scan=(hay,off,needle)=>{
   if(!needle)return;
   let pos=hay.indexOf(needle);
   while(pos!==-1){
     let lo=0,hi=off.length-2;
     while(lo<hi){const mid=(lo+hi+1)>>1;if(off[mid]<=pos)lo=mid;else hi=mid-1;}
     found.add(lo);
     pos=hay.indexOf(needle,off[lo+1]);
   }
 };
 scan(idx.joinedAll,idx.jOff,term);
 if(ft)scan(idx.fjoinedAll,idx.fOff,ft);
 return [...found].sort((a,b)=>a-b);
}
function candidateIdSet(table,term,ft){
 if(!table||term.includes('\n'))return null;
 const cand=indexCandidates(term,ft);if(cand===null)return null;
 const idx=_searchIndex,ti=idx.tables.indexOf(table);
 if(ti===-1)return null;
 const set=new Set();
 for(const i of cand)if(idx.tableIdx[i]===ti)set.add(idx.ids[i]);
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
     const sc=v===nt?(name?0:3):v.startsWith(nt)?(name?1:3):(name?2:4);
     if(best===null||sc<best)best=sc;
   }else if(ft&&(f==='ward'?wardFold(entry.fvals[i],ft):entry.fvals[i].includes(ft))){
     const fv=entry.fvals[i];
     const sc=(fv===ft?(name?0:3):fv.startsWith(ft)?(name?1:3):(name?2:4))+5;
     if(best===null||sc<best)best=sc;
   }
 }
 return best;
}

// ---- plain153 search layer (mirrors lib/handler.js; index unchanged) ----
const TABLE_LABEL={divisions:'বিভাগ division',districts:'জেলা district',upazilas:'উপজেলা upazila',unions:'ইউনিয়ন union',villages:'গ্রাম village','city-corporations':'সিটি কর্পোরেশন city corporation','city-areas':'সিটি এলাকা city area',municipalities:'পৌরসভা municipality','municipality-areas':'পৌর এলাকা municipality area','special-units':'বিশেষ ইউনিট special unit','mass-graves':'বধ্যভূমি গণকবর mass grave killing field',postcodes:'পোস্টকোড postcode',thanas:'থানা thana police station','post-offices':'পোস্ট অফিস ডাকঘর post office','tourist-places':'ভ্রমণ পর্যটন tourist place',rivers:'নদী river',haors:'হাওর haor',bils:'বিল bil beel',islands:'দ্বীপ island',chars:'চর char',hills:'পাহাড় hill',waterfalls:'ঝর্ণা জলপ্রপাত waterfall',forests:'বন জাতীয় উদ্যান forest national park','railway-stations':'রেলস্টেশন রেলওয়ে স্টেশন railway station',airports:'বিমানবন্দর airport',ports:'বন্দর নদী-বন্দর port river port',universities:'বিশ্ববিদ্যালয় ইউনিভার্সিটি university','health-facilities':'হাসপাতাল ক্লিনিক স্বাস্থ্য প্রতিষ্ঠান hospital clinic health facility','education-institutions':'শিক্ষা প্রতিষ্ঠান স্কুল কলেজ মাদ্রাসা কারিগরি education institution school college madrasa technical','primary-schools':'সরকারি প্রাথমিক বিদ্যালয় প্রাথমিক স্কুল govt primary school government primary school',cantonments:'সেনানিবাস ক্যান্টনমেন্ট cantonment cantonments','power-plants':'বিদ্যুৎকেন্দ্র বিদ্যুৎ কেন্দ্র power plant power plants power station'};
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
function parentHaystack(table,row){
  let hay=parentHayCache.get(row);
  if(hay)return hay;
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
      if(name&&v===token)l=-1; // exact full name beats whole-word-in-name
      else if(name&&v.split(/[\s,()\/-]+/).includes(token))l=0;
      if(level===null||l<level)level=l;if(level===-1)break;}
  }
  if(level!==null)return level;
  if(table==='rivers'&&RIVER_ALIAS[token]&&(row.name_bn||'').includes(RIVER_ALIAS[token]))return 1;
  const hay=parentHaystack(table,row);
  if(hay.joined.includes(token)||(ftok&&hay.fjoined.includes(ftok)))return 3;
  if(ftok&&(TABLE_LABEL_FOLDED[table]||'').includes(ftok))return 3;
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
const NO_INJECT=new Set(['villages','city-areas','municipality-areas','primary-schools']);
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
    for(const r of load(TABLES[table].file))set.add(r.id);
  return any?set:null;
}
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
    for(const [table,cfg] of Object.entries(TABLES))
      for(const row of load(cfg.file))consider(table,row);
  }else{
    const idx=_searchIndex,byTable=new Map();
    for(const i of cand){
      const table=idx.tables[idx.tableIdx[i]];
      if(!byTable.has(table))byTable.set(table,[]);
      byTable.get(table).push(idx.ids[i]);
    }
    const rowByTable=new Map();
    for(const [table,idList] of byTable){
      const want=new Set(idList),map=new Map();
      for(const row of load(TABLES[table].file))if(want.has(row.id))map.set(row.id,row);
      rowByTable.set(table,map);
    }
    for(const i of cand){
      const table=idx.tables[idx.tableIdx[i]];
      const row=rowByTable.get(table).get(idx.ids[i]);
      if(row)consider(table,row);
    }
  }
  return scored;
}
function searchMultiPage(tokens){
  const byTable=new Map();
  const add=(table,id)=>{if(!byTable.has(table))byTable.set(table,new Set());byTable.get(table).add(id);};
  let indexOk=true;
  for(const token of tokens){
    const cand=indexCandidates(token,foldTerm(token));
    if(cand===null){indexOk=false;break;}
    const idx=_searchIndex;
    for(const i of cand)add(idx.tables[idx.tableIdx[i]],idx.ids[i]);
    if(RIVER_ALIAS[token])
      for(const r of load('rivers'))if((r.name_bn||'').includes(RIVER_ALIAS[token]))add('rivers',r.id);
  }
  if(indexOk){
    const genericTables=new Set();
    for(const token of tokens){const g=GENERIC_TABLE[foldBn(token)];if(g)genericTables.add(g);}
    for(let i=0;i+1<tokens.length;i++){
      const g=GENERIC_TABLE[foldBn(tokens[i]+' '+tokens[i+1])];if(g)genericTables.add(g);
    }
    for(const g of genericTables)if(!NO_INJECT.has(g)&&TABLES[g])
      for(const r of load(TABLES[g].file))add(g,r.id);
  }
  const scored=[];
  const consider=(table,row)=>{
    const sc=matchScoreMulti(table,row,tokens);
    if(sc!==null)scored.push({s:sc,table,row,len:nameLenOf(row)});
  };
  if(!indexOk){
    for(const [table,cfg] of Object.entries(TABLES))
      for(const row of load(cfg.file))consider(table,row);
    return scored;
  }
  for(const [table,idSet] of byTable){
    if(!TABLES[table])continue;
    for(const row of load(TABLES[table].file))if(idSet.has(row.id))consider(table,row);
  }
  return scored;
}
function searchAllPage(nt,ft){
  const generic=GENERIC_TABLE[foldBn(nt)];
  if(generic&&generic!=='villages'&&TABLES[generic]){
    const own=load(TABLES[generic].file)
      .map((row,i)=>({s:i/100000,table:generic,row,len:nameLenOf(row)}));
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
const MERGED_IDS={'tourist-places':{255:248,594:376,611:907,680:675,731:762,816:849,868:771,876:681,880:819,884:619,929:907,934:699,975:681,998:667,1027:82,1028:1,1031:25,1033:49,1046:162,1075:131,1076:130,1077:132,1079:205,1082:206,1096:124,1120:1032,1130:332,1131:278,1192:339,1264:433,1270:428,1288:458,1295:467,1312:466,1332:499,1333:506,1345:516,1377:379,1384:830,1428:773,1464:226,1474:1467,1477:1470,1482:226,1496:628,1509:724,1523:700,1527:702,1539:703,1559:738,1567:735,1607:756,1608:281,1642:366,1659:514,1662:354,1668:416,1702:150,1716:110,1740:196,1743:202,1774:568,1785:588,1803:1406,1819:1798,1822:819,1833:829,1868:770,1883:636,1903:631,1907:933,1915:935,1963:532,1968:325,1970:278,1971:278,1979:303,1982:321,2011:490,2017:466,2030:441,2036:439,2039:1423,2056:1029,2070:1722,2082:60,2107:737,2128:639,2140:609,2168:82,2169:80,2175:570},'mass-graves':{377:821,1047:596,1154:627},'railway-stations':{572:291}};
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

const SLUG_ALIAS={browse:'divisions',city:'city-corporations',
 municipality:'municipalities',massgraves:'mass-graves',
 tourist:'tourist-places',special:'special-units'};
const PAGE_SLUGS=new Set([...Object.keys(TABLES),'search','sources',
 'analysis',...Object.keys(TRUST_PAGES)]);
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
 res.setHeader('Cache-Control','no-store'); // never cache a canonical redirect: a cached self-redirect loops for a day (preview, 2026-12-28)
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
 currentLang=q.lang==='en'?'en':'bn';
 // Route path, not the function path: through the production rewrite
 // url.pathname is /api/page, which sent the JS-off language toggle
 // home from every page (round 39).
 currentPath='/'+parts.join('/');
 const cq=new URLSearchParams(url.searchParams);cq.delete('path');if(injectedId)cq.delete('id');if(injectedSlug)cq.delete('slug');currentQuery=cq.toString();
 let out;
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
  if(req.method!=='GET'&&req.method!=='HEAD')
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
  else if(parts[0]==='analysis'&&parts.length===1){
    out=render({title:L('বিশ্লেষণ — Bangladesh Geo','Analysis — Bangladesh Geo'),
      description:L('বাংলাদেশের বিভাগ ও জেলার তুলনামূলক বিশ্লেষণ: জনসংখ্যা, গ্রাম, ইউনিয়ন, নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস ও বিশ্ববিদ্যালয়।',
        'Comparative analysis of the divisions and districts of Bangladesh: population, villages, unions, rivers, haors, tourist places, post offices and universities.'),
      canonical:SITE+'/analysis',noindex:dirtyParams(q).length>0,tab:'analysis',
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('বিশ্লেষণ','Analysis'),url:SITE+'/analysis',inLanguage:currentLang}},
      analysisHtml(q));
  }else if(Object.hasOwn(TRUST_PAGES,parts[0])&&parts.length===1){
    const p=TRUST_PAGES[parts[0]];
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
      +pageSearchHtml('/search',{...(isEn()?{lang:'en'}:{})},term,L('সব টেবিলে খুঁজুন…','Search all tables…'));
    if(!term){
      body+=`<p>${L('খুঁজতে উপরে গ্রাম, নদী, ভ্রমণের জায়গা বা পোস্ট অফিসের নাম লিখুন।','Type a village, river, tourist place or post office name above to search.')}</p>`;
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
        const grows=sortRows(table,rows,{sort:q['sort_'+table],order:q['order_'+table]});
        body+=TR('search-'+table)+sectionHead(`<h3><a href="/${table}${langQ()}#table-main">${esc(isEn()?TABLES[table].en:TABLES[table].bn)}</a> (${bnNum(rows.length)})</h3>`,'table-search-'+table)
          +dataTable(table,grows,gpg,'/search',sortParams,{pageParam:'page_'+table,sortParam:'sort_'+table,orderParam:'order_'+table,anchor:'table-search-'+table})+TRE;
      }
      body+=`<p>${L('তথ্যসূত্র: প্রতিটি তালিকার সূত্র তথ্যসূত্র পেজে দেওয়া আছে।','Source: each list’s source is named on the Sources page.')}</p>`;
    }
    body+=`<p>${apiLink('search',{...(term?{q:term}:{}),...(q.perPage?{perPage:q.perPage}:{})})}</p></section>`;
    out=render({title:L(`খুঁজুন: ${term} — Bangladesh Geo`,`Search: ${term} — Bangladesh Geo`),
      description:L(`বাংলাদেশের গ্রাম, নদী, ভ্রমণের জায়গা, পোস্ট অফিস, বিশ্ববিদ্যালয়সহ সব তালিকায় খুঁজুন।`,
        `Search all Bangladesh Geo lists: villages, rivers, tourist places, post offices, universities and more.`),
      canonical:SITE+'/search',noindex:true,tab:null},body);
  }else if(Object.hasOwn(TABLES,parts[0])&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    let rows=load(cfg.file);
    for(const f of cfg.filters)if(q[f]!==undefined)rows=applyFilter(rows,f,q[f]);
    rows=applyRanges(table,rows,q);
    rows=qFilter(rows,q.q,table);
    rows=sortRows(table,rows,q);
    const total=rows.length;
    const PARENT_TABLE={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',union_id:'unions',thana_id:'thanas',city_corporation_id:'city-corporations',municipality_id:'municipalities',village_id:'villages',city_area_id:'city-areas',municipality_area_id:'municipality-areas',special_unit_id:'special-units'};
    const parentHint=Object.keys(PARENT_TABLE).filter(f=>cfg.filters.includes(f)&&q[f])
      .map(f=>{const r=byId(PARENT_TABLE[f],q[f]);return r?nm(r):null;}).filter(Boolean).join(', ');
    const parentField=['village_id','city_area_id','municipality_area_id','union_id','thana_id','special_unit_id','municipality_id','city_corporation_id','upazila_id','district_id','division_id']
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
      itemListLd(table,rows,total,sentence.replace(/:$/,''),pg)]};
    // Combined tab (Jumman, 2026-12-26): পোস্ট অফিস ও পোস্টকোড is ONE tab,
    // so its page shows BOTH lists — post offices first, then postcodes
    // (and the reverse on /postcodes). One search filters both; each list
    // paginates/sorts independently (page_postcodes / sort_postcodes …).
    const combined=table==='post-offices'?'postcodes':table==='postcodes'?'post-offices':null;
    let combinedHtml='',combinedState={},combinedApiParams=null;
    if(combined){
      let rows2=load(TABLES[combined].file);
      for(const f of TABLES[combined].filters)
        if(q[f]!==undefined)rows2=applyFilter(rows2,f,q[f]);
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
      +(isEn()
        ?`<p class="meta">Total <strong>${bnNum(total)}</strong> · Page ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · Showing ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`
        :`<p class="meta">মোট <strong>${bnNum(total)}টি</strong> · পৃষ্ঠা ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · দেখানো হচ্ছে ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`)
      +`${linkList(table,rows,pg,'/'+table,{...filterParams,...sortParams,...combinedState,...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})},{anchor:'table-main'})}${TRE}`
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
      const FK={divisions:'division_id',districts:'district_id',upazilas:'upazila_id',unions:'union_id',villages:'village_id',thanas:'thana_id',postcodes:'postcode_id','city-corporations':'city_corporation_id',municipalities:'municipality_id','special-units':'special_unit_id','city-areas':'city_area_id','municipality-areas':'municipality_area_id'};
      const fk=FK[table];
      const RELATED={
        division_id:['districts','upazilas','unions','villages','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches'],
        district_id:['upazilas','unions','villages','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches'],
        upazila_id:['unions','villages','municipalities','municipality-areas','thanas','special-units','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches'],
        union_id:['villages','mass-graves','tourist-places','universities','railway-stations','airports','ports','health-facilities','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants'],
        village_id:['mass-graves','tourist-places','universities','railway-stations','airports','ports','health-facilities','medical-colleges','gi-products','export-processing-zones'],
        city_area_id:['tourist-places','mass-graves','universities','railway-stations','airports','ports','health-facilities'],
        thana_id:['tourist-places','post-offices','mass-graves','universities','railway-stations','airports','ports','health-facilities','medical-colleges','gas-fields','gi-products','export-processing-zones','weather-stations','education-institutions','primary-schools','cantonments','power-plants','bank-branches'],
        postcode_id:['post-offices'],
        city_corporation_id:['city-areas','thanas','post-offices','mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities','primary-schools','power-plants','bank-branches'],
        municipality_id:['municipality-areas','mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities','primary-schools','power-plants'],
        municipality_area_id:['mass-graves','tourist-places','railway-stations','airports','ports','universities','health-facilities'],
        special_unit_id:['villages'],
      };
      const ch=CHILDREN[table];
      let relTables=fk?(RELATED[fk]||[]).filter(t=>t!==table):[];
      if(ch)relTables=[ch[0],...relTables.filter(t=>t!==ch[0])];
      const relKey=fk?table+':'+row.id:null;
      let relData=relKey?relCache.get(relKey):null;
      if(!relData){
        relData=relTables
          .map(t=>[t,load(TABLES[t].file).filter(r=>matchesParent(r,fk,row.id))])
          .filter(([,rows])=>rows.length);
        if(relKey){ if(relCache.size>=48)relCache.clear(); relCache.set(relKey,relData); }
      }
      // Rivers are parents of their distributaries (parent_river_id):
      // reverse list শাখা নদীসমূহ, like every other parent-child relation.
      if(table==='rivers'){
        const kids=load('rivers').filter(r=>r.parent_river_id===row.id);
        if(kids.length)relData.unshift(['rivers',kids]);
        // Ports on this river (port_rivers junction; Jumman, 2026-12-26:
        // বন্দর এর মূল প্যারেন্ট তার নদী) — নদী-বন্দরসমূহ below শাখা নদীসমূহ,
        // only when ports exist for this river.
        const riverPorts=load('ports').filter(r=>Array.isArray(r.river_ids)&&r.river_ids.includes(row.id));
        if(riverPorts.length)relData.push(['ports',riverPorts]);
      }
      for(const [t,rows] of relData){
        const region=ch&&t===ch[0]?'child':t==='tourist-places'?'tourist':'rel-'+t;
        extraCounts.push([table==='rivers'&&t==='rivers'?L('শাখা নদীসমূহ','Distributaries')
          :(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn),
          // Explicit detail path (not bare #anchor): the count must
          // land on this page's related section even when copied,
          // middle-clicked, or clicked from a ?q=-filtered detail
          // where that section is hidden (Jumman, 2026-12-28).
          `<a href="${detailPath(table,row)}${langQ()}#table-${region}">${isEn()?bnNum(rows.length):bnNum(rows.length)+'টি'}</a>`]);}
      // Each related table paginates/sorts independently; child keeps the
      // plain ?page=&sort= names, tourist its touristPage/tsort names.
      const paramNames=t=>ch&&t===ch[0]?['page','sort','order']
        :t==='tourist-places'?['touristPage','tsort','torder']
        :['page_'+t,'sort_'+t,'order_'+t];
      const detailParams={};
      if(q.perPage)detailParams.perPage=q.perPage;
      if(q.q)detailParams.q=q.q; // one ?q= filters every related table below
      for(const [t] of relData){const [pp,sp,op]=paramNames(t);
        if(q[pp]&&q[pp]!=='1')detailParams[pp]=q[pp];
        if(sortState(q,sp,op).sort){detailParams[sp]=q[sp];detailParams[op]=sortState(q,sp,op).order;}}
      let shownRelated=0;
      for(const [t,rows0] of relData){const [pp,sp,op]=paramNames(t);
        const rows=sortRows(t,qFilter(rows0,q.q,t),{sort:q[sp],order:q[op]});
        // Search-filtered empty related lists are hidden, not shown as
        // 0-count sections (Rajshahi detail with ?q= showed districts 0,
        // villages 0 … — Jumman, 2026-12-28). Genuinely empty lists
        // were already dropped from relData above.
        if(q.q&&!rows.length)continue;
        shownRelated++;
        const pg=pageInfo(q,rows.length,pp);
        const region=ch&&t===ch[0]?'child':t==='tourist-places'?'tourist':'rel-'+t;
        const isKids=table==='rivers'&&t==='rivers';
        relatedHtml+=TR(region)
          +`<h3 class="section-title">${esc(isKids?L('শাখা নদীসমূহ','Distributaries'):(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn))}</h3>`
          +sectionHead(`<p>${isKids?(isEn()
            ?`<strong>${bnNum(rows.length)}</strong> distributaries listed with us so far of <a href="${detailPath('rivers',row)}?lang=en">${esc(nm(row))}</a>:`
            :`<a href="${detailPath('rivers',row)}">${esc(nm(row))}</a>-এর আমাদের কাছে তালিকাভুক্ত <strong>${bnNum(rows.length)}টি</strong> শাখা নদী:`)
            :listSentenceHtml(t,rows.length,row,table)}</p>`,'table-'+region,'sentence')
          +dataTable(t,rows,pg,detailPath(table,row),detailParams,{pageParam:pp,sortParam:sp,orderParam:op,anchor:'table-'+region})
          +TRE;
        if(ch&&t===ch[0])jsonld['@graph'].push(itemListLd(t,rows,rows.length,listSentence(t,rows.length,row).replace(/:$/,''),pg));
      }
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
 if(q.fragment==='table'&&out.status===200){
   const name=(q.region||'').replace(/[^a-z-]/g,'');
   const re=name?new RegExp('<!--table-region-start:'+name+'-->([\\s\\S]*?)<!--table-region-end-->')
                :/<!--table-region-start:[a-z-]+-->([\s\S]*?)<!--table-region-end-->/;
   const m=out.html.match(re);
   out={html:m?m[1]:'',status:m?200:404};
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 // 404/fragment-miss/error-fallback must not be CDN-cached (round 9).
 res.setHeader('Cache-Control',(out.status===200&&!out.noCache)
   ?'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
   :'no-store');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(out.html);
};
