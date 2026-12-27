// Server-side meta injection + crawler prerender for UI routes.
// UI URL mirrors API: /villages/8191 here, /api/villages/8191 for JSON.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SITE='https://geo.jummania.com';
// Data last-updated date (Jumman, 2026-12-26): shown as plain text in the
// footer so time-sensitive statuses (e.g. a port under construction) are
// not misleading later. Update this ONE constant when data changes;
// never render today's date automatically. shell.html/app.js carry the
// same text as fallback/JS-toggle mirror — keep them in sync.
const DATA_UPDATED='2026-12-27';
const lastUpdatedText=()=>{const [y,m,d]=DATA_UPDATED.split('-').map(Number);
 const bnM=['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
 const enM=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const bn=n=>String(n).replace(/\d/g,c=>'০১২৩৪৫৬৭৮৯'[c]);
 return isEn()?`Last updated: ${d} ${enM[m-1]} ${y}`:`সর্বশেষ হালনাগাদ: ${bn(d)} ${bnM[m-1]} ${bn(y)}`;};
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
 'post-offices':{file:'post_offices',bn:'পোস্ট অফিস',en:'Post Office',pluralBn:'পোস্ট অফিসসমূহ',pluralEn:'Post Offices'},
 'tourist-places':{file:'tourist_places',bn:'ভ্রমণের জায়গা',en:'Tourist Place',pluralBn:'ভ্রমণের জায়গাসমূহ',pluralEn:'Tourist Places'},
 rivers:{file:'rivers',bn:'নদী',en:'River',pluralBn:'নদীসমূহ',pluralEn:'Rivers'},
 haors:{file:'haors',bn:'হাওর',en:'Haor',pluralBn:'হাওরসমূহ',pluralEn:'Haors'},
 bils:{file:'bils',bn:'বিল',en:'Bil',pluralBn:'বিলসমূহ',pluralEn:'Bils'},
 islands:{file:'islands',bn:'দ্বীপ',en:'Island',pluralBn:'দ্বীপসমূহ',pluralEn:'Islands'},
 chars:{file:'chars',bn:'চর',en:'Char',pluralBn:'চরসমূহ',pluralEn:'Chars'},
 hills:{file:'hills',bn:'পাহাড়',en:'Hill',pluralBn:'পাহাড়সমূহ',pluralEn:'Hills'},
 waterfalls:{file:'waterfalls',bn:'ঝরনা',en:'Waterfall',pluralBn:'ঝরনাসমূহ',pluralEn:'Waterfalls'},
 forests:{file:'forests',bn:'বন ও জাতীয় উদ্যান',en:'Forest & National Park',pluralBn:'বন ও জাতীয় উদ্যানসমূহ',pluralEn:'Forests & National Parks'},
 'railway-stations':{file:'railway_stations',bn:'রেলস্টেশন',en:'Railway Station',pluralBn:'রেলস্টেশনসমূহ',pluralEn:'Railway Stations'},
 airports:{file:'airports',bn:'বিমানবন্দর',en:'Airport',pluralBn:'বিমানবন্দরসমূহ',pluralEn:'Airports'},
 ports:{file:'ports',bn:'নদী-বন্দর',en:'River Port',pluralBn:'নদী-বন্দরসমূহ',pluralEn:'River Ports'},
 universities:{file:'universities',bn:'বিশ্ববিদ্যালয়',en:'University',pluralBn:'বিশ্ববিদ্যালয়সমূহ',pluralEn:'Universities'},
};
const TABLE_TAB={divisions:'browse',districts:'districts',upazilas:'upazilas',unions:'unions',villages:'villages',
 'city-corporations':'city','city-areas':'city-areas',municipalities:'municipality','municipality-areas':'municipality-areas',
 'special-units':'special','mass-graves':'massgraves',postcodes:'postcodes',thanas:'thanas','post-offices':'postcodes','tourist-places':'tourist',rivers:'rivers',haors:'haors',bils:'bils',islands:'islands',chars:'chars',hills:'hills',waterfalls:'waterfalls',forests:'forests','railway-stations':'railway-stations',airports:'airports',ports:'ports',universities:'universities'};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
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
 postcodes:'তথ্যসূত্র: বাংলাদেশ ডাক বিভাগ (bdpost.gov.bd) ও ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম একডাক (ekdak.com) তালিকার সঙ্গে যাচাই করা পোস্টকোড; আনুমানিক অক্ষাংশ-দ্রাঘিমাংশ GeoNames (CC BY 4.0, geonames.org) থেকে যাচাই করে।',
 thanas:'তথ্যসূত্র: নতুন থানা NICAR অনুমোদন অনুযায়ী (সরকারি); মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া — সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত পাওয়া যায়নি।',
 'post-offices':'তথ্যসূত্র: একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্মের পোস্ট অফিস তালিকা (৯,৭৮৮টি); বাংলা নাম যাচাই করা সূত্র থেকে; যাচাই হয়নি এমন নাম জানা নেই।',
 'mass-graves':'তথ্যসূত্র: মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের বধ্যভূমি ও গণকবরের তালিকা (সরকারি); সহায়ক সংগ্রামের নোটবুক।',
 'tourist-places':'তথ্যসূত্র: বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর ও Beautiful Bangladesh (সরকারি); সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24 ও TravelerBD।',
 haors:'বিশেষ দ্রষ্টব্য: এই তালিকা মৎস্য অধিদপ্তরের "হাওড় সংক্রান্ত তথ্য" ছক অনুযায়ী (হালনাগাদ ২৩ জুন ২০২৫, fisheries.gov.bd), ৭ জেলার ৩০৯টি হাওর, সঙ্গে হাওর বোর্ডের Master Plan (২০১২, DBHWD Dec 2016) থেকে সাম্প্রতিক অস্তিত্ব যাচাই করা আরও ৫টি — মোট ৩১৩টি। Master Plan অনুযায়ী হাওর ৩৭৩টি; দুই সরকারি তালিকার সংখ্যায় অমিল আছে, বাকিগুলো যাচাইাধীন।',
 bils:'বিশেষ দ্রষ্টব্য: এই তালিকা DBHWD Classification of Wetlands Annexure 4 (Dec 2016, WARPO NWRD তথ্য) অনুযায়ী চিহ্নিত ২,৮৪৪টি বিল (Annexure 4-এর ২,৮২৫ + উইকিপিডিয়া ও আদার ব্যাপারী থেকে যাচাই করা ১৯) — দেশের সব বিল নয়; সরকারি হিসাবে বিলের সংখ্যা অনেক বেশি (হাওর অঞ্চলেই প্রায় ৬,৩০০, FAP 6 1994)।',
 islands:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) অনুযায়ী উপকূলীয় দ্বীপ — পুরোনো তথ্য, ভাঙন ও পলিতে দ্বীপ-চর বদলায়; দেশের সব দ্বীপ নয়।',
 chars:'বিশেষ দ্রষ্টব্য: এই তালিকা PDO-ICZM/WARPO Inventory (Mar 2002) অনুযায়ী উপকূলীয় চর (বিচ্ছিন্ন ও সংলগ্ন) — পুরোনো তথ্য, চর ভাঙে ও গড়ে; অভ্যন্তরীণ নদীর চর এতে নেই, দেশের সব চর নয়।',
 hills:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ পাহাড়-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার পর্বতের তালিকা ও বিষয়শ্রেণী অনুযায়ী। উচ্চতা GPS-ভিত্তিক; সরকারিভাবে স্বীকৃত সর্বোচ্চ চূড়া তাজিং ডং (বিজয়), GPS মাপে সাকা হাফং সর্বোচ্চ।',
 waterfalls:'বিশেষ দ্রষ্টব্য: সরকারি পূর্ণাঙ্গ ঝরনা-তালিকা নেই; এই তালিকা বাংলা উইকিপিডিয়ার জলপ্রপাত বিষয়শ্রেণী অনুযায়ী, অবস্থান যাচাই করা।',
 forests:'বিশেষ দ্রষ্টব্য: স্থলভাগের সংরক্ষিত বনাঞ্চল — জাতীয় উদ্যান ১৯, বন্যপ্রাণী অভয়ারণ্য ১৯, ইকোপার্ক ১০, সাফারি পার্ক ২ ও অন্যান্য ৩; বন অধিদপ্তরের ঘোষণা অনুযায়ী (উইকিপিডিয়া তালিকা)। সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য এতে নেই।',
 'railway-stations':'বিশেষ দ্রষ্টব্য: ট্রেন সংখ্যা বাংলাদেশ রেলওয়ের app.rail.bd (সরকারি) থেকে; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD মিলিয়ে ৫৭১টি — সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা প্রকাশিত নেই।',
 airports:'বিশেষ দ্রষ্টব্য: বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) অনুযায়ী; আন্তর্জাতিক ৩, অভ্যন্তরীণ চালু ৫, বাকিগুলো সীমিত/নির্মাণাধীন।',
 ports:'বিশেষ দ্রষ্টব্য: সমুদ্রবন্দর ৪, স্থলবন্দর ২৪ (ঘোষিত; চিলাহাটি, দৌলতগঞ্জ ও তেগামুখ বন্ধ, বাল্লা স্থগিত — অবস্থা কলামে চিহ্নিত), নদীবন্দর ৫৬ — সংশ্লিষ্ট কর্তৃপক্ষের তালিকা অনুযায়ী।',
 universities:'বিশেষ দ্রষ্টব্য: UGC-র তালিকা অনুযায়ী সরকারি ৬১, বেসরকারি ১১৬, আন্তর্জাতিক ৩, সিবিএইচই ১ — মোট ১৮১টি।',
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
 islands:'Note: coastal islands from the PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars (Mar 2002) — old data; islands and chars change with erosion and accretion; not all islands of the country.',
 chars:'Note: coastal chars (detached and attached) from the PDO-ICZM/WARPO Inventory (Mar 2002) — old data; chars erode and form anew; inland river chars are not included; not all chars of the country.',
 hills:'Note: no official complete hill list exists; this follows Bengali Wikipedia peak list and categories. Heights are GPS-based; officially recognised highest is Tazing Dong (Bijoy), by GPS Saka Haphong is highest.',
 waterfalls:'Note: no official complete waterfall list exists; this follows the Bengali Wikipedia waterfall category with verified locations.',
 forests:'Note: terrestrial protected forests — 19 national parks, 19 wildlife sanctuaries, 10 ecoparks, 2 safari parks, 3 others; per Forest Department declarations (Wikipedia list). Marine protected areas and dolphin sanctuaries are not included.',
 'railway-stations':'Note: train counts from Bangladesh Railway app.rail.bd (government); base list of 571 from supporting Bengali Wikipedia and RailTrack BD — no official complete station list is published.',
 airports:'Note: per Civil Aviation Authority of Bangladesh (CAAB); 3 international, 5 domestic operational, rest limited/under construction.',
 ports:'Note: 4 sea ports, 24 land ports (declared; Chilahati, Daulatganj and Tegamukh closed, Balla suspended — marked in the status column), 56 river ports — per respective authorities.',
 universities:'Note: per UGC list - 61 public, 116 private, 3 international, 1 CBHE - 181 in total.',
 rivers:'Note: this list follows the official "List of Rivers of Bangladesh" (1 Boishakh 1432), jointly prepared by the Ministry of Water Resources, Ministry of Shipping, BWDB and the National River Conservation Commission — 1,415 rivers.',
};
const sourceLine=t=>isEn()?(SOURCES_EN[t]||'Source: Population and Housing Census 2022, Bangladesh Bureau of Statistics (BBS); Bengali names from the BBS geocode list.')
 :(SOURCES[t]||'তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।');
const locative=name=>{name=String(name||'');return /[া]$/.test(name)?name+'য়':/[নরলগমপ]$/.test(name)?name+'ে':name+'তে';};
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
   return html?`<a href="/districts/${id}${langQ()}">${esc(label)}</a>`:label;}).filter(Boolean);
 if(!names.length)return null;
 if(isEn())return `, flowing through ${names.join(', ')}`;
 const joined=names.length>1?names.slice(0,-1).join(', ')+' ও '+names[names.length-1]:names[0];
 return `, যা ${joined} জেলায় প্রবাহিত`;
}
function describeParts(table,row,chain){
 const cfg=TABLES[table];
 if(isEn()){
  let first=`${nm(row)} is ${/^[aeiou]/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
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
  let first=`${esc(nm(row))} is ${/^[aeiou]/i.test(cfg.en)?'an':'a'} ${cfg.en.toLowerCase()}`;
  const locEn=row.location_text_en?esc(row.location_text_en)+' area, ':'';
  const flowEnH=flowClause(table,row,true);
  if(flowEnH)first+=flowEnH;
  else if(chain.length||locEn)first+=`, located in ${locEn}${chain.map(p=>`<a href="/${p.table}/${p.row.id}?lang=en">${esc(parentEn(p))}</a>`).join(', ')}`;
  first+='.';
  const prEn=table==='rivers'?byId('rivers',row.parent_river_id):null;
  if(prEn)first+=` It is a distributary of <a href="/rivers/${prEn.id}?lang=en">${esc(nm(prEn))}</a>.`;
  return `<p class="detail-sentence">${first}</p>`;
 }
 let first=`${esc(nm(row))} একটি ${cfg.bn}`;
 const loc=row.location_text_bn?esc(locative(row.location_text_bn+' এলাকা'))+', ':'';
 const flowBnH=flowClause(table,row,true);
 if(flowBnH)first+=flowBnH;
 else if(chain.length||loc)first+=`, যা ${loc}${chain.map(p=>`<a href="/${p.table}/${p.row.id}">${esc(parentLoc(p))}</a>`).join(', ')} অবস্থিত`;
 first+='।';
 const prBn=table==='rivers'?byId('rivers',row.parent_river_id):null;
 if(prBn)first+=` এটি <a href="/rivers/${prBn.id}">${esc(nm(prBn))}</a>-এর শাখা নদী।`;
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
 const distDiv={},upaDist={},unionUpa={},specUpa={};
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
     gravesShare:graves.length?(n.graves[d.id]||0)/graves.length*100:0,
     postOfficesPerLakh:pop?(n.postOffices[d.id]||0)/pop*100000:0,
     avgHousehold:hh?pop/hh:0,sexRatio:t.population_male?(t.population_female||0)/t.population_male*100:0,
     villagesPerUnion:n.unions[d.id]?(n.villages[d.id]||0)/n.unions[d.id]:0};});
}
function compareTable(stats,cols,sortKey,param,linkTable,q){
 const total=stats.reduce((a,r)=>a+r.population,0);
 for(const r of stats)r.share=total?r.population/total*100:0;
 if(!cols.some(c=>c[0]===sortKey))sortKey=cols[0][0];
 const rows=[...stats].sort((a,b)=>b[sortKey]-a[sortKey]);
 const dec=k=>['share','avgHousehold','sexRatio','villagesPerUnion','gravesShare','postOfficesPerLakh'].includes(k);
 const keep=Object.entries(q||{}).filter(([k])=>k!==param&&k!=='lang')
   .map(([k,v])=>'&'+k+'='+encodeURIComponent(v)).join('');
 const fmt=(k,v)=>k==='gravesShare'?((v>0&&v<0.1)?(isEn()?v.toFixed(2):bnNum(v.toFixed(2))):(isEn()?v.toFixed(1):bnNum(Math.round(v*10)/10)))+'%':dec(k)?(isEn()?v.toFixed(1):bnNum(Math.round(v*10)/10))+(k==='share'?'%':''):bnNum(v);
 const head='<tr><th>#</th><th>'+L('নাম','Name')+'</th>'+cols.map(([k,bn,en])=>
   `<th><a href="/analysis?${param}=${k}${keep}${isEn()?'&lang=en':''}">${esc(isEn()?en:bn)}</a></th>`).join('')+'</tr>';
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
 const topBy=k=>[...dists].sort((a,b)=>b[k]-a[k])[0];
 const maxBy=(rows,f)=>rows.filter(r=>r[f]!=null).sort((a,b)=>b[f]-a[f])[0];
 const longestRiver=maxBy(load('rivers'),'length_km');
 const largestHaor=maxBy(load('haors'),'area_ha');
 const largestBil=maxBy(load('bils'),'area_ha');
 const highestHill=maxBy(load('hills'),'height_m');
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
 const natureCols=[['rivers','নদী','Rivers'],['haors','হাওর','Haors'],
  ['bils','বিল','Bils'],['islands','দ্বীপ','Islands'],['chars','চর','Chars'],
  ['hills','পাহাড়','Hills'],['waterfalls','ঝরনা','Waterfalls'],
  ['forests','বন ও জাতীয় উদ্যান','Forests & national parks']];
 const placeCols=[['tourist','ভ্রমণের জায়গা','Tourist places'],
  ['graves','বধ্যভূমি ও গণকবর','Killing fields'],
  ['gravesShare','বধ্যভূমি ও গণকবর (মোটের %)','Killing fields (% of total)'],
  ['railway','রেলস্টেশন','Railway stations'],['airports','বিমানবন্দর','Airports'],
  ['ports','নদী-বন্দর','River Ports'],['universities','বিশ্ববিদ্যালয়','Universities'],
  ['postOffices','পোস্ট অফিস','Post offices'],
  ['postOfficesPerLakh','প্রতি লাখ জনে পোস্ট অফিস','Post offices per lakh people']];
 const basis=`<p class="analysis-note">${L('একাধিক জেলা বা বিভাগে প্রবাহিত নদী, হাওর ও বিল প্রতিটি জেলা ও বিভাগেই গণনা করা হয়েছে, তাই এই টেবিলগুলোর যোগফল মোট সংখ্যার বেশি হতে পারে। বধ্যভূমি ও গণকবরের শতাংশ আমাদের কাছে তালিকাভুক্ত মোট বধ্যভূমি ও গণকবরের অংশ; প্রতি লাখ জনে পোস্ট অফিসের হিসাব জনশুমারি ২০২২-এর জনসংখ্যা অনুযায়ী।','A river, haor or bil flowing through several districts or divisions is counted in each of them, so these tables can add up to more than the national total. The killing-fields percentage is the share of all killing fields and mass graves listed with us; post offices per lakh people use Census 2022 population.')}</p>`;
 return `<section class="seo-prerender"><h2>${L('বিশ্লেষণ','Analysis')}</h2>`
   +`<h3>${L('বিভাগীয় তুলনা','Divisional comparison')}</h3>`
   +compareTable(areaStats('division'),divCols,q.sort,'sort','divisions',q)
   +`<h3>${L('জেলার তুলনা','District comparison')}</h3>`
   +compareTable(areaStats('district'),distCols,q.dsort,'dsort','districts',q)
   +basis
   +`<h3>${L('প্রকৃতি ও জল: বিভাগ অনুযায়ী','Nature & water by division')}</h3>`
   +compareTable(areaStats('division'),natureCols,q.nsort,'nsort','divisions',q)
   +`<h3>${L('প্রকৃতি ও জল: জেলা অনুযায়ী','Nature & water by district')}</h3>`
   +compareTable(areaStats('district'),natureCols,q.ndsort,'ndsort','districts',q)
   +`<h3>${L('জায়গা ও সেবা: বিভাগ অনুযায়ী','Places & services by division')}</h3>`
   +compareTable(areaStats('division'),placeCols,q.psort,'psort','divisions',q)
   +`<h3>${L('জায়গা ও সেবা: জেলা অনুযায়ী','Places & services by district')}</h3>`
   +compareTable(areaStats('district'),placeCols,q.pdsort,'pdsort','districts',q)
   +extremesHtml()+commonNamesHtml()+formedDecadeHtml()+analysisNote()
   +`<p>${esc(sourceLine('divisions'))}</p></section>`;
}
// All useful Excel/API fields, shown once as a structured table:
// population breakdown first, then the remaining fields.
function detailFacts(table,row,extraCounts,chain){
 const items=[];
 const LABEL_EN={'মোট জনসংখ্যা':'Total population','জনসংখ্যা':'Population','পুরুষ':'Male','নারী':'Female','হিজড়া':'Hijra','খানা':'Households','পোস্টকোড':'Postcode','গঠিত':'Formed','অবস্থান':'Location','ধরন':'Type','ওয়ার্ড':'Ward','ওয়ার্ড কোড':'Ward code','থানা':'Thana','থানা কোড':'Thana code','মৌজা':'Mauza','মৌজা কোড':'Mauza code','গ্রাম কোড':'Village code','BBS কোড':'BBS code','অবস্থান (বিবরণ)':'Location (description)','জনসংখ্যার অবস্থান':'Rank by population','আয়তন':'Area','প্রতিষ্ঠিত':'Established','উচ্চতা':'Height','দৈর্ঘ্য':'Length','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','স্থানীয় নাম':'Local name','মূল নদী':'Parent river','শাখা নদী':'Distributaries','প্রবাহিত জেলা':'Districts it flows through','প্রবাহিত উপজেলা':'Upazilas it flows through','অবস্থিত জেলা':'District','অবস্থিত উপজেলা':'Upazila','ঠিকানা':'Address','রেললাইন':'Railway line','স্টেশন কোড':'Station code','ট্রেন চলাচল':'Trains','আগের স্টেশন':'Previous station','পরের স্টেশন':'Next station','চালু':'Opened','প্ল্যাটফর্ম':'Platforms','পার্কিং':'Parking','সাইকেল সুবিধা':'Bicycle facility','প্রতিবন্ধী প্রবেশাধিকার':'Disabled access','পরিচালক':'Operator','IATA কোড':'IATA code','ICAO কোড':'ICAO code','রানওয়ে':'Runway','উচ্চতা (সমুদ্রপৃষ্ঠ)':'Elevation','ঘোষণার তারিখ':'Declaration date','কর্তৃপক্ষ':'Authority','নদী':'River','অবস্থা':'Status','অবস্থার অর্থ':'What this means','ধরনের অর্থ':'What this means','বাপাউবো জোন':'BWDB zone','সীমান্ত নদী':'Border river','প্রবাহ':'Flow','তারিখ':'Date','দাগ নম্বর':'Dag no.','খতিয়ান নম্বর':'Khatian no.','জেলা (সূত্র অনুযায়ী)':'District (according to source)','উপজেলা (সূত্র অনুযায়ী)':'Upazila (according to source)','গ্রাম (সূত্র অনুযায়ী)':'Village (according to source)'};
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
   add('জনসংখ্যার অবস্থান',L(`জনসংখ্যায় ${bnNum(rows.length)}টির মধ্যে ${bnNum(rank)} নম্বর, দেশের ${bnNum(Math.round(share*100)/100)}%`,
     `rank ${bnNum(rank)} of ${bnNum(rows.length)} by population, ${share.toFixed(2)}% of the country`));
 }
 if(row.postcode)add('পোস্টকোড',row.postcode);
 if(row.formed_year)add('গঠিত',isEn()?`in ${bnYear(row.formed_year)}`:`${bnYear(row.formed_year)} সালে`);
 if(row.latitude!=null&&row.longitude!=null)addHtml('অবস্থান',
   `${row.latitude}, ${row.longitude} · <a href="https://www.openstreetmap.org/?mlat=${row.latitude}&amp;mlon=${row.longitude}#map=13/${row.latitude}/${row.longitude}" target="_blank" rel="noopener">${L('মানচিত্রে দেখুন','View on map')}</a>`);
 const typeBn={mass_grave:'গণকবর',boddhobhumi:'বধ্যভূমি',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached:'বিচ্ছিন্ন চর',attached:'সংলগ্ন চর',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',killing_field:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',railway_station:'রেলস্টেশন',public:'সরকারি',private:'বেসরকারি',international:'আন্তর্জাতিক',cbhe:'সিবিএইচই',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন'};
 const typeEn={international:'International',domestic:'Domestic',public:'Public',private:'Private',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',torture_centre:'Torture centre',genocide_site:'Genocide site'};
 const typeTxt=t=>isEn()?(typeEn[t]||String(t).replace(/_/g,' ')):(typeBn[t]||t);
 if(Array.isArray(row.type))add('ধরন',row.type.map(typeTxt).join(', '));
 else if(row.type)add('ধরন',typeTxt(row.type));
 if(row.type_bn&&!row.type)add('ধরন',isEn()?({'মেট্রোপলিটন থানা':'Metropolitan thana','নন-মেট্রোপলিটন থানা':'Non-metropolitan thana'}[row.type_bn]||row.type_bn):row.type_bn);
 else if(!isEn()&&row.type_bn&&row.type_bn!==typeTxt(row.type))add('ধরন',row.type_bn);
 if(row.area_ha!=null)add('আয়তন',isEn()?bnNum(row.area_ha)+' hectares':bnNum(row.area_ha)+' হেক্টর');
 if(row.established_year)add('প্রতিষ্ঠিত',isEn()?String(row.established_year):bnYear(row.established_year)+' সালে');
 if(row.height_m!=null)add('উচ্চতা',isEn()?bnNum(row.height_m)+' m':bnNum(row.height_m)+' মিটার');
 if(row.length_km!=null)add('দৈর্ঘ্য',isEn()?bnNum(row.length_km)+' km':bnNum(row.length_km)+' কিলোমিটার');
 if(row.source_mouth)add('উৎস মুখ',row.source_mouth);
 if(row.outfall_mouth)add('পতিত মুখ',row.outfall_mouth);
 if(row.local_name)add('স্থানীয় নাম',row.local_name);
 if(table==='rivers'&&row.parent_river_id)addHtml('মূল নদী',placeCell('rivers',row.parent_river_id));
 const STATUS_TXT={vanished:L('হারিয়ে গেছে (নিমজ্জিত)','Vanished (submerged)'),proposed:L('প্রস্তাবিত','Proposed'),closed:L('বন্ধ','Closed'),suspended:L('স্থগিত','Suspended'),declared:L('ঘোষিত','Declared'),operational:L('চালু','Operational'),operational_bot:L('চালু (BOT)','Operational (BOT)'),declared_not_operational:L('ঘোষিত, চালু হয়নি','Declared, not operational'),declared_awaiting_activation:L('ঘোষিত, চালুর অপেক্ষায়','Declared, awaiting activation'),declared_reconstruction:L('ঘোষিত (পুনর্গঠনাধীন)','Declared (under reconstruction)'),declared_closed_awaiting_reopening:L('ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়','Declared, closed — awaiting reopening'),under_construction:L('নির্মাণাধীন','Under construction')};
 if(row.status&&row.status!=='existing'&&!row.status_bn)add('অবস্থা',STATUS_TXT[row.status]||String(row.status).replace(/_/g,' '));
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
  GPO:L('GPO (General Post Office): প্রধান ডাকঘর।','GPO: General Post Office.'),
  HO:L('HO (Head Post Office): প্রধান ডাকঘর (জেলা পর্যায়ের)।','HO: Head Post Office.'),
  SO:L('SO (Sub Office): উপ-ডাকঘর।','SO: Sub Office.'),
  TSO:L('TSO (Town Sub Office): শহরের উপ-ডাকঘর।','TSO: Town Sub Office.'),
  UPO:L('UPO (Upazila Post Office): উপজেলা ডাকঘর।','UPO: Upazila Post Office.'),
  EDSO:L('EDSO (Extra Departmental Sub Office): অতিরিক্ত বিভাগীয় উপ-ডাকঘর।','EDSO: Extra Departmental Sub Office.'),
  EDBO:L('EDBO (Extra Departmental Branch Office): অতিরিক্ত বিভাগীয় শাখা ডাকঘর।','EDBO: Extra Departmental Branch Office.')};
 if(typeof row.type==='string'&&TYPE_MEANING[row.type])add('ধরনের অর্থ',TYPE_MEANING[row.type]);
 if(table==='airports'&&row.type==='under_construction')add('ধরনের অর্থ',STATUS_MEANING.under_construction);
 // Many-to-many rows: facts list EVERY flowing/located district and
 // upazila, including the one named in the sentence. Excluding the
 // sentence parent made the lists look incomplete and contradict the
 // sentence (Jumman, 2026-12-27).
 const allDistricts=row.district_ids||[];
 if(allDistricts.length){const ds=load('districts');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত জেলা':'অবস্থিত জেলা',allDistricts.map(id=>{const d=ds.find(x=>x.id===id);return d?`<a href="/districts/${id}${langQ()}">${esc(isEn()?(d.name_en||d.name_bn):d.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 const allUpazilas=row.upazila_ids||[];
 if(allUpazilas.length){const us=load('upazilas');addHtml(['rivers','haors','bils'].includes(table)?'প্রবাহিত উপজেলা':'অবস্থিত উপজেলা',allUpazilas.map(id=>{const u=us.find(x=>x.id===id);return u?`<a href="/upazilas/${id}${langQ()}">${esc(isEn()?(u.name_en||u.name_bn):u.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 add('ওয়ার্ড',row.ward);add('ওয়ার্ড কোড',row.ward_code);
 if(table==='city-areas'&&cityThanaId(row))addHtml('থানা',cityThanaCell(row));
 else add('থানা',isEn()?(row.thana_en||row.thana_bn):(row.thana_bn||row.thana_en));add('থানা কোড',row.thana_code);
 add('মৌজা',row.mauza_en||row.mouza);add('মৌজা কোড',row.mauza_code);
 add('গ্রাম কোড',row.village_code);
 add('BBS কোড',row.bbs_code);
 const locDesc=isEn()?(row.location_text_en||row.location_text):(row.location_text||row.location_text_bn);
 if(locDesc&&locDesc!==row.location_text_bn&&locDesc!==row.location_text_en)add('অবস্থান (বিবরণ)',locDesc);
 add('ঠিকানা',row.address_bn);
 add('রেললাইন',isEn()?(row.line_en||row.line_bn):row.line_bn); // array joined by fmtVal
 add('স্টেশন কোড',row.station_code);
 if(row.train_count!=null)add('ট্রেন চলাচল',isEn()?bnNum(row.train_count)+' trains':bnNum(row.train_count)+'টি ট্রেন');
 const stnHtml=v=>{if(!v)return null;const id=typeof v==='object'?v.station_id:null;
   const st=id!=null?byId('railway-stations',id):null;
   const label=st?nm(st):(typeof v==='object'?v.name:v);
   return id!=null&&label?`<a href="/railway-stations/${id}${langQ()}">${esc(label)}</a>`:esc(label||'');};
 addHtml('আগের স্টেশন',stnHtml(row.previous_station));addHtml('পরের স্টেশন',stnHtml(row.next_station));
 if(row.opened_year)add('চালু',isEn()?String(row.opened_year):bnYear(row.opened_year)+' সালে');
 if(row.platforms!=null)add('প্ল্যাটফর্ম',bnNum(row.platforms));
 if(row.parking!=null)add('পার্কিং',row.parking?L('আছে','Yes'):L('নেই','No'));
 if(row.bicycle!=null)add('সাইকেল সুবিধা',row.bicycle?L('আছে','Yes'):L('নেই','No'));
 if(row.disabled_access!=null)add('প্রতিবন্ধী প্রবেশাধিকার',row.disabled_access?L('আছে','Yes'):L('নেই','No'));
 add('IATA কোড',row.iata);add('ICAO কোড',row.icao);
 const OPERATOR_BN={'Civil Aviation Authority of Bangladesh':'বেসামরিক বিমান চলাচল কর্তৃপক্ষ','Civil Aviation Authority, Bangladesh':'বেসামরিক বিমান চলাচল কর্তৃপক্ষ','Bangladesh Air Force':'বাংলাদেশ বিমান বাহিনী'};
 if(row.operator_en)add('পরিচালক',isEn()?(row.operator_en==='Civil Aviation Authority, Bangladesh'?'Civil Aviation Authority of Bangladesh':row.operator_en):(OPERATOR_BN[row.operator_en]||row.operator_en));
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
 if(row.elevation_m!=null)add('উচ্চতা (সমুদ্রপৃষ্ঠ)',bnNum(row.elevation_m)+' '+L('মিটার','m'));
 add('ঘোষণার তারিখ',row.declared_date?(isEn()?row.declared_date:bnYear(row.declared_date)):null);
 const AUTHORITY_BN={'Bangladesh Inland Water Transport Authority (BIWTA)':'বাংলাদেশ অভ্যন্তরীণ নৌপরিবহন কর্তৃপক্ষ (বিআইডব্লিউটিএ)','Bangladesh Land Port Authority (BLPA)':'বাংলাদেশ স্থলবন্দর কর্তৃপক্ষ','Chattogram Port Authority':'চট্টগ্রাম বন্দর কর্তৃপক্ষ','Mongla Port Authority':'মোংলা বন্দর কর্তৃপক্ষ','Payra Port Authority':'পায়রা বন্দর কর্তৃপক্ষ','Chattogram Port Authority / BIWTA (inland container terminal)':'চট্টগ্রাম বন্দর কর্তৃপক্ষ / বাংলাদেশ অভ্যন্তরীণ নৌপরিবহন কর্তৃপক্ষ (অভ্যন্তরীণ কন্টেইনার টার্মিনাল)'};
 if(row.authority)add('কর্তৃপক্ষ',isEn()?row.authority:(AUTHORITY_BN[row.authority]||row.authority));
 if(Array.isArray(row.river_ids)&&row.river_ids.length){const rs=load('rivers');addHtml('নদী',row.river_ids.map(id=>{const x=rs.find(y=>y.id===id);return x?`<a href="/rivers/${id}">${esc(isEn()?(x.name_en||x.name_bn):x.name_bn)}</a>`:''}).filter(Boolean).join(', '));}
 const STATUS_BN_EN={'সক্রিয়':'Active','চালু':'Operational','সচল':'Active','নিস্ক্রিয়':'Inactive','পুনঃনির্মানধীন':'Under reconstruction','পুনঃনির্মাণ':'Under reconstruction','আন্তঃনগর চালু নাই':'No intercity service','কার্যকর':'Operational','চলমান':'Operational','সক্রিয় নয়':'Not active','নির্মাণাধীন':'Under construction','খোলা':'Open','তৃতীয় শ্রেণি':'Third class','সাময়িক বন্ধ':'Temporarily closed','শুরু হতে যাচ্ছে':'About to start','বন্ধ':'Closed','টার্মিনাল':'Terminal','ফ্ল্যাগ স্টেশন':'Flag station'};
 if(row.status_bn)add('অবস্থা',isEn()?(STATUS_BN_EN[row.status_bn]||row.status_bn):row.status_bn);
 add('তারিখ',row.date);
 add('দাগ নম্বর',row.dag_no);add('খতিয়ান নম্বর',row.khatian_no);
 if(extraCounts)for(const [label,count] of extraCounts)if(count!=null)items.push([label,isEn()?bnNum(count):bnNum(count)+'টি']);
 let html='';
 if(items.length)html+='<div class="table-wrap"><table class="data-table facts-table"><tbody>'+items.map(([k,v])=>`<tr><th scope="row">${esc(k)}</th><td>${v}</td></tr>`).join('')+'</tbody></table></div>';
 const desc=isEn()?(row.description_en||row.description||row.description_bn):(row.description_bn||row.description||row.description_en); if(desc)html+=`<h3>${L('বিবরণ','Description')}</h3><p>${esc(desc)}</p>`;
 return html;
}
const EN_LABELS={title:'Bangladesh Geo',eyebrow:'Open Data · উন্মুক্ত তথ্য',
 heroTitle:'Every village of Bangladesh, in one place',
 heroSub:'From division to village — complete administrative information with population, households and location. Plus nature and travel.',
 search:'Search',try:'Try:',browse:'Division',adminGroup:'Administration',natureGroup:'Nature & Water',placesGroup:'Places & Services',analysisTab:'Analysis',specialTab:'Special Unit',city:'City Corporation',
 municipality:'Municipality',massgraves:'Killing Field & Mass Grave',postcodesTab:'Post Office & Postcode',
 thanasTab:'Thana',postOfficesTab:'Post Office',touristTab:'Tourist Place',touristTitle:'Tourist Places',massgravesTitle:'Killing Fields & Mass Graves',
 postcodesTitle:'Postcode',thanasTitle:'Thana (Police Station)',postOfficesTitle:'Post Offices',
 riversTab:'Rivers',haorsTab:'Haors',bilsTab:'Bils',islandsTab:'Islands',charsTab:'Chars',hillsTab:'Hills',waterfallsTab:'Waterfalls',forestsTab:'Forests & National Parks',railwayStationsTab:'Railway Stations',airportsTab:'Airports',portsTab:'River Ports',universitiesTab:'Universities',
 'special-units':'Special Units',loadMore:'Load more',footer:'Sources',
 districts:'District',upazilas:'Upazila',unions:'Union',villages:'Village',
 cityAreas:'City Area',muniAreas:'Municipality Area',
 footMission:'The administrative structure of Bangladesh from division to village, plus rivers, haors, tourist places, post offices, railway stations and universities — relational, every place linked to its parent place. What is listed with us is what is shown; no uncertain information has been filled in by guessing.',
 footQuick:'Quick Links',footHome:'Home',footSitemap:'Sitemap',footLists:'Lists',
 footTrust:'Trust & Legal',footPrivacy:'Privacy Policy',footTerms:'Terms of Service',
 footDisclaimer:'Disclaimer',footEditorial:'Editorial & Fact-Checking Policy',
 footContact:'Contact',footIssues:'Report an error (GitHub Issues)',
 footCopyright:'© 2026 Bangladesh Geo — Sharif Uddin Jumman (Jummania). All rights reserved.',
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
 const langHref=currentPath+(lp.toString()?'?'+lp.toString():'');
 html=html.replace(/<a id="langToggle"[^>]*>[^<]*<\/a>/,
   `<a id="langToggle" class="lang-btn" href="${esc(langHref)}" hreflang="${en?'bn':'en'}">${en?'বাংলা':'EN'}</a>`);
 if(en){
   html=html.replace(/data-i18n="([^"]+)">[^<]*/g,(m,k)=>EN_LABELS[k]?`data-i18n="${k}">${esc(EN_LABELS[k])}`:m);
   html=html.replace(/data-i18n-ph="([^"]+)" placeholder="[^"]*"/g,(m,k)=>EN_PH[k]?`data-i18n-ph="${k}" placeholder="${esc(EN_PH[k])}"`:m);
   html=html.replace(/<p class="hero-note">[\s\S]*?<\/p>/,
     '<p class="hero-note">Listed with us so far: 90,049 villages, 1,415 rivers, 2,340 tourist places, 9,788 post offices and many more lists. API: <a href="/api">/api</a> · <a href="/search?q=Talshahar&amp;lang=en">Search Talshahar</a></p>');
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
   // Footer internal links keep English; /api and /sitemap.xml stay plain.
   html=html.replace(/<footer>[\s\S]*?<\/footer>/,f=>f.replace(/href="\/(?!api"|sitemap\.xml")([^"]*)"/g,
     (m,p)=>'href="/'+p+(p?'?lang=en':'?lang=en')+'"'));
   const statEn=[['8','Division'],['64','District'],['503','Upazila'],['4,582','Union'],['90,049','Village'],['13','City Corporation'],['325','Municipality'],['3,069','Killing Field & Mass Grave'],['1,404','Postcode'],['639','Thana'],['9,788','Post Office'],['2,340','Tourist Place'],['1,415','River'],['313','Haor'],['2,844','Bil'],['108','Island'],['81','Char'],['35','Hill'],['40','Waterfall'],['53','Forest & National Park'],['571','Railway Station'],['15','Airport'],['84','Port'],['181','University']];
   html=html.replace(/<div id="stats"[^>]*>[\s\S]*?<\/div>\s*<p class="hero-note">/,
     '<div id="stats" class="stats" aria-live="polite">'
     +statEn.map(([n,l])=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('')
     +'</div>\n    <p class="hero-note">');
 }
 // JS-off tab selected state follows the route, not always browse.
 const activeTab=meta.tab===undefined?'browse':meta.tab;
 const TAB_GROUP={browse:'admin',districts:'admin',upazilas:'admin',unions:'admin',villages:'admin',city:'admin','city-areas':'admin',municipality:'admin','municipality-areas':'admin',thanas:'admin',special:'admin',
  rivers:'nature',haors:'nature',bils:'nature',islands:'nature',chars:'nature',hills:'nature',waterfalls:'nature',forests:'nature',
  tourist:'places',postcodes:'places',massgraves:'places','railway-stations':'places',airports:'places',ports:'places',universities:'places'};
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
 html=html.replace(/<p class="last-updated"[^>]*>[^<]*<\/p>/,
   `<p class="last-updated" data-i18n="lastUpdated">${esc(lastUpdatedText())}</p>`);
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
 forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',private:'বেসরকারি',cbhe:'সিবিএইচই'};
const TYPE_EN={cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',torture_centre:'Torture centre',genocide_site:'Genocide site'};
const typeLabel=row=>isEn()
 ?((Array.isArray(row.type)?row.type.map(t=>TYPE_EN[t]||String(t).replace(/_/g,' ')).join(', ')
   :(row.type?(TYPE_EN[row.type]||String(row.type).replace(/_/g,' ')):({'মেট্রোপলিটন থানা':'Metropolitan thana','নন-মেট্রোপলিটন থানা':'Non-metropolitan thana'}[row.type_bn]||null)))||null)
 :(row.type_bn||(Array.isArray(row.type)
 ?row.type.map(t=>TYPE_BN[t]||t).join(', '):(TYPE_BN[row.type]||row.type))||null);
const placeCell=(table,id)=>{const r=byId(table,id);
 return r?`<a href="/${table}/${r.id}${langQ()}">${esc(nm(r))}</a>`:null;};
const textCell=v=>v?esc(v):null;
// City areas carry thana as text only (no thana_id in data). Link it
// only on exact evidenced resolution: a unique thana whose Bengali AND
// English names both match the row text exactly, in the district of the
// row's city corporation (2,944/4,517 rows). The rest stay plain text —
// never guessed (Round5 R5-6). Handler enrich exposes the same
// resolution as thana_resolved_id for JS-on parity.
let cityThanaMap=null;
function cityThanaId(r){
 if(!cityThanaMap){cityThanaMap=new Map();
  const ccDist={};for(const c of load('city_corporations'))ccDist[c.id]=c.district_id;
  const counts={};
  for(const t of load('thanas')){const k=t.district_id+'|'+t.name_bn+'|'+t.name_en;
   counts[k]=(counts[k]||0)+1;cityThanaMap.set(k,t.id);}
  for(const k of Object.keys(counts))if(counts[k]>1)cityThanaMap.delete(k);
  cityThanaMap.ccDist=ccDist;}
 const d=cityThanaMap.ccDist[r.city_corporation_id];
 return (d!=null&&r.thana_bn&&r.thana_en)
  ?(cityThanaMap.get(d+'|'+r.thana_bn+'|'+r.thana_en)||null):null;
}
const cityThanaCell=r=>{const id=cityThanaId(r);
 const label=isEn()?(r.thana_en||r.thana_bn):(r.thana_bn||r.thana_en);
 return id?`<a href="/thanas/${id}${langQ()}">${esc(label)}</a>`:textCell(label);};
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
// dash on most rows (tourist এলাকা dash 2,202/2,340 under plain115).
const NO_AREA=new Set(['divisions','districts','upazilas','unions','villages',
 'city-corporations','city-areas','municipalities','municipality-areas',
 'special-units','postcodes','post-offices','rivers',
 'haors','bils','islands','chars','hills','waterfalls','forests']);
const showArea=table=>!NO_AREA.has(table);
function areaCell(table,r){return nearestParentCell(table,r);}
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
const mauzaCol=['মৌজা',r=>textCell(r.mauza_en||r.mouza),'mauza'];
const wardCol=['ওয়ার্ড',r=>textCell(r.ward),'ward'];
const typeCol=['ধরন',r=>textCell(typeLabel(r)),'type'];
const STATUS_BN={proposed:'প্রস্তাবিত',closed:'বন্ধ',suspended:'স্থগিত',vanished:'হারিয়ে গেছে (নিমজ্জিত)',existing:'চালু',declared:'ঘোষিত',operational:'চালু',operational_bot:'চালু (BOT)',declared_not_operational:'ঘোষিত, চালু হয়নি',declared_awaiting_activation:'ঘোষিত, চালুর অপেক্ষায়',declared_reconstruction:'ঘোষিত (পুনর্গঠনাধীন)',declared_closed_awaiting_reopening:'ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়',under_construction:'নির্মাণাধীন'};
const STATUS_EN={operational_bot:'Operational (BOT)',declared_not_operational:'Declared, not operational',declared_awaiting_activation:'Declared, awaiting activation',declared_reconstruction:'Declared (under reconstruction)',declared_closed_awaiting_reopening:'Declared, closed — awaiting reopening',under_construction:'Under construction'};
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
 'special-units':[typeCol,upazilaCol,districtCol],
 'mass-graves':[typeCol,districtCol],
 postcodes:[['পোস্টকোড',r=>textCell(r.postcode),'postcode'],upazilaCol,districtCol],
 thanas:[typeCol,districtCol],
 'post-offices':[['পোস্টকোড',r=>textCell(r.postcode),'postcode'],typeCol,['থানা',r=>placeCell('thanas',r.thana_id),'thana'],upazilaCol,districtCol],
 'tourist-places':[districtCol],
 haors:[junctionUpazilaCol('প্রবাহিত উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 bils:[junctionUpazilaCol('প্রবাহিত উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 islands:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol],
 chars:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 hills:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,['উচ্চতা (মিটার)',r=>textCell(r.height_m!=null?bnNum(r.height_m):'—'),'height_m']],
 waterfalls:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol],
 forests:[junctionUpazilaCol('উপজেলা'),junctionDistrictCol,['আয়তন (হেক্টর)',r=>textCell(r.area_ha!=null?bnNum(r.area_ha):'—'),'area_ha']],
 'railway-stations':[typeCol,['স্টেশন কোড',r=>textCell(r.station_code),'type']],
 airports:[typeCol,['IATA',r=>textCell(r.iata),'type']],
 ports:[typeCol,statusCol],
 universities:[['প্রতিষ্ঠিত',r=>textCell(r.established_year!=null?bnNum(r.established_year):'—'),'established_year']],
 rivers:[['মূল নদী',r=>placeCell('rivers',r.parent_river_id),'parent_river'],
  ['প্রবাহিত উপজেলা',r=>(r.upazila_ids||[]).map(id=>placeCell('upazilas',id)).filter(Boolean).join(', ')||null,'nearest_parent'],
  ['দৈর্ঘ্য (কিমি)',r=>textCell(r.length_km!=null?bnNum(r.length_km):'—'),'length_km'],['উৎস মুখ',r=>textCell(r.source_mouth||'—'),'source_mouth'],['পতিত মুখ',r=>textCell(r.outfall_mouth||'—'),'outfall_mouth']],
};
// Tables with no population/households of their own get no such columns.
const NO_POP=new Set(['mass-graves','postcodes','thanas','post-offices','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities']);
// Table sorting: ?sort=<column>&order=asc|desc, applied server-side before
// pagination so JS on/off show the same order. Header click toggles
// ছোট থেকে বড় (asc) <-> বড় থেকে ছোট (desc); missing values stay last.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','status','location','postcode','length_km','source_mouth','outfall_mouth','area_ha','nearest_parent','parent_river','river','height_m','established_year']);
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
    +(en?`<td><a href="/${table}/${r.id}?lang=en">${esc(r.name_en||r.name_bn||'—')}</a></td>`
        +`<td>${esc(r.name_bn||r.name_en||'—')}</td>`
       :`<td><a href="/${table}/${r.id}">${esc(r.name_bn||r.name_en||'—')}</a></td>`
        +`<td>${esc(r.name_en||r.name_bn||'—')}</td>`)
   +(table==='ports'?`<td>${(r.river_ids||[]).map(id=>placeCell('rivers',id)).filter(Boolean).join(', ')||'—'}</td>`:'')
   +(showArea(table)?`<td>${areaCell(table,r)||'—'}</td>`:'')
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
  +(table==='ports'?th(L('নদী','River'),'river'):'')
  +(showArea(table)?th(nearestParentLabel(table),'nearest_parent'):'')
  +(NO_POP.has(table)?'':th(L('জনসংখ্যা','Population'),'population')+th(L('খানা','Households'),'households'))
  +cols.map(([label,,key])=>th(isEn()?({'গঠিত বছর':'Formed year','উপজেলা':'Upazila','জেলা':'District','বিভাগ':'Division','মৌজা':'Mauza','ওয়ার্ড':'Ward','ধরন':'Type','ইউনিয়ন':'Union','থানা':'Thana','সিটি কর্পোরেশন':'City Corporation','পৌরসভা':'Municipality','অবস্থান':'Location','পোস্টকোড':'Postcode','মূল নদী':'Parent River','প্রবাহিত উপজেলা':'Flowing Upazilas','দৈর্ঘ্য (কিমি)':'Length (km)','উৎস মুখ':'Source mouth','পতিত মুখ':'Outfall mouth','আয়তন (হেক্টর)':'Area (hectares)','উচ্চতা (মিটার)':'Height (m)','স্টেশন কোড':'Station code','অবস্থা':'Status','প্রতিষ্ঠিত':'Established'}[label]||label):label,key)).join('')
  +`</tr></thead>`
  +`<tbody>${body}</tbody></table></div>`
  +pagerHtml(basePath,params||{},pg,pageParam);
}
const linkList=dataTable;
// Table region: the only part re-fetched on SPA sort/pager/filter, so the
// rest of the page (hero, detail facts, embedded map) is never reloaded.
const TR=(name)=>`<!--table-region-start:${name||'main'}--><div class="table-region" data-region="${name||'main'}">`,TRE='</div><!--table-region-end-->';
// One search, own boxed section above the tables (Jumman, 2026-12-26):
// a single ?q= filters EVERY table on the page, not just the first.
// The box sits outside every table region, so a JS-on fragment swap of
// one table never removes or resets it.
function pageSearchHtml(action,hidden,term,placeholder){
 return `<div class="page-search-section"><h3 class="page-search-title">${L('সব টেবিলে খুঁজুন','Search all tables')}</h3>`
  +`<form class="list-filter" method="get" action="${esc(action)}">`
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
function foldBn(s){return String(s||'')
 .replace(/ড়/g,'র').replace(/ঢ়/g,'র').replace(/য়/g,'য')
 .replace(/ঊ/g,'উ').replace(/ূ/g,'ু')
 .replace(/ঈ/g,'ই').replace(/ী/g,'ি')
 .replace(/ণ/g,'ন').replace(/[শষ]/g,'স')
 .replace(/[\u0981\u200c\u200d]/g,'');}
const foldTerm=term=>{const f=foldBn(term);return f.length>=3?f:null;};
const qFilter=(rows,term)=>{
 if(!term)return rows;
 const nt=String(term).normalize('NFC').trim().toLowerCase();
 const ft=foldTerm(nt);
 const fields=['name_bn','name_en','postcode','mauza_en','ward','location_text'];
 const exact=[],folded=[];
 for(const r of rows){
   const e=normEntry(r);
   if(!nt.includes('\n')&&!e.joined.includes(nt)&&!(ft&&e.fjoined.includes(ft)))continue;
   if(fields.some(f=>String(r[f]||'').normalize('NFC').toLowerCase().includes(nt)))exact.push(r);
   else if(ft&&fields.some(f=>foldBn(String(r[f]||'').normalize('NFC').toLowerCase()).includes(ft)))folded.push(r);
 }
 return exact.concat(folded);
};
function itemListLd(table,rows,total,name,pg){
 const slice=pg?rows.slice(pg.offset,pg.offset+pg.perPage):rows.slice(0,60);
 const start=pg?pg.offset:0;
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:slice.map((r,i)=>({'@type':'ListItem',position:start+i+1,
   name:nm(r),url:`${SITE}/${table}/${r.id}`}))};
}

// Sources runbook: per-dataset source, year, method, limits and refresh step,
// so future updates can follow sources one by one without searching again.
const SOURCES_RUNBOOK=[{"bn": {"limit": "নতুন জেলা/উপজেলা গেজেটে ঘোষণা হলে যোগ করতে হয়", "method": "সরকারি পোর্টাল থেকে সংগৃহীত; জনসংখ্যা census Excel-এর যোগফলে যাচাই", "name": "বিভাগ, জেলা, উপজেলা", "src": "সরকারি ওয়েবসাইট (বিভাগ/জেলা/উপজেলা পোর্টাল, gov.bd) + BBS জনশুমারি ২০২২", "taken": "নাম (বাংলা/ইংরেজি), গঠনের বছর, অবস্থান, ওয়েবসাইট", "update": "NICAR/গেজেটে নতুন বিভাগ-জেলা-উপজেলা ঘোষণা দেখা; census এলে জনসংখ্যা নতুন করে যোগ করা", "year": "২০২২"}, "en": {"limit": "New district/upazila must be added on gazette", "method": "Collected from government portals; population verified as census Excel sums", "name": "Divisions, Districts, Upazilas", "src": "Government websites (division/district/upazila portals, gov.bd) + BBS Census 2022", "taken": "Names (BN/EN), formed year, location, website", "update": "Check NICAR/gazette for new units; re-sum population on new census", "year": "2022"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"]], "tables": ["divisions", "districts", "upazilas"]}, {"bn": {"limit": "বাংলা নাম কিছু গ্রামে এখনো নেই; জিওকোড ২০১৭-এর, কিছু কোড বদলেছে", "method": "Excel মূল তালিকা; বাংলা নাম parent মিলিয়ে; অবস্থান GIS centroid", "name": "ইউনিয়ন, গ্রাম", "src": "BBS জনশুমারি ২০২২ Excel (৬৪ জেলা) + BBS জিওকোড PDF ২০১৭ + BBS GIS/ArcGIS", "taken": "ইংরেজি নাম, কোড, খানা, জনসংখ্যা (Excel); বাংলা নাম (জিওকোড PDF); অক্ষাংশ-দ্রাঘিমাংশ (GIS)", "update": "BBS পৃষ্ঠা থেকে নতুন census Excel ও জিওকোড PDF নামানো; তিনটাই একই সরকারি তালিকার রূপ, আলাদা corroboration নয়", "year": "২০২২ / ২০১৭"}, "en": {"limit": "Some villages still lack Bengali name; geocode is 2017, some codes changed", "method": "Excel is base list; Bengali names matched by parent; location from GIS centroid", "name": "Unions, Villages", "src": "BBS Census 2022 Excel (64 districts) + BBS Geocode PDF 2017 + BBS GIS/ArcGIS", "taken": "English name, code, households, population (Excel); Bengali name (geocode PDF); lat/long (GIS)", "update": "Download new census Excel and geocode PDFs from BBS pages; all three are one official list, not independent corroboration", "year": "2022 / 2017"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"], ["BBS Geocode", "https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d"], ["gis.gov.bd", "https://gis.gov.bd/geoportal-map"]], "tables": ["unions", "villages"]}, {"bn": {"limit": "মোকামতলা ও জৈন্তাপুর পৌরসভা (NICAR ২০২৬) এলাকার তথ্য না পাওয়ায় এখনো যোগ হয়নি", "method": "Excel থেকে parent মিলিয়ে; নতুন সিটি কর্পোরেশন গেজেট অনুযায়ী পৌরসভা থেকে সরানো", "name": "সিটি কর্পোরেশন, সিটি এলাকা, পৌরসভা, পৌর এলাকা, বিশেষ ইউনিট", "src": "BBS জনশুমারি ২০২২ Excel + গেজেট (বগুড়া সিটি কর্পোরেশন ২০২৬)", "taken": "নাম, ওয়ার্ড/এলাকা, খানা, জনসংখ্যা, অবস্থান", "update": "NICAR/গেজেটে নতুন সিটি কর্পোরেশন-পৌরসভা দেখা; এলাকা/ওয়ার্ডের তালিকা পেলে যোগ করা", "year": "২০২২ / ২০২৬"}, "en": {"limit": "Mokamtola and Jaintapur municipalities (NICAR 2026) not yet added, ward data missing", "method": "From Excel matched by parent; new city corporation moved from municipality per gazette", "name": "City Corporations, City Areas, Municipalities, Municipality Areas, Special Units", "src": "BBS Census 2022 Excel + gazette (Bogura City Corporation 2026)", "taken": "Name, ward/area, households, population, location", "update": "Check NICAR/gazette for new city corporations/municipalities; add when ward list found", "year": "2022 / 2026"}, "links": [["BBS Census 2022", "https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220"]], "tables": ["city-corporations", "city-areas", "municipalities", "municipality-areas", "special-units"]}, {"bn": {"limit": "মোট সংখ্যা নিয়ে মতভেদ (৬৩৯ বনাম ৬৪০ দাবি) যাচাই হয়নি; মেট্রো থানার ৯৯টির সিটি কর্পোরেশন parent আছে; ১১টি সিটি কর্পোরেশনের বাইরে (উপজেলা parent ৮টি, খুলনার ৩টি অনিশ্চিত)", "method": "তালিকা থেকে parent মিলিয়ে; নতুন থানা সরকারি অনুমোদন যাচাই করে", "name": "থানা", "src": "NICAR অনুমোদন (নতুন থানা, যেমন হালদা) — সরকারি; মূল তালিকা সহায়ক সূত্র বাংলা উইকিপিডিয়া (সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত পাওয়া যায়নি)", "taken": "নাম, জেলা, উপজেলা বা সিটি কর্পোরেশন (সবচেয়ে ছোট parent)", "update": "স্বরাষ্ট্র মন্ত্রণালয়/বাংলাদেশ পুলিশের সরকারি থানা-তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন NICAR অনুমোদন ও উইকিপিডিয়া মিলিয়ে দেখা", "year": "২০২৬"}, "en": {"limit": "Total disputed (639 vs claimed 640), unverified; 99 metro thanas have city corporation parent; 11 are outside a city corporation (8 upazila parent, 3 Khulna unresolved)", "method": "From list matched by parent; new thana verified from official approval", "name": "Thanas", "src": "NICAR approvals for new thanas (e.g. Halda) — government; base list from supporting source Bengali Wikipedia (no published official complete list found)", "taken": "Name, district, upazila or city corporation (smallest parent)", "update": "Adopt an official Ministry of Home Affairs / Bangladesh Police thana list as base when found; until then compare NICAR approvals and Wikipedia", "year": "2026"}, "links": [["বাংলাদেশের থানার তালিকা", "https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE"]], "tables": ["thanas"]}, {"bn": {"limit": "ekdak অনুযায়ী হালনাগাদ ১,৪০৪টি; bdpost-এ থাকা ৫৫০২ কুলাঘাট রাখা; ১৯টি পুরোনো কোড সরকারি পাতায় যাচাই বাকি", "method": "মূল তালিকা parent মিলিয়ে; পরে ekdak পোস্ট অফিস তালিকার সঙ্গে code-by-code যাচাই", "name": "পোস্টকোড", "src": "একডাক (ekdak.com) — ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম (সরকারি; bdpost.gov.bd থেকে link করা) মূল তালিকা; bdpost.gov.bd জেলাওয়ারী পাতা যাচাই; আনুমানিক অবস্থান সহায়ক GeoNames", "taken": "পোস্টকোড, পোস্ট অফিসের নাম, জেলা-উপজেলা, আনুমানিক অক্ষাংশ-দ্রাঘিমাংশ (GeoNames, CC BY 4.0; parent এলাকা দিয়ে যাচাই করা, ভুল point বাদ)", "update": "bdpost.gov.bd-র জেলাওয়ারী পোস্টকোড পাতা ও ekdak তালিকা ধরে diff দেখা; অমিল কোড সরকারি পাতায় যাচাই করে বদলানো/যোগ করা", "year": "—"}, "en": {"limit": "Updated to 1,404 per ekdak; 5502 Kulaghat kept from bdpost; 19 older codes still to verify on official pages", "method": "Base list matched by parent; later code-by-code check against ekdak post office list", "name": "Postcodes", "src": "ekdak.com — digital service platform of Bangladesh Post Office (government; linked from bdpost.gov.bd), base list; bdpost.gov.bd district pages for verification; approximate location from supporting GeoNames", "taken": "Postcode, post office name, district-upazila, approximate latitude-longitude (GeoNames, CC BY 4.0; validated against parent area, wrong points excluded)", "update": "Diff against bdpost.gov.bd district postcode pages and ekdak list; change/add codes only after official-page verification", "year": "—"}, "links": [["bdpost.gov.bd", "https://bdpost.gov.bd/pages/static-pages/6922e109933eb65569e29c2e"], ["ekdak.com", "https://ekdak.com/thikana/postcode/"]], "tables": ["postcodes"]}, {"bn": {"limit": "ekdak-এ বাংলা নাম নেই; সঠিক অবস্থান (অক্ষাংশ-দ্রাঘিমাংশ) বেশিরভাগের নেই", "method": "ekdak API থেকে; বাংলা নাম যাচাই করা সূত্র ও নিজেদের নাম মিলিয়ে, বাকিগুলোর নাম জানা নেই", "name": "পোস্ট অফিস", "src": "একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্মের পোস্ট অফিস তালিকা (৯,৭৮৮টি)", "taken": "ইংরেজি নাম, ধরন (GPO/HO/SO/TSO/UPO/EDSO/EDBO), পোস্টকোড, থানা-জেলা", "update": "ekdak তালিকা আবার নিয়ে সংখ্যা-diff দেখা; বাংলা নামের নতুন যাচাইযোগ্য সূত্র খোঁজা", "year": "২০২৬"}, "en": {"limit": "ekdak has no Bengali names; exact location missing for most", "method": "From ekdak API; Bengali names from verified sources and own names, for the rest name not known", "name": "Post Offices", "src": "ekdak.com — digital service platform of Bangladesh Post Office (Government of Bangladesh), post office list (9,788)", "taken": "English name, type (GPO/HO/SO/TSO/UPO/EDSO/EDBO), postcode, thana-district", "update": "Re-fetch ekdak list and diff counts; look for verifiable Bengali name source", "year": "2026"}, "links": [["ekdak.com", "https://ekdak.com/thikana/postcode/"]], "tables": ["post-offices"]}, {"bn": {"limit": "সঠিক অবস্থান প্রায় কোনোটারই নেই; duplicate প্রার্থী এখনো আছে; ইংরেজি নাম নেই", "method": "দুই তালিকা মিলিয়ে duplicate বাদ; parent যত ছোট পাওয়া যায়", "name": "বধ্যভূমি ও গণকবর", "src": "মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের তালিকা (PDF) — সরকারি; সহায়ক সূত্র সংগ্রামের নোটবুক", "taken": "নাম, ধরন, বিবরণ, অবস্থান", "update": "মন্ত্রণালয়ের নতুন তালিকা আগে দেখা; সংগ্রামের নোটবুকের নতুন post সহায়ক হিসেবে; duplicate জোড়া যাচাই করা", "year": "—"}, "en": {"limit": "Exact location almost none; duplicate candidates remain; no English names", "method": "Two lists merged, duplicates removed; smallest parent available", "name": "Killing Fields & Mass Graves", "src": "Ministry of Liberation War Affairs list (PDF) — government; supporting source Songramer Notebook", "taken": "Name, type, description, location", "update": "Check ministry list first; Songramer Notebook posts as supporting; verify duplicate pairs", "year": "—"}, "links": [["সংগ্রামের নোটবুক", "https://songramernotebook.com/killing-fields"]], "tables": ["mass-graves"]}, {"bn": {"limit": "অনেক জায়গার parent এখনো শুধু জেলা; অবস্থান সবার নেই; duplicate প্রার্থী আছে", "method": "সব তালিকা মিলিয়ে duplicate বাদ; নির্দিষ্ট জায়গা ছাড়া row নয়", "name": "ভ্রমণের জায়গা", "src": "বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — সরকারি; সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24, TravelerBD", "taken": "নাম, বিবরণ (উইকিপিডিয়া অগ্রাধিকার), সবচেয়ে ছোট parent, অবস্থান যেখানে যাচাই হয়েছে", "update": "parjatan.gov.bd ও beautifulbangladesh.gov.bd আগে দেখা; সহায়ক তালিকা পরে; নতুন জায়গা নির্দিষ্ট parent-সহ যাচাই করে যোগ করা", "year": "২০২৬"}, "en": {"limit": "Many parents still district-only; location not for all; duplicate candidates remain", "method": "All lists merged, duplicates removed; no row without a specific place", "name": "Tourist Places", "src": "Bangladesh Parjatan Corporation (parjatan.gov.bd), Department of Archaeology, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — government; supporting VromonGuide, Bengali Wikipedia, Wikivoyage, Unseen Bangladesh, Goofly24, TravelerBD", "taken": "Name, description (Wikipedia preferred), smallest parent, location where verified", "update": "Check parjatan.gov.bd and beautifulbangladesh.gov.bd first, supporting lists after; add new places with specific parent after verification", "year": "2026"}, "links": [["vromonguide.com", "https://vromonguide.com/"], ["parjatan.gov.bd", "https://parjatan.gov.bd/"], ["travelerbd.com", "https://travelerbd.com/places"], ["beautifulbangladesh.gov.bd", "https://beautifulbangladesh.gov.bd/"]], "tables": ["tourist-places"]}, {"bn": {"limit": "তালিকা চূড়ান্ত নয় বলে সরকারি সূত্রেই বলা; ইংরেজি নাম বানানো হয়নি", "method": "সরকারি PDF মূল; উইকিপিডিয়া সহায়ক; অমিল চোখে যাচাই", "name": "নদী", "src": "সরকারি \"বাংলাদেশের নদ-নদীর তালিকা\" ১লা বৈশাখ ১৪৩২ (পানি সম্পদ ও নৌপরিবহন মন্ত্রণালয়, BWDB, জাতীয় নদী রক্ষা কমিশন) + BWDB/CEGIS খসড়া প্রতিবেদন এপ্রিল ২০২৪", "taken": "নাম, দৈর্ঘ্য, উৎস-মোহনা, প্রবাহিত জেলা-উপজেলা, মূল নদী", "update": "মন্ত্রণালয়/BWDB-র নতুন তালিকা প্রকাশ হলে PDF নিয়ে সংখ্যা ও নাম diff করা", "year": "১৪৩২ বঙ্গাব্দ / ২০২৪"}, "en": {"limit": "Official source says list is not final; English names not invented", "method": "Official PDF is base; Wikipedia supporting; mismatches checked visually", "name": "Rivers", "src": "Official List of Rivers of Bangladesh, 1 Boishakh 1432 (Ministries of Water Resources and Shipping, BWDB, National River Conservation Commission) + BWDB/CEGIS draft report April 2024", "taken": "Name, length, source-mouth, flowing districts-upazilas, parent river", "update": "When ministry/BWDB publishes a new list, diff count and names from the PDF", "year": "1432 BS / 2024"}, "links": [], "tables": ["rivers"]}, {"bn": {"limit": "দুই সরকারি সংখ্যায় অমিল (৩১৩ বনাম Master Plan ৩৭৩); বাকিগুলো যাচাইাধীন", "method": "মৎস্য ছকের খণ্ডাংশ মিলিয়ে এক হাওর; Master Plan থেকে যাচাই করা ৫টি যোগ", "name": "হাওর", "src": "মৎস্য অধিদপ্তর \"হাওড় সংক্রান্ত তথ্য\" ছক + DBHWD Master Plan Annexure 2", "taken": "বাংলা নাম, উপজেলা-ইউনিয়ন, আয়তন (হেক্টর)", "update": "fisheries.gov.bd-র ছক আবার দেখা; Master Plan-এর বাকি হাওর অস্তিত্ব যাচাই করে যোগ করা", "year": "২০২৫ (হালনাগাদ ২৩ জুন) / ২০১৬"}, "en": {"limit": "Official counts differ (313 vs Master Plan 373); rest under verification", "method": "Fisheries segments merged into one haor; 5 verified from Master Plan added", "name": "Haors", "src": "Department of Fisheries haor table + DBHWD Master Plan Annexure 2", "taken": "Bengali name, upazila-union, area (hectare)", "update": "Re-check fisheries.gov.bd table; verify existence of remaining Master Plan haors", "year": "2025 (updated 23 June) / 2016"}, "links": [["fisheries.gov.bd", "https://fisheries.gov.bd/pages/static-pages/6922df4a933eb65569e21132"], ["DBHWD Annexure 2 PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/3a6ad7abdeb24865b3abadacd469c854.pdf"]], "tables": ["haors"]}, {"bn": {"limit": "দেশের সব বিল নয় (হাওর অঞ্চলেই প্রায় ৬,৩০০); বেশিরভাগের বাংলা নাম এখনো নেই", "method": "উপজেলা-খণ্ডাংশ মিলিয়ে এক বিল; যাচাই করা ১৯টি যোগ; বাংলা নাম নিজেদের নাম মিলিয়ে", "name": "বিল", "src": "DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD তথ্য) — সরকারি; সহায়ক উইকিপিডিয়া ও আদার ব্যাপারী (যাচাই করা ১৯টি)", "taken": "ইংরেজি নাম, উপজেলা-জেলা, আয়তন (হেক্টর)", "update": "DBHWD/WARPO-র নতুন Annexure এলে PDF diff করা; বাংলা নামের সূত্র খোঁজা", "year": "২০১৬"}, "en": {"limit": "Not all bils of the country (about 6,300 in haor region alone); most lack Bengali name", "method": "Upazila segments merged into one bil; 19 verified added; Bengali names matched from own names", "name": "Bils", "src": "DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD data) — government; supporting Wikipedia and Adar Bepari (19 verified)", "taken": "English name, upazila-district, area (hectare)", "update": "Diff new DBHWD/WARPO annexure PDF when published; look for Bengali name source", "year": "2016"}, "links": [["DBHWD Annexure 4 PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/30232900a2ef493ea90cc5c8aff4fc46.pdf"]], "tables": ["bils"]}, {"bn": {"limit": "পুরোনো তথ্য, উপকূলীয় মাত্র; ভাঙন-পলিতে বদলায়; অভ্যন্তরীণ নদীর চর নেই", "method": "Inventory মূল; উইকিপিডিয়া থেকে যাচাই করা যোগ; বিলীন দ্বীপ চিহ্নিত", "name": "দ্বীপ, চর", "src": "PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars — সরকারি; সহায়ক বাংলা উইকিপিডিয়া (যাচাই করা যোগ)", "taken": "নাম, জেলা, ধরন, আয়তন যেখানে আছে", "update": "WARPO/ICZM-এর নতুন inventory খোঁজা; বিলীন/নতুন চরের খবর যাচাই করে হালনাগাদ", "year": "২০০২"}, "en": {"limit": "Old, coastal only; changes with erosion-accretion; inland river chars absent", "method": "Inventory is base; verified Wikipedia additions; vanished island marked", "name": "Islands, Chars", "src": "PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars — government; supporting Bengali Wikipedia (verified additions)", "taken": "Name, district, type, area where given", "update": "Look for new WARPO/ICZM inventory; update vanished/new chars after verification", "year": "2002"}, "links": [["WARPO Inventory PDF", "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-warpo/2024/12/08bd9cc64dd4460e9b774e21514a1607.PDF"]], "tables": ["islands", "chars"]}, {"bn": {"limit": "সরকারি পূর্ণাঙ্গ তালিকা নেই; সর্বোচ্চ চূড়া নিয়ে সরকারি ও GPS মাপে অমিল", "method": "তালিকা ও বিষয়শ্রেণীর article মিলিয়ে; অবস্থান ছাড়া নাম যোগ হয়নি", "name": "পাহাড়, ঝরনা", "src": "বাংলা উইকিপিডিয়া — পর্বতের তালিকা ও পাহাড়/জলপ্রপাত বিষয়শ্রেণী (সহায়ক; সরকারি পূর্ণাঙ্গ তালিকা পাওয়া যায়নি)", "taken": "নাম, উচ্চতা যেখানে সূত্রে আছে, উপজেলা-জেলা", "update": "জরিপ অধিদপ্তর (Survey of Bangladesh) বা ভূতাত্ত্বিক জরিপ অধিদপ্তরের সরকারি তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন উইকিপিডিয়া বিষয়শ্রেণী", "year": "২০২৬"}, "en": {"limit": "No official complete list; highest peak differs official vs GPS", "method": "List and category articles merged; names without location not added", "name": "Hills, Waterfalls", "src": "Bengali Wikipedia peak list and hill/waterfall categories (supporting; no official complete list found)", "taken": "Name, height where sourced, upazila-district", "update": "Adopt a Survey of Bangladesh / Geological Survey official list as base when found; until then Wikipedia categories", "year": "2026"}, "links": [], "tables": ["hills", "waterfalls"]}, {"bn": {"limit": "সামুদ্রিক সংরক্ষিত এলাকা ও ডলফিন অভয়ারণ্য নেই; সংরক্ষিত বনের পূর্ণ তালিকা পাওয়া যায়নি", "method": "দুই ভাষার তালিকা মিলিয়ে; স্থলভাগের বন মাত্র", "name": "বন ও জাতীয় উদ্যান", "src": "বন অধিদপ্তরের ঘোষণা (সরকারি) অনুযায়ী সংরক্ষিত এলাকার তালিকা; তালিকা সংকলনে সহায়ক উইকিপিডিয়া (বাংলা ও ইংরেজি)", "taken": "নাম, ধরন, আয়তন, ঘোষণার বছর, জেলা-উপজেলা", "update": "বন অধিদপ্তর (bforest.gov.bd) নতুন ঘোষণা ও উইকিপিডিয়া তালিকা diff করা", "year": "২০২৬"}, "en": {"limit": "Marine protected areas and dolphin sanctuaries excluded; no complete reserved forest list found", "method": "Both language lists merged; terrestrial forests only", "name": "Forests & National Parks", "src": "Protected areas per Forest Department declarations (government); list compiled with supporting Wikipedia (BN and EN)", "taken": "Name, type, area, declaration year, district-upazila", "update": "Diff Forest Department (bforest.gov.bd) new declarations and Wikipedia list", "year": "2026"}, "links": [], "tables": ["forests"]}, {"bn": {"limit": "সরকারি পূর্ণাঙ্গ তালিকা প্রকাশিত নেই; কিছু স্টেশনের অবস্থান/কোডে অমিল", "method": "বন্ধ/প্রস্তাবিত বাদ; RailTrack থেকে বাংলাদেশি বাদ-পড়া যোগ, ভারতীয় বাদ", "name": "রেলস্টেশন", "src": "বাংলাদেশ রেলওয়ে app.rail.bd (ট্রেন সংখ্যা) ও railway.gov.bd — সরকারি; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD (সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা প্রকাশিত নেই)", "taken": "নাম, জেলা-উপজেলা, লাইন, পাশের স্টেশন, চালুর বছর, ট্রেন সংখ্যা", "update": "বাংলাদেশ রেলওয়ের সরকারি পূর্ণাঙ্গ স্টেশন-তালিকা পেলে সেটাই মূল সূত্র করা; ততদিন app.rail.bd, উইকিপিডিয়া ও RailTrack diff করা", "year": "২০২৬"}, "en": {"limit": "No official complete list published; some locations/codes conflict", "method": "Closed/proposed excluded; Bangladeshi missing from RailTrack added, Indian excluded", "name": "Railway Stations", "src": "Bangladesh Railway app.rail.bd (train counts) and railway.gov.bd — government; base list from supporting Bengali Wikipedia and RailTrack BD (no official complete station list published)", "taken": "Name, district-upazila, line, adjacent stations, opened year, train count", "update": "Adopt an official Bangladesh Railway complete station list as base when found; until then diff app.rail.bd, Wikipedia and RailTrack", "year": "2026"}, "links": [["RailTrack BD", "https://railtrack.pickedbd.com/stations"], ["app.rail.bd", "https://app.rail.bd/stations"], ["railway.gov.bd", "https://railway.gov.bd/"]], "tables": ["railway-stations"]}, {"bn": {"limit": "কক্সবাজারের আন্তর্জাতিক মর্যাদা বদলেছে, আবার যাচাই দরকার; বন্ধ/সামরিক বিমানঘাঁটি নেই", "method": "CAAB তালিকা মূল; বিস্তারিত উইকিপিডিয়া যাচাই করে", "name": "বিমানবন্দর", "src": "বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) — সরকারি মূল তালিকা; বিস্তারিতে সহায়ক উইকিপিডিয়া", "taken": "নাম, ধরন/অবস্থা, রানওয়ে, পরিচালক, অবস্থান", "update": "CAAB পৃষ্ঠা আবার দেখা; নতুন বিমানবন্দর/মর্যাদা বদলের গেজেট যাচাই করা", "year": "২০২৬"}, "en": {"limit": "Cox's Bazar international status changed, recheck needed; closed/military airfields excluded", "method": "CAAB list is base; details verified from Wikipedia", "name": "Airports", "src": "Civil Aviation Authority of Bangladesh (CAAB) — government base list; supporting Wikipedia for details", "taken": "Name, type/status, runway, operator, location", "update": "Re-check CAAB page; verify new airport/status gazettes", "year": "2026"}, "links": [["CAAB airports", "https://new.caab.gov.bd/airportsf.html"]], "tables": ["airports"]}, {"bn": {"limit": "ঘোষিত বন্দর মানেই চালু নয়; অবস্থা সময়ের সঙ্গে বদলায়; অবস্থান বেশিরভাগের নেই", "method": "কর্তৃপক্ষের তালিকা মিলিয়ে; বন্দর-নদী relation আলাদা junction-এ", "name": "নদী-বন্দর", "src": "সমুদ্রবন্দর কর্তৃপক্ষসমূহ, বাংলাদেশ স্থলবন্দর কর্তৃপক্ষ (BLPA) বাজেট ২০২৫-২৬, BIWTA নদীবন্দর তালিকা", "taken": "নাম, ধরন, অবস্থা, নদী, সবচেয়ে ছোট parent", "update": "BLPA বাজেট ও BIWTA SRO নতুন হলে তালিকা diff করা; অবস্থা (চালু/বন্ধ/BOT) আবার যাচাই করা", "year": "২০২৫-২৬ / ২০২৬"}, "en": {"limit": "Declared does not mean operational; status changes over time; location missing for most", "method": "Authority lists merged; port-river relation in separate junction", "name": "River Ports", "src": "Sea port authorities, Bangladesh Land Port Authority (BLPA) Budget 2025-26, BIWTA river port list", "taken": "Name, type, status, river, smallest parent", "update": "Diff new BLPA budget and BIWTA SRO lists; re-verify status (operational/closed/BOT)", "year": "2025-26 / 2026"}, "links": [], "tables": ["ports"]}, {"bn": {"limit": "কিছু বিশ্ববিদ্যালয়ের স্থায়ী ক্যাম্পাস/ঠিকানা নেই; অবস্থান সবার নেই", "method": "UGC তালিকাই মূল; UGC-তে নেই এমন প্রতিষ্ঠান বাদ", "name": "বিশ্ববিদ্যালয়", "src": "বিশ্ববিদ্যালয় মঞ্জুরি কমিশন (UGC) তালিকা — সরকারি, বেসরকারি, আন্তর্জাতিক, CBHE", "taken": "নাম (বাংলা/ইংরেজি), ধরন, ঠিকানা থেকে সবচেয়ে ছোট parent, অবস্থান", "update": "UGC পৃষ্ঠার চার ধরনের সংখ্যা আবার মিলিয়ে দেখা; নতুন অনুমোদন যোগ করা", "year": "২০২৬"}, "en": {"limit": "Some universities lack permanent campus/address; location not for all", "method": "UGC list is base; institutions not in UGC removed", "name": "Universities", "src": "University Grants Commission (UGC) lists — public, private, international, CBHE", "taken": "Name (BN/EN), type, smallest parent from address, location", "update": "Re-check UGC counts for all four types; add new approvals", "year": "2026"}, "links": [["UGC universities", "https://www.ugc.gov.bd/universities"], ["UGC public universities", "https://www.ugc.gov.bd/universities/public-universities"]], "tables": ["universities"]}, {"bn": {"limit": "মূল তালিকা বদলালে junction আবার তৈরি না করলে পুরোনো থেকে যাবে", "method": "মূল row-র parent তথ্য থেকে program দিয়ে তৈরি; হাতে লেখা নয়", "name": "Relation (junction) তালিকা", "src": "উপরের মূল তালিকা থেকেই তৈরি — আলাদা সূত্র নেই", "taken": "নদী/হাওর/বিল/দ্বীপ/চর/পাহাড়/ঝরনা/বন/বন্দর/বিমানবন্দর/রেলস্টেশন/বিশ্ববিদ্যালয় কোন কোন বিভাগ-জেলা-উপজেলায়, বন্দর কোন নদীতে", "update": "যেকোনো মূল তালিকা হালনাগাদের পর junction rebuild + API/UI/sitemap একই change-এ", "year": "—"}, "en": {"limit": "If a main table changes without junction rebuild, relations go stale", "method": "Generated by program from main row parent data; not hand-written", "name": "Relation (junction) tables", "src": "Derived from the main tables above — no separate source", "taken": "Which divisions-districts-upazilas each river/haor/bil/island/char/hill/waterfall/forest/port/airport/station/university flows through or sits in; which river each port is on", "update": "After any main table update, rebuild junctions + API/UI/sitemap in the same change", "year": "—"}, "junctions": true, "links": []}];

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
<li>সাইটটি Vercel-এ হোস্ট করা। পেজের গতি মাপার জন্য Vercel Speed Insights-এর একটি ছোট script চলে, যা পেজ লোডের কর্মক্ষমতার তথ্য Vercel-কে পাঠায়। হোস্টিংয়ের স্বাভাবিক server log Vercel রাখতে পারে।</li>
<li>ফন্ট Google Fonts থেকে আসে এবং বিস্তারিত পেজে (JavaScript চালু থাকলে) OpenStreetMap-এর মানচিত্র embed হয় — এই সেবাগুলো তাদের নিজস্ব নীতি অনুযায়ী অনুরোধের তথ্য পেতে পারে।</li></ul>
<p>আমরা কোনো ব্যক্তিগত তথ্য বিক্রি বা অন্য কারো সঙ্গে ভাগ করি না, কারণ আমরা তা সংগ্রহই করি না। প্রশ্ন থাকলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানান।</p>`,
  bodyEn:`<p>Bangladesh Geo is an open-data website. There are no accounts, no forms collecting personal data, and no advertising.</p>
<h3>What is stored</h3>
<ul><li>Your language preference (Bengali/English) is kept in your browser's localStorage so the site opens in the same language next time. It is not sent to our server.</li>
<li>The site is hosted on Vercel. A small Vercel Speed Insights script measures page performance and sends performance data to Vercel. Vercel may keep standard hosting server logs.</li>
<li>Fonts come from Google Fonts, and detail pages (with JavaScript on) embed an OpenStreetMap map — those services may receive request data under their own policies.</li></ul>
<p>We do not sell or share personal data, because we do not collect it. Questions: <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>.</p>`},
 terms:{bn:'ব্যবহারের শর্তাবলি',en:'Terms of Service',
  descBn:'Bangladesh Geo ব্যবহারের শর্তাবলি: তথ্য CC BY 4.0, code Apache 2.0।',
  descEn:'Bangladesh Geo terms of service: data CC BY 4.0, code Apache 2.0.',
  bodyBn:`<p>Bangladesh Geo-র তথ্য ও API সবার জন্য উন্মুক্ত। ব্যবহারের শর্ত শুধু licence-এর শর্ত:</p>
<ul><li><strong>তথ্য:</strong> CC BY 4.0 — ব্যবহার, কপি ও বদলানো যাবে, credit দিতে হবে: “Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/”।</li>
<li><strong>Code:</strong> Apache License 2.0 — repository-র LICENSE ফাইল অনুযায়ী।</li>
<li><strong>API:</strong> যুক্তিসংগত হারে ব্যবহার করুন, যাতে সবার জন্য সেবা চালু থাকে। বড় আকারের তথ্যের জন্য <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a> থেকে JSON/CSV নামিয়ে নেওয়াই ভালো।</li>
<li>তথ্যের নির্ভুলতার কোনো গ্যারান্টি দেওয়া হয় না — <a href="/disclaimer">দাবিত্যাগ</a> দেখুন।</li></ul>`,
  bodyEn:`<p>Bangladesh Geo data and API are open to everyone. The only conditions are the licences:</p>
<ul><li><strong>Data:</strong> CC BY 4.0 — use, copy and adapt with credit: “Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/”.</li>
<li><strong>Code:</strong> Apache License 2.0, per the LICENSE file in the repository.</li>
<li><strong>API:</strong> please use it at a reasonable rate so the service stays up for everyone. For bulk data, download the JSON/CSV from the <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a>.</li>
<li>No guarantee of accuracy is given — see the <a href="/disclaimer?lang=en">Disclaimer</a>.</li></ul>`},
 disclaimer:{bn:'দাবিত্যাগ',en:'Disclaimer',
  descBn:'Bangladesh Geo-র দাবিত্যাগ: তথ্যে ফাঁক থাকতে পারে, সরকারি কাজে মূল সূত্রে যাচাই করুন।',
  descEn:'Bangladesh Geo disclaimer: data may have gaps; verify with the original source for official use.',
  bodyBn:`<p>আমরা যাচাই ছাড়া কোনো তথ্য দেখাই না, তবু তথ্যে ফাঁক ও ভুল থাকতে পারে:</p>
<ul><li>তালিকার সংখ্যা মানে “আমাদের কাছে তালিকাভুক্ত” — বাংলাদেশে এর বাইরে আরও থাকতে পারে। কোনো তালিকাই সম্পূর্ণ বলে দাবি করা হয় না, যেখানে সূত্র নিজেই অসম্পূর্ণ সেখানে তা <a href="/sources">তথ্যসূত্র</a> পেজে বলা আছে।</li>
<li>কিছু জায়গার বাংলা নাম, অবস্থান (অক্ষাংশ-দ্রাঘিমাংশ) বা ছোট parent এখনো পাওয়া যায়নি — সেগুলো ফাঁকা রাখা হয়েছে, অনুমান করে বসানো হয়নি। যেখানে অবস্থান আনুমানিক, সেখানে তা চিহ্নিত করা আছে।</li>
<li>বন্দর, বিমানবন্দর ইত্যাদির অবস্থা (চালু/ঘোষিত/নির্মাণাধীন) সময়ের সঙ্গে বদলায়। ফুটারে সর্বশেষ হালনাগাদের তারিখ দেওয়া আছে।</li>
<li>সরকারি, আইনি বা জমি-সংক্রান্ত কাজে এই সাইটের তথ্যের উপর নির্ভর না করে মূল সরকারি সূত্রে যাচাই করুন।</li></ul>
<p>ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>-এ জানান — যাচাই করে ঠিক করা হবে।</p>`,
  bodyEn:`<p>We show no data without verification, yet gaps and errors can remain:</p>
<ul><li>List counts mean “listed with us so far” — more may exist in Bangladesh beyond our list. No list is claimed complete; where a source itself is incomplete, the <a href="/sources?lang=en">Sources</a> page says so.</li>
<li>Some places still lack a Bengali name, coordinates or a smaller parent — those are left blank, never guessed. Where a location is approximate, it is labelled as such.</li>
<li>Status values (operational/declared/under construction) for ports, airports and the like change over time. The footer shows the last-updated date.</li>
<li>For official, legal or land-related use, verify against the original government source instead of relying on this site.</li></ul>
<p>Found an error? Tell us in <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a> — it will be verified and corrected.</p>`},
 'editorial-policy':{bn:'সম্পাদকীয় ও যাচাই নীতি',en:'Editorial & Fact-Checking Policy',
  descBn:'Bangladesh Geo-র সম্পাদকীয় নীতি: সরকারি সূত্র আগে, যাচাই ছাড়া তথ্য নয়।',
  descEn:'Bangladesh Geo editorial policy: government source first, no data without verification.',
  bodyBn:`<p>এটি একটি সংবেদনশীল তথ্যের প্রকল্প। আমাদের নিয়ম:</p>
<ul><li><strong>সরকারি সূত্র আগে:</strong> দেশভিত্তিক তালিকায় সরকারি সূত্রই মূল credit; বেসরকারি সূত্র সহায়ক হিসেবে স্পষ্টভাবে চিহ্নিত। প্রতিটি তালিকার সূত্র, বছর ও সীমা <a href="/sources">তথ্যসূত্র</a> পেজে দেওয়া আছে।</li>
<li><strong>যাচাই ছাড়া তথ্য নয়:</strong> নাম, অবস্থান বা parent অনুমান করে বসানো হয় না। পাওয়া না গেলে ফাঁকা থাকে এবং ফাঁকটা স্বীকার করা হয়। সংখ্যা বাড়াতে গোঁজামিল দেওয়া হয় না।</li>
<li><strong>সবচেয়ে ছোট parent:</strong> প্রতিটি জায়গা তার সবচেয়ে কাছের parent-এর সঙ্গে যুক্ত — গ্রাম/এলাকা থেকে ইউনিয়ন/থানা, উপজেলা, জেলা, বিভাগ পর্যন্ত chain ধরে।</li>
<li><strong>সংশোধন:</strong> ভুলের খবর পেলে সূত্রে যাচাই করে ঠিক করা হয়। জানানোর জায়গা <a href="https://github.com/jummania/Bangladesh-Geo/issues" target="_blank" rel="noopener">GitHub Issues</a>।</li>
<li>সর্বশেষ হালনাগাদের তারিখ প্রতিটি পেজের ফুটারে একবারই দেওয়া থাকে।</li></ul>`,
  bodyEn:`<p>This is a sensitive-data project. Our rules:</p>
<ul><li><strong>Government source first:</strong> for country-wide lists the government source carries the primary credit; non-government sources are honestly labelled supporting. Each list's source, year and limits are on the <a href="/sources?lang=en">Sources</a> page.</li>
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
  const links=(e.links||[]).map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+esc(label)+'</a>').join(' · ');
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
  +'<p>'+(en?'Licence: code Apache 2.0, data CC BY 4.0 with credit to Bangladesh Geo by Sharif Uddin Jumman (Jummania).'
            :'Licence: code Apache 2.0, data CC BY 4.0 — credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania)।')+'</p>'
  +'<p>'+(en?'If you find an error in any data, let us know in the <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a> and it will be verified and corrected.'
            :'কোনো তথ্যে ভুল পেলে <a href="https://github.com/jummania/Bangladesh-Geo" target="_blank" rel="noopener">GitHub repository</a>-তে জানালে যাচাই করে ঠিক করা হবে।')+'</p></section>';
}
const normCache=new WeakMap();
const SEARCH_FIELDS=['name_bn','name_en','thana_bn','thana_en','postcode','mauza_en','ward','location_text'];
function normEntry(row){
 let e=normCache.get(row);
 if(!e){const vals=SEARCH_FIELDS.map(f=>String(row[f]||'').normalize('NFC').trim().toLowerCase());
   const fvals=vals.map(foldBn);
   e={vals,fvals,joined:vals.join('\n'),fjoined:fvals.join('\n')};normCache.set(row,e);}
 return e;
}
module.exports=async(req,res)=>{
 const url=new URL(req.url,'http://x');
 let parts=(url.searchParams.get('path')||url.pathname.replace(/^\//,'')).split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);delete q.path;
 currentLang=q.lang==='en'?'en':'bn';currentPath=url.pathname.startsWith('/api/page')?'/':url.pathname;
 const cq=new URLSearchParams(url.searchParams);cq.delete('path');currentQuery=cq.toString();
 let out;
 try{
  if(parts[0]==='analysis'){
    out=render({title:L('বিশ্লেষণ — Bangladesh Geo','Analysis — Bangladesh Geo'),
      description:L('বাংলাদেশের বিভাগ ও জেলার তুলনামূলক বিশ্লেষণ: জনসংখ্যা, গ্রাম, ইউনিয়ন, নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস ও বিশ্ববিদ্যালয়।',
        'Comparative analysis of the divisions and districts of Bangladesh: population, villages, unions, rivers, haors, tourist places, post offices and universities.'),
      canonical:SITE+'/analysis',tab:'analysis',
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('বিশ্লেষণ','Analysis'),url:SITE+'/analysis',inLanguage:currentLang}},
      analysisHtml(q));
  }else if(TRUST_PAGES[parts[0]]&&parts.length===1){
    const p=TRUST_PAGES[parts[0]];
    out=render({title:L(p.bn+' — Bangladesh Geo',p.en+' — Bangladesh Geo'),
      description:L(p.descBn,p.descEn),
      canonical:SITE+'/'+parts[0],tab:null,
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L(p.bn,p.en),url:SITE+'/'+parts[0],inLanguage:currentLang}},
      trustPageHtml(parts[0]));
  }else if(parts[0]==='sources'){
    out=render({title:L('তথ্যসূত্র — Bangladesh Geo','Sources — Bangladesh Geo'),
      description:L('Bangladesh Geo-র প্রতিটি তালিকার তথ্যসূত্র: গ্রাম, ইউনিয়ন, থানা, নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস, বিশ্ববিদ্যালয় — সরকারি সূত্র আগে, সহায়ক সূত্র আলাদা করে বলা।',
        'Sources for every Bangladesh Geo list: villages, unions, thanas, rivers, haors, tourist places, post offices, universities — government sources first, supporting sources labelled.'),
      canonical:SITE+'/sources',tab:null,
      jsonld:{'@context':'https://schema.org','@type':'WebPage',name:L('তথ্যসূত্র','Sources'),url:SITE+'/sources',inLanguage:currentLang}},
      sourcesPageHtml());
  }else if(parts[0]==='search'){
    const term=(q.q||'').trim();
    let body=`<section class="seo-prerender"><h2>${L('খোঁজা হয়েছে','Searched')}${term?' “'+esc(term)+'”':''}</h2>`
      +pageSearchHtml('/search',{...(isEn()?{lang:'en'}:{})},term,L('সব টেবিলে খুঁজুন…','Search all tables…'));
    if(term){
      const norm=v=>String(v||'').normalize('NFC').trim().toLowerCase();
      const nt=norm(term),ft=foldTerm(nt);const scored=[];
      for(const [table,cfg] of Object.entries(TABLES)){
        for(const row of load(cfg.file)){
          const entry=normEntry(row);
          if(!nt.includes('\n')&&!entry.joined.includes(nt)&&!(ft&&entry.fjoined.includes(ft)))continue;
          let best=null;
          for(let i=0;i<SEARCH_FIELDS.length;i++){
            const f=SEARCH_FIELDS[i],v=entry.vals[i];if(!v)continue;
            const name=(f==='name_bn'||f==='name_en');
            if(v.includes(nt)){
              const sc=v===nt?0:v.startsWith(nt)?(name?1:3):(name?2:4);
              if(best===null||sc<best)best=sc;
            }else if(ft&&entry.fvals[i].includes(ft)){
              const fv=entry.fvals[i];
              const sc=(fv===ft?0:fv.startsWith(ft)?(name?1:3):(name?2:4))+5;
              if(best===null||sc<best)best=sc;
            }
          }
          if(best!==null)scored.push({s:best,table,row,
            len:Math.min(norm(row.name_bn).length||999,norm(row.name_en).length||999)});
        }
      }
      scored.sort((a,b)=>a.s-b.s||a.len-b.len);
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
      description:L(`বাংলাদেশের গ্রাম, নদী, ভ্রমণের জায়গা, পোস্ট অফিস, বিশ্ববিদ্যালয়সহ সব তালিকায় খুঁজুন।`,
        `Search all Bangladesh Geo lists: villages, rivers, tourist places, post offices, universities and more.`),
      canonical:SITE+'/search',noindex:true,tab:null},body);
  }else if(TABLES[parts[0]]&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    let rows=load(cfg.file);
    for(const f of ['division_id','district_id','upazila_id','union_id','thana_id','postcode_id','city_corporation_id','municipality_id','postcode'])
      if(q[f]!==undefined)rows=rows.filter(r=>String(r[f])===String(q[f]));
    rows=qFilter(rows,q.q);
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
    const filterParams={};for(const f of ['division_id','district_id','upazila_id','union_id','thana_id','postcode_id','city_corporation_id','municipality_id','postcode'])if(q[f]!==undefined)filterParams[f]=q[f];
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
    // Combined tab (Jumman, 2026-12-26): পোস্ট অফিস ও পোস্টকোড is ONE tab,
    // so its page shows BOTH lists — post offices first, then postcodes
    // (and the reverse on /postcodes). One search filters both; each list
    // paginates/sorts independently (page_postcodes / sort_postcodes …).
    const combined=table==='post-offices'?'postcodes':table==='postcodes'?'post-offices':null;
    let combinedHtml='',combinedState={};
    if(combined){
      let rows2=load(TABLES[combined].file);
      for(const f of Object.keys(filterParams))
        if(rows2.some(r=>f in r))rows2=rows2.filter(r=>String(r[f])===String(q[f]));
      rows2=qFilter(rows2,q.q);
      const st2=sortState(q,'sort_'+combined,'order_'+combined);
      rows2=sortRows(combined,rows2,{sort:q['sort_'+combined],order:q['order_'+combined]});
      const total2=rows2.length,pg2=pageInfo(q,total2,'page_'+combined);
      if(pg2.page>1)combinedState['page_'+combined]=pg2.page;
      if(st2.sort){combinedState['sort_'+combined]=st2.sort;combinedState['order_'+combined]=st2.order;}
      const params2={...filterParams,...sortParams,...(q.q?{q:q.q}:{}),
        ...(q.perPage?{perPage:q.perPage}:{}),...(pg.page>1?{page:pg.page}:{}),...combinedState};
      combinedHtml=TR('rel-'+combined)
        +`<h3>${esc(isEn()?TABLES[combined].pluralEn:TABLES[combined].pluralBn)}</h3>`
        +`<p>${listSentenceHtml(combined,total2,parentRow,parentTable)}</p>`
        +(isEn()
          ?`<p class="meta">Total <strong>${bnNum(total2)}</strong> · Page ${bnNum(pg2.page)}/${bnNum(pg2.totalPages)} · Showing ${bnNum(total2?pg2.offset+1:0)}–${bnNum(Math.min(pg2.offset+pg2.perPage,total2))}</p>`
          :`<p class="meta">মোট <strong>${bnNum(total2)}টি</strong> · পৃষ্ঠা ${bnNum(pg2.page)}/${bnNum(pg2.totalPages)} · দেখানো হচ্ছে ${bnNum(total2?pg2.offset+1:0)}–${bnNum(Math.min(pg2.offset+pg2.perPage,total2))}</p>`)
        +dataTable(combined,rows2,pg2,'/'+table,params2,
          {pageParam:'page_'+combined,sortParam:'sort_'+combined,orderParam:'order_'+combined})
        +TRE;
    }
    const heading=combined?L('পোস্ট অফিস ও পোস্টকোডসমূহ','Post Offices & Postcodes')
      :(isEn()?cfg.pluralEn:cfg.pluralBn);
    out=render({title:combined?`${heading} — Bangladesh Geo`:title,description:desc,canonical:SITE+'/'+table+(canonQuery?'?'+canonQuery:''),jsonld,tab:TABLE_TAB[table]},
      `<section class="seo-prerender"><h2>${esc(heading)}</h2>`
      +pageSearchHtml('/'+table,{...filterParams,...sortParams,...Object.fromEntries(Object.entries(combinedState).filter(([k])=>!k.startsWith('page_'))),...(isEn()?{lang:'en'}:{})},q.q,
        combined?L('সব টেবিলে খুঁজুন…','Search all tables…'):L('এই তালিকায় খুঁজুন…','Search this list…'))
      +`${TR()}${combined?`<h3>${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</h3>`:''}<p>${listSentenceHtml(table,total,parentRow,parentTable)}</p>`
      +(isEn()
        ?`<p class="meta">Total <strong>${bnNum(total)}</strong> · Page ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · Showing ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`
        :`<p class="meta">মোট <strong>${bnNum(total)}টি</strong> · পৃষ্ঠা ${bnNum(pg.page)}/${bnNum(pg.totalPages)} · দেখানো হচ্ছে ${bnNum(total?pg.offset+1:0)}–${bnNum(Math.min(pg.offset+pg.perPage,total))}</p>`)
      +`${linkList(table,rows,pg,'/'+table,{...filterParams,...sortParams,...combinedState,...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})})}${TRE}`
      +combinedHtml
      +`<p>${esc(sourceLine(table))}</p>`
      +(combined?`<p>${esc(sourceLine(combined))}</p>`:'')
      +`<p><a href="/api/${table}">JSON API</a>${combined?` · <a href="/api/${combined}">JSON API (${esc(isEn()?TABLES[combined].pluralEn:TABLES[combined].pluralBn)})</a>`:''}</p></section>`);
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
      const FK={divisions:'division_id',districts:'district_id',upazilas:'upazila_id',unions:'union_id',villages:'village_id',thanas:'thana_id',postcodes:'postcode_id','city-corporations':'city_corporation_id',municipalities:'municipality_id','special-units':'special_unit_id','city-areas':'city_area_id','municipality-areas':'municipality_area_id'};
      const fk=FK[table];
      const RELATED={
        division_id:['districts','city-corporations','municipalities','thanas','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities'],
        district_id:['upazilas','city-corporations','municipalities','thanas','postcodes','post-offices','mass-graves','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities'],
        upazila_id:['unions','municipalities','thanas','postcodes','post-offices','mass-graves','special-units','tourist-places','rivers','haors','bils','islands','chars','hills','waterfalls','forests','railway-stations','airports','ports','universities'],
        union_id:['villages','mass-graves','tourist-places','universities','railway-stations','airports','ports','post-offices','postcodes'],
        village_id:['mass-graves','tourist-places','universities','railway-stations','post-offices','postcodes'],
        city_area_id:['tourist-places','mass-graves','universities','railway-stations','airports','post-offices','postcodes'],
        thana_id:['tourist-places','post-offices','mass-graves','universities','railway-stations','airports','ports','postcodes'],
        postcode_id:['post-offices'],
        city_corporation_id:['city-areas','thanas','mass-graves'],
        municipality_id:['municipality-areas','mass-graves'],
        municipality_area_id:['mass-graves'],
        special_unit_id:['villages'],
      };
      const ch=CHILDREN[table];
      let relTables=fk?(RELATED[fk]||[]).filter(t=>t!==table):[];
      if(ch)relTables=[ch[0],...relTables.filter(t=>t!==ch[0])];
      const relData=relTables
        .map(t=>[t,load(TABLES[t].file).filter(r=>r[fk]===row.id||(Array.isArray(r[fk+'s'])&&r[fk+'s'].includes(row.id)))])
        .filter(([,rows])=>rows.length);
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
      for(const [t,rows] of relData)
        extraCounts.push([table==='rivers'&&t==='rivers'?L('শাখা নদী','Distributaries')
          :(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn),rows.length]);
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
      for(const [t,rows0] of relData){const [pp,sp,op]=paramNames(t);
        const rows=sortRows(t,qFilter(rows0,q.q),{sort:q[sp],order:q[op]});
        const pg=pageInfo(q,rows.length,pp);
        const region=ch&&t===ch[0]?'child':t==='tourist-places'?'tourist':'rel-'+t;
        const isKids=table==='rivers'&&t==='rivers';
        relatedHtml+=TR(region)
          +`<h3>${esc(isKids?L('শাখা নদীসমূহ','Distributaries'):(isEn()?TABLES[t].pluralEn:TABLES[t].pluralBn))}</h3>`
          +`<p>${isKids?(isEn()
            ?`<strong>${bnNum(rows.length)}</strong> distributaries listed with us so far of <a href="/rivers/${row.id}?lang=en">${esc(nm(row))}</a>:`
            :`<a href="/rivers/${row.id}">${esc(nm(row))}</a>-এর আমাদের কাছে তালিকাভুক্ত <strong>${bnNum(rows.length)}টি</strong> শাখা নদী:`)
            :listSentenceHtml(t,rows.length,row,table)}</p>`
          +dataTable(t,rows,pg,`/${table}/${row.id}`,detailParams,{pageParam:pp,sortParam:sp,orderParam:op})
          +TRE;
        if(ch&&t===ch[0])jsonld['@graph'].push(itemListLd(t,rows,rows.length,listSentence(t,rows.length,row).replace(/:$/,''),pg));
      }
      const prerender=`<section class="seo-prerender"><nav aria-label="breadcrumb">`
        +crumbs.map(c=>`<a href="${c.href}">${esc(c.label)}</a>`).join(' › ')
        +`</nav><h2>${esc(nm(row))}${otherName&&nm(row)!==otherName?' ('+esc(otherName)+')':''}</h2>`
        +describeHtml(table,row,chain)
        +detailFacts(table,row,extraCounts,chain)
        +detailMapPlaceholder(row,chain)
        +(relData.length?pageSearchHtml(`/${table}/${row.id}`,
          {...Object.fromEntries(Object.entries(detailParams).filter(([k])=>k!=='q'&&!k.startsWith('page')&&k!=='touristPage')),
           ...(isEn()?{lang:'en'}:{})},q.q,L('সব টেবিলে খুঁজুন…','Search all tables…')):'')
        +relatedHtml
        // Table-level note (বিশেষ দ্রষ্টব্য / তথ্যসূত্র) belongs under the
        // list only, once at its end — never on a detail page (Jumman,
        // 2026-12-27). Row-specific facts above stay.
        +`<p><a href="/api/${table}/${row.id}">JSON API</a> · <a href="/${table}${langQ()}">${esc(isEn()?cfg.pluralEn:cfg.pluralBn)}</a></p></section>`;
      out=render({title,description:desc,canonical:`${SITE}/${table}/${row.id}`,jsonld,tab:TABLE_TAB[table]},prerender);
    }
  }else{
    out=render({title:L('বাংলাদেশ জিও — Bangladesh Geo | গ্রাম, নদী, ভ্রমণের জায়গাসহ বাংলাদেশের উন্মুক্ত তথ্য',
        'Bangladesh Geo — বাংলাদেশ জিও | Open data on Bangladesh: villages, rivers, tourist places and more'),
      description:L('Bangladesh Geo — বিভাগ থেকে গ্রাম পর্যন্ত বাংলাদেশের প্রশাসনিক কাঠামোর উন্মুক্ত তথ্য: ৯০,০৪৯ গ্রাম, ৪,৫৮২ ইউনিয়ন, ৬৩৯ থানা; সঙ্গে ১,৪১৫ নদী, ৩১৩ হাওর, ২,৩৪০ ভ্রমণের জায়গা, ৯,৭৮৮ পোস্ট অফিস, ৫৭১ রেলস্টেশন ও ১৮১ বিশ্ববিদ্যালয়, প্রতিটি তার parent জায়গার সঙ্গে যুক্ত। Bilingual relational dataset, free API ও UI।',
        'Bangladesh Geo — open data on the administrative structure of Bangladesh from division to village: 90,049 villages, 4,582 unions, 639 thanas; plus 1,415 rivers, 313 haors, 2,340 tourist places, 9,788 post offices, 571 railway stations and 181 universities, each linked to its parent place. Bilingual relational dataset with free API and UI.'),
      canonical:SITE+'/'},
      `<section class="seo-prerender"><h2>${L('বিভাগসমূহ','Divisions')}</h2>`
      +pageSearchHtml('/',{...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(isEn()?{lang:'en'}:{})},q.q,L('এই তালিকায় খুঁজুন…','Search this list…'))
      +`${TR()}<p>${listSentenceHtml('divisions',qFilter(load('divisions'),q.q).length,null,null)}</p>`
      +dataTable('divisions',sortRows('divisions',qFilter(load('divisions'),q.q),q),pageInfo(q,qFilter(load('divisions'),q.q).length),'/',{...(sortState(q).sort?{sort:q.sort,order:sortState(q).order}:{}),...(q.q?{q:q.q}:{}),...(q.perPage?{perPage:q.perPage}:{})})
      +TRE+`<p>${esc(sourceLine('divisions'))}</p><p><a href="/api/divisions">JSON API</a></p></section>`);
  }
 }catch(e){
   // Never break the UI for SEO: fall back to plain shell.
   out={html:getTemplate(),status:200};
 }
 if(q.fragment==='table'){
   const name=(q.region||'').replace(/[^a-z-]/g,'');
   const re=name?new RegExp('<!--table-region-start:'+name+'-->([\\s\\S]*?)<!--table-region-end-->')
                :/<!--table-region-start:[a-z-]+-->([\s\S]*?)<!--table-region-end-->/;
   const m=out.html.match(re);
   out={html:m?m[1]:'',status:m?200:404};
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(out.html);
};
