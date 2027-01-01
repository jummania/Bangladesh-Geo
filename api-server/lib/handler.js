const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const TABLES={
 divisions:{file:'divisions',filters:['formed_year']},
 districts:{file:'districts',filters:['division_id','formed_year']},
 upazilas:{file:'upazilas',filters:['district_id','division_id','formed_year']},
 unions:{file:'unions',filters:['upazila_id','district_id','division_id']},
 villages:{file:'villages',filters:['mouza_id','union_id','special_unit_id','upazila_id','district_id','division_id']},
 'city-corporations':{file:'city_corporations',filters:['district_id','division_id','formed_year']},
 'city-areas':{file:'city_areas',filters:['mouza_id','city_corporation_id','district_id','division_id','ward']},
 municipalities:{file:'municipalities',filters:['upazila_id','district_id','division_id']},
 'municipality-areas':{file:'municipality_areas',filters:['mouza_id','municipality_id','upazila_id','district_id','division_id','ward']},
 'special-units':{file:'special_units',filters:['upazila_id','district_id','division_id','type']},
 'mass-graves':{file:'mass_graves',filters:['village_id','city_area_id','municipality_area_id','mouza_id','mouza_bn','mouza_en','union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','type']},
 postcodes:{file:'postcodes',filters:['upazila_id','district_id','division_id','postcode']},
 thanas:{file:'thanas',filters:['upazila_id','city_corporation_id','district_id','division_id','type_bn']},
 'post-offices':{file:'post_offices',filters:['thana_id','upazila_id','city_corporation_id','district_id','division_id','postcode_id','postcode','type']},
 'tourist-places':{file:'tourist_places',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','branch','type','tag','nature_kind','forest_type','area_ha','height_m','established_year']},
 'tourist-place-divisions':{file:'tourist_place_divisions',filters:['division_id','tourist_place_id']},
 'tourist-place-districts':{file:'tourist_place_districts',filters:['district_id','division_id','tourist_place_id']},
 'tourist-place-upazilas':{file:'tourist_place_upazilas',filters:['upazila_id','district_id','division_id','tourist_place_id']},
 rivers:{file:'rivers',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','parent_river_id','length_km','source_mouth','outfall_mouth']},
 haors:{file:'haors',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha']},
 bils:{file:'bils',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','area_ha']},
 islands:{file:'islands',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','status','area_ha']},
 chars:{file:'chars',filters:['upazila_id','upazila_ids','district_id','district_ids','division_id','division_ids','type','area_ha']},
 'island-divisions':{file:'island_divisions',filters:['division_id','island_id']},
 'island-districts':{file:'island_districts',filters:['district_id','division_id','island_id']},
 'island-upazilas':{file:'island_upazilas',filters:['upazila_id','district_id','division_id','island_id']},
 'char-divisions':{file:'char_divisions',filters:['division_id','char_id']},
 'char-districts':{file:'char_districts',filters:['district_id','division_id','char_id']},
 'char-upazilas':{file:'char_upazilas',filters:['upazila_id','district_id','division_id','char_id']},
 'bil-divisions':{file:'bil_divisions',filters:['division_id','bil_id']},
 'bil-districts':{file:'bil_districts',filters:['district_id','division_id','bil_id']},
 'bil-upazilas':{file:'bil_upazilas',filters:['upazila_id','district_id','division_id','bil_id']},
 'river-divisions':{file:'river_divisions',filters:['division_id','river_id']},
 'river-districts':{file:'river_districts',filters:['district_id','division_id','river_id']},
 'river-upazilas':{file:'river_upazilas',filters:['upazila_id','district_id','division_id','river_id']},
 'haor-divisions':{file:'haor_divisions',filters:['division_id','haor_id']},
 'haor-districts':{file:'haor_districts',filters:['district_id','division_id','haor_id']},
 'haor-upazilas':{file:'haor_upazilas',filters:['upazila_id','district_id','division_id','haor_id']},
 'railway-stations':{file:'railway_stations',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','station_code','type','line_en','line_bn','opened_year','closed_year']},
 'railway-station-divisions':{file:'railway_station_divisions',filters:['division_id','railway_station_id']},
 'railway-station-districts':{file:'railway_station_districts',filters:['district_id','division_id','railway_station_id']},
 'railway-station-upazilas':{file:'railway_station_upazilas',filters:['upazila_id','district_id','division_id','railway_station_id']},
 airports:{file:'airports',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','type','operator_en','elevation_m','authority']},
 'airport-divisions':{file:'airport_divisions',filters:['division_id','airport_id']},
 'airport-districts':{file:'airport_districts',filters:['district_id','division_id','airport_id']},
 'airport-upazilas':{file:'airport_upazilas',filters:['upazila_id','district_id','division_id','airport_id']},
 ports:{file:'ports',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','union_ids','thana_id','thana_ids','municipality_id','municipality_ids','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','river_ids','type','status']},
 'port-rivers':{file:'port_rivers',filters:['river_id','port_id']},
 'port-divisions':{file:'port_divisions',filters:['division_id','port_id']},
 'port-districts':{file:'port_districts',filters:['district_id','division_id','port_id']},
 'port-upazilas':{file:'port_upazilas',filters:['upazila_id','district_id','division_id','port_id']},
 'health-facilities':{file:'health_facilities',filters:['union_id','thana_id','municipality_id','upazila_id','city_corporation_id','district_id','division_id','category','medical_type','code','type','type_bn','agency','is_private']},
 'education-institutions':{file:'education_institutions',filters:['village_id','city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','upazila_ids','city_corporation_id','district_id','district_ids','division_id','division_ids','category','university_type','primary_type','code','eiin','type','level','management','is_mpo','cluster_bn','cluster_en','established_year','post_office_en']},
 'education-institution-divisions':{file:'education_institution_divisions',filters:['division_id','education_institution_id']},
 'education-institution-districts':{file:'education_institution_districts',filters:['district_id','division_id','education_institution_id']},
 'education-institution-upazilas':{file:'education_institution_upazilas',filters:['upazila_id','district_id','division_id','education_institution_id']},
 'power-plants':{file:'power_plants',filters:['union_id','thana_id','municipality_id','upazila_id','district_id','division_id','fuel','owner_en','ownership']},
 cantonments:{file:'cantonments',filters:['union_id','thana_id','upazila_id','district_id','division_id']},
 hatbazars:{file:'hatbazars',filters:['union_id','upazila_id','district_id','division_id']},
 'fire-stations':{file:'fire_stations',filters:['union_id','thana_id','municipality_id','upazila_id','city_area_id','district_id','division_id','type']},
 'bus-terminals':{file:'bus_terminals',filters:['city_area_id','municipality_area_id','mouza_id','union_id','thana_id','municipality_id','upazila_id','district_id','division_id','type']},
 mouzas:{file:'mouzas',filters:['union_id','municipality_id','city_corporation_id','upazila_id','district_id','division_id','code','ward']},
 'bank-branches':{file:'bank_branches',filters:['thana_id','upazila_id','district_id','division_id','bank_en','bank_code','branch_code','is_head_office']},
 'gas-fields':{file:'gas_fields',filters:['union_id','thana_id','upazila_id','district_id','division_id','discovery_year']},
 'gi-products':{file:'gi_products',filters:['union_id','thana_id','upazila_id','district_id','division_id','application_year','certificate_year']},
 'export-processing-zones':{file:'export_processing_zones',filters:['union_id','thana_id','upazila_id','district_id','division_id','type','established_year','area_acres']},
 'weather-stations':{file:'weather_stations',filters:['union_id','thana_id','upazila_id','district_id','division_id','established_year','altitude_m']},
};
const dataStore=require('./data-store');
const touristType=require('./tourist-type');
const mergedRedirects=require('./merged-redirects');
const collator=new Intl.Collator('bn',{numeric:true});
function norm(v){if(v==null||v==='')return '';const s=String(v);return (/^[\x00-\x7F]*$/.test(s)?s:s.normalize('NFC')).trim().toLowerCase();}
// Bengali spelling-variant folding for search (Jumman, 2026-12-27):
// searching পুথাই must find পূথাই. Fold term and haystack alike:
// উ/ূ, ই/ী, ণ/ন, শ/ষ/স, ড়/ঢ়/র, য়/য, chandrabindu optional.
// Exact and folded matches are equal: there is no scoring, order is
// smallest place first (plain262). Folded matching needs a >=3-char term
// so 1-2 letter queries do not flood with variant hits.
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
// and Latin digit queries must give the same set.
const foldTerm=term=>{const f=foldBn(term);return f.length>=3||/^\d+$/.test(f)?f:null;};
// Tourist ধরন filter groups (plain226, mirrors page.js): the UI
// select filters merged groups (?type=zamindar_rajbari, ?type=other,
// ?type=none); API mirrors UI, so a group key or its BN/EN label
// matches every fine type in it. A single fine type still matches
// only itself through the category path.
const touristGroupKey=value=>{
 const term=norm(value),ft=foldTerm(term);
 const g=touristType.GROUPS.find(([key,bn,en])=>[key,key.replace(/_/g,' '),bn,en]
  .some(v=>{const n=norm(v);return n===term||(ft&&foldBn(n)===ft);}));
 return g?g[0]:null;};
// Ward folds to 'ward51': a bare digit term (51/৫১) must match its number
// part, as exact substring does on 'Ward No. 51' (round 59).
const wardFold=(fv,ft)=>fv===ft||(/^\d+$/.test(ft)&&fv.replace(/^ward/,'').includes(ft));
// Search order (Jumman, 2026-12-31; plain262): smallest place
// first — village, city/municipality area, union, thana,
// municipality, city corporation, upazila, district, division —
// then tourist places, natural places, mass graves, hatbazars,
// mouzas, postcodes and transport places last (global search is
// place-only, plain259). No scoring at all: exact/prefix/contains/
// folded matches are equal, a generic table word gets no boost,
// and name length does not matter. Within one table, id order.
const TABLE_RANK={villages:0,'city-areas':1,'municipality-areas':2,unions:3,thanas:4,municipalities:5,'city-corporations':6,upazilas:7,districts:8,divisions:9,'special-units':10,'tourist-places':11,rivers:12,haors:13,bils:14,islands:15,chars:16,'mass-graves':20,hatbazars:21,mouzas:22,postcodes:23,'railway-stations':24,airports:25,ports:26,'bus-terminals':27,'fire-stations':28,'bank-branches':29,'post-offices':30,'health-facilities':31,'education-institutions':34,cantonments:36,'power-plants':37,'gas-fields':38,'weather-stations':39,'export-processing-zones':40,'gi-products':41};
// Global search is place-only (Jumman, 2026-12-31, plain259):
// /search, /api/search and the home search box search places only —
// admin (mouzas included), nature, tourist places, mass graves,
// hatbazars and transport places: 27 tables, 195,662 rows. The
// other 14 lists (school, hospital, bank, post office, fire
// station, university, GI, EPZ, gas, power, cantonment, weather…:
// 164,052 rows) stay in the site/API/tables/details and keep their
// own per-table ?q= search; they are only out of global search, so
// the RAM search index and generic-query floods shrink with them.
const PLACE_TABLES=new Set(['divisions','districts','upazilas','unions','villages','mouzas','city-corporations','city-areas','municipalities','municipality-areas','thanas','special-units','postcodes','rivers','haors','bils','islands','chars','tourist-places','mass-graves','hatbazars','railway-stations','airports','ports','bus-terminals']);
const GENERIC_TABLE={},GENERIC_FILTER={};
for(const [words,table,gField,gValue] of [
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
 [['পাহাড়','পাহাড়সমূহ','hill','hills'],'tourist-places','nature_kind','hill'],
 [['ঝর্ণা','ঝরনা','জলপ্রপাত','ঝর্ণাসমূহ','জলপ্রপাতসমূহ','waterfall','waterfalls'],'tourist-places','nature_kind','waterfall'],
 [['বিশ্ববিদ্যালয়','বিশ্ববিদ্যালয়সমূহ','ইউনিভার্সিটি','ইউনিভার্সিটিসমূহ','university','universities'],'education-institutions','category','university'],
 [['বিমানবন্দর','বিমানবন্দরসমূহ','airport','airports'],'airports'],
 [['বন্দর','নদী-বন্দর','port','ports'],'ports'],
 [['রেলওয়ে স্টেশন','রেলস্টেশন','রেলস্টেশনসমূহ','স্টেশন','railway station','railway stations','rail station','train station','station','stations'],'railway-stations'],
 [['পোস্ট অফিস','পোস্টঅফিস','ডাকঘর','post office','post offices','postoffice'],'post-offices'],
 [['পোস্টকোড','postcode','postcodes'],'postcodes'],
 [['হাসপাতাল','হাসপাতালসমূহ','স্বাস্থ্য প্রতিষ্ঠান','ক্লিনিক','hospital','hospitals','health facility','health facilities','clinic'],'health-facilities'],
 [['প্রাথমিক বিদ্যালয়','প্রাথমিক বিদ্যালয়সমূহ','সরকারি প্রাথমিক বিদ্যালয়','সরকারি প্রাথমিক','প্রাথমিক স্কুল','primary school','primary schools','govt primary school','govt primary schools','govt primary','government primary school','government primary schools'],'education-institutions','category','primary_school'],
 [['শিক্ষা প্রতিষ্ঠান','শিক্ষাপ্রতিষ্ঠান','স্কুল','কলেজ','মাদ্রাসা','কারিগরি প্রতিষ্ঠান','education institution','education institutions','school','schools','college','colleges','madrasa','madrasas'],'education-institutions'],
 [['বিদ্যুৎকেন্দ্র','বিদ্যুৎ কেন্দ্র','power plant','power plants','power station'],'power-plants'],
 [['সেনানিবাস','ক্যান্টনমেন্ট','cantonment','cantonments'],'cantonments'],
 [['হাটবাজার','হাট-বাজার','হাটবাজারসমূহ','hatbazar','hatbazars','hat bazaar','marketplace'],'hatbazars'],
 [['ফায়ার স্টেশন','ফায়ার সার্ভিস','ফায়ার স্টেশন','fire station','fire stations','fire service'],'fire-stations'],
 [['বাস টার্মিনাল','বাস স্ট্যান্ড','bus terminal','bus terminals','bus stand'],'bus-terminals'],
 [['মৌজা','মৌজাসমূহ','mouza','mouzas','mauza'],'mouzas'],
 [['ব্যাংক শাখা','ব্যাংক','bank branch','bank branches','bank'],'bank-branches'],
 [['মেডিকেল কলেজ','মেডিকেল কলেজসমূহ','medical college','medical colleges'],'health-facilities','category','medical_college'],
 [['গ্যাসক্ষেত্র','গ্যাস ক্ষেত্র','gas field','gas fields'],'gas-fields'],
 [['জিআই পণ্য','ভৌগোলিক নির্দেশক পণ্য','gi product','gi products'],'gi-products'],
 [['রপ্তানি প্রক্রিয়াকরণ অঞ্চল','ইপিজেড','epz','export processing zone','export processing zones'],'export-processing-zones'],
 [['আবহাওয়া কেন্দ্র','আবহাওয়া স্টেশন','weather station','weather stations','observatory'],'weather-stations'],
 [['পৌরসভা','পৌরসভাসমূহ','municipality','municipalities'],'municipalities'],
 [['সিটি কর্পোরেশন','city corporation'],'city-corporations'],
 [['গণকবর','বধ্যভূমি','mass grave','mass graves'],'mass-graves'],
 [['ভ্রমণ','পর্যটন','tourist place','tourist places'],'tourist-places'],
])for(const w of words){GENERIC_TABLE[foldBn(w)]=table;
 if(gField)GENERIC_FILTER[foldBn(w)]=[gField,gValue];}
const tableRank=t=>TABLE_RANK[t]??99;
// A generic merged-kind word (পাহাড়, বিশ্ববিদ্যালয়,
// মেডিকেল কলেজ) means only that subset of the merged table.
const genericFilterFor=(table,term)=>GENERIC_TABLE[foldBn(term)]===table
 ?GENERIC_FILTER[foldBn(term)]||null:null;
const genericRowOk=(table,row,term)=>{const gf=genericFilterFor(table,term);
 return !gf||row[gf[0]]===gf[1];};

const SEARCH_FIELDS=['name_bn','name_en','registered_name_bn','registered_name_en','thana_en','thana_bn','upazila_en','postcode','mauza_en','ward','location_text','bbs_code','station_code','code','eiin','branch_code','iata','icao','ward_code','mauza_code','village_code','thana_code','nature_kind','category','university_type','primary_type','medical_type','local_name','cluster_bn','cluster_en','type','type_bn','type_en','tags','tags_bn','tags_en','status'];
// Round 60: type/status are displayed (ধরন/অবস্থা columns + detail) but
// were not search fields at all — universities q=সরকারি/public, thanas
// q=মেট্রোপলিটন থানা, ports q=ঘোষিত/চালু, chars q=বিচ্ছিন্ন চর all
// returned 0. Category values match EXACT label only (BN label, EN
// label, raw enum, short alias): substring would trap — সরকারি is
// inside বেসরকারি, মেট্রোপলিটন inside নন-মেট্রোপলিটন, চালু inside
// চালু হয়নি. Aliases are stored '\n'-joined in the field's val slot.
const CATEGORY_FIELDS=new Set(['type','type_bn','type_en','tags','tags_bn','tags_en','status','nature_kind','category','university_type','primary_type','medical_type','forest_type']);
const TYPE_LABEL_BN={natural_lake:'হ্রদ',dighi:'দীঘি',pond:'পুকুর ও জলাশয়',reservoir:'জলাধার',liberation_war_memorial:'মুক্তিযুদ্ধের স্মৃতিস্তম্ভ',historic_fort:'ঐতিহাসিক দুর্গ',archaeological_museum:'প্রত্নতাত্ত্বিক জাদুঘর',heritage_structure:'ঐতিহ্যবাহী স্থাপনা',pilgrimage_site:'ধর্মীয় তীর্থস্থান',cultural_centre:'সাংস্কৃতিক কেন্দ্র',archaeological_site:'প্রত্নতাত্ত্বিক স্থান',ancient_city:'প্রাচীন নগরী',fort:'দুর্গ ও কেল্লা',museum:'জাদুঘর',zamindar_house:'জমিদারবাড়ি',rajbari:'রাজবাড়ি',memorial:'স্মৃতিসৌধ',sculpture:'ভাস্কর্য',mosque:'মসজিদ',temple:'মন্দির',church:'গির্জা ও প্যাগোডা',shrine:'মাজার ও সমাধি',monastery:'মঠ ও আশ্রম',house:'বাড়ি ও ভবন',education:'শিক্ষাপ্রতিষ্ঠান',beach:'সমুদ্র সৈকত',waterfall:'ঝরনা',hill:'পাহাড় ও ভ্যালি',cave:'গুহা ও সুড়ঙ্গ',forest:'বন ও অভয়ারণ্য',tea_garden:'চা বাগান',park:'পার্ক ও উদ্যান',zoo:'চিড়িয়াখানা',resort:'রিসোর্ট ও হোটেল',lake:'লেক, দীঘি ও পুকুর',haor_bil:'হাওর ও বিল',river:'নদী ও খাল',island:'দ্বীপ ও চর',bridge:'সেতু ও বাঁধ',ghat:'ঘাট',market:'হাটবাজার',village:'গ্রাম ও পল্লী',fair:'মেলা',theatre:'থিয়েটার',stadium:'স্টেডিয়াম ও মাঠ',tree:'গাছ',transport:'বন্দর ও স্টেশন',government:'সরকারি প্রাথমিক বিদ্যালয়',nationalized:'সদ্য জাতীয়করণকৃত বিদ্যালয়',experimental:'পরীক্ষণ বিদ্যালয়',mass_grave:'গণকবর',killing_field:'বধ্যভূমি',boddhobhumi:'বধ্যভূমি',torture_centre:'নির্যাতন কেন্দ্র',genocide_site:'গণহত্যার স্থান',forest_range:'বন রেঞ্জ',cantonment:'সেনানিবাস',forest:'বন',national_park:'জাতীয় উদ্যান',wildlife_sanctuary:'বন্যপ্রাণী অভয়ারণ্য',ecopark:'ইকোপার্ক',safari_park:'সাফারি পার্ক',other:'অন্যান্য',detached_char:'বিচ্ছিন্ন চর',attached_char:'সংলগ্ন চর',sea:'সমুদ্রবন্দর',river:'নদীবন্দর',land:'স্থলবন্দর',international:'আন্তর্জাতিক',domestic:'অভ্যন্তরীণ',domestic_prior_approval:'অভ্যন্তরীণ (পূর্বানুমতি)',domestic_no_service:'অভ্যন্তরীণ (সেবা নেই)',under_construction:'নির্মাণাধীন',railway_station:'রেলস্টেশন',public:'সরকারি',armed_forces:'সশস্ত্র বাহিনী',private:'বেসরকারি',cbhe:'সিবিএইচই',planned:'প্রস্তাবিত',epz:'রপ্তানি প্রক্রিয়াকরণ অঞ্চল',economic_zone:'অর্থনৈতিক অঞ্চল'};
const TYPE_LABEL_EN={natural_lake:'Lake',dighi:'Dighi',pond:'Pond & waterbody',reservoir:'Reservoir',liberation_war_memorial:'Liberation War memorial',historic_fort:'Historic fort',archaeological_museum:'Archaeological museum',heritage_structure:'Heritage structure',pilgrimage_site:'Religious pilgrimage site',cultural_centre:'Cultural centre',archaeological_site:'Archaeological site',ancient_city:'Ancient city',fort:'Fort',museum:'Museum',zamindar_house:'Zamindar house',rajbari:'Rajbari',memorial:'Memorial',sculpture:'Sculpture',mosque:'Mosque',temple:'Temple',church:'Church & pagoda',shrine:'Shrine & tomb',monastery:'Monastery & ashram',house:'House & building',education:'Educational institution',beach:'Sea beach',waterfall:'Waterfall',hill:'Hill & valley',cave:'Cave & tunnel',forest:'Forest & sanctuary',tea_garden:'Tea garden',park:'Park & garden',zoo:'Zoo',resort:'Resort & hotel',lake:'Lake & pond',haor_bil:'Haor & bil',river:'River & canal',island:'Island & char',bridge:'Bridge & dam',ghat:'Ghat',market:'Market',village:'Village',fair:'Fair',theatre:'Theatre',stadium:'Stadium & field',tree:'Tree',transport:'Port & station',government:'Govt. Primary School',nationalized:'Newly Nationalized School',experimental:'Experimental School',international:'International',domestic:'Domestic',public:'Public',armed_forces:'Armed Forces',private:'Private',cantonment:'Cantonment',ecopark:'Ecopark',other:'Other',planned:'Planned',cbhe:'CBHE',domestic_prior_approval:'Domestic (prior approval)',domestic_no_service:'Domestic (no service)',under_construction:'Under construction',sea:'Sea port',river:'River port',land:'Land port',railway_station:'Railway station',national_park:'National park',wildlife_sanctuary:'Wildlife sanctuary',safari_park:'Safari park',forest_range:'Forest range',detached_char:'Detached char',attached_char:'Attached char',mass_grave:'Mass grave',killing_field:'Killing field',boddhobhumi:'Killing field',forest:'Forest',torture_centre:'Torture centre',genocide_site:'Genocide site',epz:'Export processing zone',economic_zone:'Economic zone'};
const STATUS_LABEL_BN={proposed:'প্রস্তাবিত',closed:'বন্ধ',suspended:'স্থগিত',vanished:'হারিয়ে গেছে (নিমজ্জিত)',existing:'বিদ্যমান',declared:'ঘোষিত',operational:'চালু',operational_bot:'চালু (BOT)',declared_not_operational:'ঘোষিত, চালু হয়নি',declared_awaiting_activation:'ঘোষিত, চালুর অপেক্ষায়',declared_reconstruction:'ঘোষিত (পুনর্গঠনাধীন)',declared_closed_awaiting_reopening:'ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়',under_construction:'নির্মাণাধীন',producing:'উৎপাদন চলছে',postponed:'স্থগিত',not_started:'শুরু হয়নি',operating:'চালু',under_development:'উন্নয়নাধীন',planned:'প্রস্তাবিত'};
const STATUS_LABEL_EN={proposed:'Proposed',closed:'Closed',suspended:'Suspended',vanished:'Vanished (submerged)',existing:'Existing',declared:'Declared',operational:'Operational',operational_bot:'Operational (BOT)',declared_not_operational:'Declared, not operational',declared_awaiting_activation:'Declared, awaiting activation',declared_reconstruction:'Declared (under reconstruction)',declared_closed_awaiting_reopening:'Declared, closed — awaiting reopening',under_construction:'Under construction',producing:'Producing',postponed:'Postponed',not_started:'Not started',operating:'Operating',under_development:'Under development',planned:'Planned'};
const CATEGORY_SHORT={university:['বিশ্ববিদ্যালয়','University','Universities'],primary_school:['প্রাথমিক বিদ্যালয়','সরকারি প্রাথমিক বিদ্যালয়','Primary School','Govt. Primary School','Government Primary School'],medical_college:['মেডিকেল কলেজ','Medical College','Medical Colleges'],river:['নদী','River','Rivers'],island:['দ্বীপ','Island','Islands'],hill:['পাহাড়','Hill','Hills'],government:['সরকারি','Government','Govt','Govt. Primary Schools'],nationalized:['জাতীয়করণকৃত','নব্য জাতীয়করণকৃত','Nationalized','Newly Nationalized Schools'],experimental:['পরীক্ষণ','Experimental','Experimental Schools'],domestic_prior_approval:['অভ্যন্তরীণ','Domestic'],domestic_no_service:['অভ্যন্তরীণ','Domestic'],operational_bot:['চালু','Operational'],declared_not_operational:['ঘোষিত','Declared'],declared_awaiting_activation:['ঘোষিত','Declared'],declared_reconstruction:['ঘোষিত','Declared'],declared_closed_awaiting_reopening:['ঘোষিত','Declared','বন্ধ','Closed'],vanished:['হারিয়ে গেছে','নিমজ্জিত','Vanished'],'মেট্রোপলিটন থানা':['মেট্রোপলিটন','Metropolitan thana','Metropolitan'],'নন-মেট্রোপলিটন থানা':['নন-মেট্রোপলিটন','Non-metropolitan thana','Non-metropolitan'],'চালু':['Operational'],'নিস্ক্রিয়':['নিষ্ক্রিয়','Inactive'],'পুনঃনির্মানধীন':['পুনর্নির্মাণাধীন','Under reconstruction'],'পুনঃনির্মাণ':['পুনর্নির্মাণ','Under reconstruction'],'আন্তঃনগর চালু নাই':['আন্তঃনগর চালু নেই','No intercity service'],'বন্ধ':['Closed'],'সক্রিয় নয়':['Not active'],'তৃতীয় শ্রেণি':['Third class'],'সাময়িক বন্ধ':['Temporarily closed'],'শুরু হতে যাচ্ছে':['About to start'],'টার্মিনাল':['Terminal']};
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

// Round 41: code fields match exact only — substring would flood
// (every long bbs_code containing "15"); exact code ranks first (0).
const CODE_FIELDS=new Set(['bbs_code','station_code','code','code','iata','icao','ward_code','mauza_code','village_code','thana_code']);
const normCache=new WeakMap();
let _wt=null,_wv=false;
function searchEntry(row){
 let entry=normCache.get(row);
 if(!entry){
   // Skip null/empty fields: most of the 22 are empty per row, and
   // norm+fold on each was the cold-search timeout (2026-12-28).
   const vals=new Array(SEARCH_FIELDS.length).fill('');
   const fvals=new Array(SEARCH_FIELDS.length).fill('');
   for(let i=0;i<SEARCH_FIELDS.length;i++){
     const f=SEARCH_FIELDS[i],raw=row[f];
     if(raw==null||raw==='')continue;
     vals[i]=CATEGORY_FIELDS.has(f)?categoryVals(row,f):norm(raw);
     if(vals[i])fvals[i]=CATEGORY_FIELDS.has(f)?vals[i].split('\n').map(foldBn).join('\n'):foldBn(vals[i]);
   }
   // Joined haystack (own fields only) for one includes() reject: most
   // rows don't match, so avoid 17 field checks per row. Round 56:
   // parent-name matching removed — API search counted every row under
   // a matching parent (ঢাকা: API 3,759 vs page 140); page semantics
   // (own fields) now govern both, so counts unify.
   entry={vals,fvals,joined:vals.filter(Boolean).join('\n'),fjoined:fvals.filter(Boolean).join('\n')};normCache.set(row,entry);
 }
 return entry;
}
// Lazy field matching (plain262): fields are normalized/folded one
// at a time and the first hit returns, instead of building the
// whole search entry for every candidate row.
function fieldMatches(row,table,term,ft,tokenMode){
 for(const f of SEARCH_FIELDS){
   const raw=row[f];if(raw==null||raw==='')continue;
   const v=CATEGORY_FIELDS.has(f)?categoryVals(row,f):norm(raw);
   if(!v)continue;
   let fv=null;const folded=()=>fv??(fv=CATEGORY_FIELDS.has(f)?v.split('\n').map(foldBn).join('\n'):foldBn(v));
   if(CODE_FIELDS.has(f)){
     if((!tokenMode||term.length>=3)&&(v===term||(ft&&folded()===ft)))return true;
   }else if(CATEGORY_FIELDS.has(f)){
     if(v.split('\n').includes(term)||(ft&&folded().split('\n').includes(ft)))return true;
   }else if(isExactTextField(table,f)){
     // plain153: thana/mauza parent text is exact-only, substring
     // flooded থানা with all 4,517 city areas.
     if(exactTextMatch(v,term)||(ft&&exactTextMatch(folded(),ft,true)))return true;
   }else if(tokenMode&&/^[a-z]{1,2}$/.test(term)){
     // Short Latin tokens: whole-word only (Ward No. 51, not 'no').
     if(v.split(/[^a-z0-9]+/).includes(term))return true;
   }else if(v.includes(term))return true;
   else if(ft&&(f==='ward'?wardFold(folded(),ft):folded().includes(ft)))return true;
 }
 return false;
}
function matches(row,term,ft,table){
 // Symbol-only query (*, () matched mauza "(Part)"/* suffixes: 105k flood.
 if(term!==_wt){_wt=term;_wv=/[\p{L}\p{N}]/u.test(term);}
 return _wv&&fieldMatches(row,table,term,ft,false);
}

// Precomputed search index v2 (lightweight, 2026-12-28): cold search
// used to gunzip+JSON-parse a 90MB index (9.3MB gz) holding BOTH the
// exact and folded haystack of all 287k rows. v2 keeps the same file
// name but a compact binary payload: folded haystack blob only, plus
// an exact-haystack supplement for rows whose fold transforms the
// text (st. -> saint, comilla -> cumilla, ward no. 51 -> ward51,
// ড় -> র ...), where a folded scan alone could miss an exact
// fragment. Candidate rows are then matched exactly as before, so
// the result set is unchanged. A v1 JSON index (preview before the v2 zip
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
 // matching the candidates decides the real matches. Candidate cap
 // (plain250, mirrors page.js): q=a matched 340,205 rows; normal
 // queries are far below the cap (ঢাকা 399, পদ্মা 185, তালশহর 13).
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
let SEARCH_LIGHT_COLS=null;
const searchLightCols=()=>SEARCH_LIGHT_COLS||(SEARCH_LIGHT_COLS=[...new Set(['id',...SEARCH_FIELDS,...Object.keys(SEARCH_PARENT_LINKS),'description'])]);
function searchSingle(term,ft){
 if(!/[\p{L}\p{N}]/u.test(term))return [];
 const cand=term.includes('\n')?null:indexCandidates(term,ft);
 const found=[];
 if(cand===null){ // fallback: original full scan
   for(const [table,cfg] of Object.entries(TABLES)){
     if(!PLACE_TABLES.has(table))continue;
     for(const row of load(cfg.file)){
       if(matches(row,term,ft,table))found.push({table,row});
     }
   }
   return found;
 }
 const idx=_searchIndex,byTable=new Map();
 for(const i of cand){
   const table=idx.tables[idx.tableIdx[i]];
   if(!PLACE_TABLES.has(table))continue;
   if(!byTable.has(table))byTable.set(table,[]);
   byTable.get(table).push(idx.ids[i]);
 }
 const rowByTable=new Map();
 for(const [table,idList] of byTable){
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
   if(!row)continue; // stale index id; regeneration is the fix
   if(matches(row,term,ft,table))found.push({table,row});
 }
 return found;
}
function candidateIdSetCompute(table,term,ft){
 // For single-table ?q= filters: ids that can match, or null = scan all.
 if(term.includes('\n'))return null;
 const cand=indexCandidates(term,ft);if(cand===null)return null;
 const idx=_searchIndex,ti=idx.tables.indexOf(table);
 if(ti===-1){
   // Table outside the global place index (plain259): its own
   // per-table search still works, via a SQLite instr scan over
   // its stored search columns + category-label expansion
   // (সরকারি -> type=government), never a whole-table JS load.
   const file=TABLES[table].file;
   const set=dataStore.searchIds(file,SEARCH_FIELDS,term,ft,v=>foldBn(norm(v)));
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

// ---- plain153 search layer (mirrors lib/page.js; index unchanged) ----
// The precomputed index haystacks are untouched, so no index rebuild
// (and no binary push) is needed: candidates still come from the
// index, and this layer only re-matches / adds rows the index cannot
// express (generic table words, parent names, curated river aliases).
const TABLE_LABEL={divisions:'বিভাগ division',districts:'জেলা district',upazilas:'উপজেলা upazila',unions:'ইউনিয়ন union',villages:'গ্রাম village','city-corporations':'সিটি কর্পোরেশন city corporation','city-areas':'সিটি এলাকা city area',municipalities:'পৌরসভা municipality','municipality-areas':'পৌর এলাকা municipality area','special-units':'বিশেষ ইউনিট special unit','mass-graves':'বধ্যভূমি গণকবর mass grave killing field',postcodes:'পোস্টকোড postcode',thanas:'থানা thana police station','post-offices':'পোস্ট অফিস ডাকঘর post office','tourist-places':'ভ্রমণ পর্যটন বন জাতীয় উদ্যান পাহাড় ঝর্ণা জলপ্রপাত tourist place forest national park hill waterfall',rivers:'নদী river',haors:'হাওর haor',bils:'বিল bil beel',islands:'দ্বীপ island',chars:'চর char','railway-stations':'রেলস্টেশন রেলওয়ে স্টেশন railway station',airports:'বিমানবন্দর airport',ports:'বন্দর নদী-বন্দর port river port','health-facilities':'হাসপাতাল ক্লিনিক স্বাস্থ্য প্রতিষ্ঠান মেডিকেল কলেজ hospital clinic health facility medical college','gas-fields':'গ্যাসক্ষেত্র গ্যাস ক্ষেত্র gas field','gi-products':'জিআই পণ্য ভৌগোলিক নির্দেশক gi product','export-processing-zones':'রপ্তানি প্রক্রিয়াকরণ অঞ্চল ইপিজেড epz export processing zone','weather-stations':'আবহাওয়া কেন্দ্র আবহাওয়া স্টেশন weather station observatory','education-institutions':'শিক্ষা প্রতিষ্ঠান স্কুল কলেজ মাদ্রাসা কারিগরি বিশ্ববিদ্যালয় সরকারি প্রাথমিক বিদ্যালয় প্রাথমিক স্কুল education institution school college madrasa technical university govt primary school','bank-branches':'ব্যাংক শাখা ব্যাংক bank branch bank branches',cantonments:'সেনানিবাস ক্যান্টনমেন্ট cantonment cantonments',hatbazars:'হাটবাজার হাট-বাজার hatbazar marketplace','fire-stations':'ফায়ার স্টেশন ফায়ার সার্ভিস fire station fire service','bus-terminals':'বাস টার্মিনাল বাস স্ট্যান্ড bus terminal bus stand',mouzas:'মৌজা mouza mauza','power-plants':'বিদ্যুৎকেন্দ্র বিদ্যুৎ কেন্দ্র power plant power plants power station'};
const TABLE_LABEL_FOLDED={};for(const [t,v] of Object.entries(TABLE_LABEL))TABLE_LABEL_FOLDED[t]=foldBn(v);
// Rivers carry no name_en in the data (official list is Bengali), so a
// Latin query cannot reach পদ্মা at all. Curated major-river aliases
// only — never a guessed transliteration of all 1,415 names.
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
// Parent-name haystack for multiword place+parent queries only
// (তালশহর ব্রাহ্মণবাড়িয়া). Single-word search never touches parents,
// so ঢাকা cannot explode into every child row (round 56 rule kept).
const SEARCH_PARENT_LINKS={village_id:'villages',city_area_id:'city-areas',municipality_area_id:'municipality-areas',mouza_id:'mouzas',union_id:'unions',special_unit_id:'special-units',thana_id:'thanas',municipality_id:'municipalities',city_corporation_id:'city-corporations',upazila_id:'upazilas',district_id:'districts',division_id:'divisions',parent_river_id:'rivers',postcode_id:'postcodes',union_ids:'unions',thana_ids:'thanas',municipality_ids:'municipalities',upazila_ids:'upazilas',district_ids:'districts',division_ids:'divisions',river_ids:'rivers'};
const parentHayCache=new WeakMap();
const parentHaySigCache=new Map();
function parentHaystack(table,row){
  let hay=parentHayCache.get(row);
  if(hay)return hay;
  // Rows sharing the same parents share the same haystack: cache by
  // parent signature, so matching 39k health rows does not re-walk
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
        const pr=parentRow(pt,id);if(!pr)continue;
        if(pr.name_bn)names.push(norm(pr.name_bn));
        if(pr.name_en)names.push(norm(pr.name_en));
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
// One token against one row: own fields (category/code exact-label
// rules kept), parent name, table label or river alias.
function tokenMatches(table,row,token,ftok){
  if(genericFilterFor(table,token))return genericRowOk(table,row,token);
  if(fieldMatches(row,table,token,ftok,true))return true;
  if(table==='rivers'&&RIVER_ALIAS[token]&&(row.name_bn||'').includes(RIVER_ALIAS[token]))return true;
  if(ftok&&(TABLE_LABEL_FOLDED[table]||'').includes(ftok))return true;
  const hay=parentHaystack(table,row);
  return hay.joined.includes(token)||(ftok&&hay.fjoined.includes(ftok));
}
function matchesMulti(table,row,tokens){
  const consumed=new Set();
  for(let i=0;i+1<tokens.length;i++){
    const phrase=tokens[i]+' '+tokens[i+1];
    if(genericFilterFor(table,phrase)){
      if(!genericRowOk(table,row,phrase))return false;
      consumed.add(i);consumed.add(i+1);
    }
  }
  return tokens.every((token,i)=>consumed.has(i)
    ||tokenMatches(table,row,token,foldTerm(token)));
}
// Candidate ids for a multiword query within one table: union of the
// per-token index candidates (a row matching only via its parent is
// still a candidate through its own-name token), plus every row of a
// generic-label table named by a token/bigram (Sylhet waterfall: the
// waterfall row itself contains neither word), plus alias rivers.
// Huge tables are never injected whole.
const NO_INJECT=new Set(['villages','city-areas','municipality-areas','education-institutions','mouzas']);
function multiCandidateIds(table,tokens){
  const set=new Set();let any=false;
  for(const token of tokens){
    const ids=candidateIdSet(table,token,foldTerm(token));
    if(ids===null)return null;
    any=true;for(const id of ids)set.add(id);
    if(table==='rivers'&&RIVER_ALIAS[token])
      for(const r of load('rivers'))if((r.name_bn||'').includes(RIVER_ALIAS[token]))set.add(r.id);
  }
  const genericTerms=[...tokens];
  for(let i=0;i+1<tokens.length;i++)genericTerms.push(tokens[i]+' '+tokens[i+1]);
  for(const term of genericTerms){
    if(GENERIC_TABLE[foldBn(term)]!==table)continue;
    const gf=GENERIC_FILTER[foldBn(term)];
    if(gf){for(const id of dataStore.idsWhereStored(TABLES[table].file,gf[0],gf[1])||[])set.add(id);}
    else if(!NO_INJECT.has(table))
      for(const id of dataStore.allIds(TABLES[table].file))set.add(id);
  }
  return any?set:null;
}

// Generic-table inject prefilter (plain258): matching every row of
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
       const bn=norm(pr.name_bn),en=norm(pr.name_en);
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
function searchMulti(tokens){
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
    for(const g of genericTables)if(PLACE_TABLES.has(g)&&TABLES[g])injected.add(g);
    const gTerms=[...tokens];
    for(let i=0;i+1<tokens.length;i++)gTerms.push(tokens[i]+' '+tokens[i+1]);
    for(const term of gTerms){
      const g=GENERIC_TABLE[foldBn(term)],gf=GENERIC_FILTER[foldBn(term)];
      if(g&&gf&&PLACE_TABLES.has(g))
        for(const id of dataStore.idsWhereStored(TABLES[g].file,gf[0],gf[1])||[])add(g,id);
    }
  }
  for(const g of injected)if(!byTable.has(g))byTable.set(g,new Set());
  const found=[];
  const consider=(table,row)=>{
    if(matchesMulti(table,row,tokens))found.push({table,row});
  };
  if(!indexOk){ // index missing/corrupt: full scan, same semantics
    for(const [table,cfg] of Object.entries(TABLES)){
      if(!PLACE_TABLES.has(table))continue;
      for(const row of load(cfg.file))consider(table,row);
    }
    return found;
  }
  for(const [table,idSet] of byTable){
    if(!TABLES[table])continue;
    // Candidate rows only (plain254, mirrors page.js): parsing a
    // whole big table for a multiword API search was the same cold
    // killer plain249 fixed for single-word search. Large sets
    // (generic inject) match on light columns (plain258).
    if(injected.has(table)){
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
   return found;
}
function searchAllCompute(term,ft){
  if(!/[\p{L}\p{N}]/u.test(term))return [];
  // Generic table word (নদী/river, রেলস্টেশন, থানা…): the whole own
  // table is included — most river/waterfall names do not contain
  // the generic word, so substring search alone hid them — plus
  // other tables' normal matches. No boost (plain262): final order
  // is smallest place first like every other query.
  const genericWord=GENERIC_TABLE[foldBn(term)];
  const generic=PLACE_TABLES.has(genericWord)?genericWord:null;
  // Short-query guard (plain250, mirrors page.js): 1-2 character
  // non-digit terms match a third of the database; generic table
  // words (চর, বিল) and digit codes still search normally.
  const core=term.replace(/[^\p{L}\p{M}\p{N}]/gu,'');
  if(core.length<3&&!/^\d+$/.test(core)&&!generic)return [];
  if(generic&&generic!=='villages'&&TABLES[generic]){
    const gf=GENERIC_FILTER[foldBn(term)];
    const own=dataStore.lightRows(TABLES[generic].file,
        ['id','name_bn','name_en',...(gf?[gf[0]]:[])])
      .filter(row=>!gf||row[gf[0]]===gf[1])
      .map(row=>({table:generic,row:{...row,_light:true}}));
    const others=searchSingle(term,ft).filter(x=>x.table!==generic);
    return own.concat(others);
  }
  const tokens=queryTokens(term);
  if(tokens.length>=2)return searchMulti(tokens);
  if(tokens.length===1&&tokens[0]!==term){term=tokens[0];ft=foldTerm(term);}
  const found=searchSingle(term,ft);
  const alias=RIVER_ALIAS[term];
  if(alias){
    const seen=new Set(found.map(x=>x.table+':'+x.row.id));
    for(const row of load('rivers')){
      if(!(row.name_bn||'').includes(alias)||seen.has('rivers:'+row.id))continue;
      found.push({table:'rivers',row});
    }
  }
  return found;
}
// Bounded search-result memo (plain254): LiteSpeed caches the exact
// URL for a day, but after a purge/restart or with different
// pagination/sort params the same query re-matched every candidate
// (warm ঢাকা ~140ms, চর ~450ms). Data only changes on deploy
// (new process), so a per-process LRU is exact. Huge generic-table
// results are not pinned; callers sort/mutate, so hand out a copy.
const searchMemo=new Map();let searchMemoRows=0;
function searchAll(term,ft){
 const key=term+'\0'+(ft||'');
 const hit=searchMemo.get(key);
 if(hit){searchMemo.delete(key);searchMemo.set(key,hit);return hit.slice();}
 const found=searchAllCompute(term,ft);
 // Row budget, not entry count: a generic স্কুল result is 36k
 // result objects (~4MB) and was exactly the repeat cost worth
 // caching; 60k rows bounds each memo; page+API share the process.
 searchMemo.set(key,found);searchMemoRows+=found.length;
 while(searchMemo.size>48||searchMemoRows>60000){
   const k=searchMemo.keys().next().value;
   if(k===key)break;
   searchMemoRows-=searchMemo.get(k).length;searchMemo.delete(k);
 }
 return found.slice();
}
// Shared with lib/page.js in one process (shared hosting):
// read-only SQLite via lib/data-store.js (plain256).
function load(name){return dataStore.load(name,hydrate);}
function loadRows(name,ids){return dataStore.loadRows(name,ids,hydrate);}
// Field order (Jumman, 2026-12-27): id first, then parent ids
// smallest-to-largest (village/city-area/municipality-area -> union/
// thana/municipality -> upazila -> city corporation -> district ->
// division), then name_bn/name_en and the rest. Stored JSON/CSV/SQL
// already follow it; derived/enriched fields are placed by this too.
const FIELD_ORDER=['id','village_id','city_area_id','municipality_area_id','mouza_id','union_id','union_bn','union_en','union_ids','thana_id','thana_bn','thana_en','thana_ids','thana_resolved_id','municipality_id','municipality_bn','municipality_en','municipality_ids','special_unit_id','upazila_id','upazila_bn','upazila_en','upazila_ids','city_corporation_id','city_corporation_bn','city_corporation_en','district_id','district_bn','district_en','district_ids','division_id','division_bn','division_en','division_ids','parent_river_id','parent_river_bn','parent_river_en','river_id','river_ids','rivers','postcode_id','postcode','name_bn','name_en','registered_name_bn','registered_name_en','nature_kind','category','type','type_bn','type_en','university_type','primary_type','medical_type','tags','tags_bn','tags_en'];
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
const JUNCTION_ENTITY={airports:'airport',bils:'bil',chars:'char',education_institutions:'education_institution',haors:'haor',islands:'island',ports:'port',railway_stations:'railway_station',rivers:'river',tourist_places:'tourist_place'};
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

// Totals/aggregates are normalized SQLite lookups (data-store).
// Bounded LRU (plain250): parentCache pinned a whole id->row map
// per table forever, outside the data-store cache/stats. Big-table
// parents (mouza/village/area names for one detail row) go through
// parentRow: extracting one row must not parse 63k mouzas / 90k
// villages (that was /api/villages/8191 at 62.5MB cache for 1KB).
const parentCache=new Map(),parentSingleCache=new Map(),parentSingleMisses=new Map();
const lruSet=(map,key,value,cap)=>{if(map.has(key))map.delete(key);
 map.set(key,value);while(map.size>cap)map.delete(map.keys().next().value);return value;};
const BIG_PARENT_TABLES=new Set(['villages','mouzas','city-areas','municipality-areas','health-facilities','education-institutions']);
function parents(table){
 if(table){
   const hit=parentCache.get(table);
   if(hit){parentCache.delete(table);parentCache.set(table,hit);return hit;}
   const map={};for(const r of load(TABLES[table].file))map[r.id]=r;
   return lruSet(parentCache,table,map,48);
 }
 const byId={};for(const t of Object.keys(TABLES))byId[t]=parents(t);return byId;
}
function parentRow(table,id){
 if(id==null||!TABLES[table])return null;
 const key=table+':'+id;
 if(parentSingleCache.has(key)){const v=parentSingleCache.get(key);
   parentSingleCache.delete(key);parentSingleCache.set(key,v);return v;}
 const row=dataStore.rowById(TABLES[table].file,Number(id),hydrate);
 return lruSet(parentSingleCache,key,row,512);
}
// Add resolved ancestor ids/names so list tables can show dynamic columns
// (ইউনিয়ন/উপজেলা/জেলা/বিভাগ/সিটি কর্পোরেশন/পৌরসভা) without extra requests.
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
   const missing=[...ids].filter(id=>!parentSingleCache.has(t+':'+id));
   if(missing.length<2)continue;
   const map=loadRows(TABLES[t].file,missing);
   if(map)for(const id of missing)
     lruSet(parentSingleCache,t+':'+id,map.get(id)||null,512);
 }
}
function enrich(table,row,full){
 if(!row)return row;
 const P={unions:row.union_id?parents('unions'):{},municipalities:row.municipality_id?parents('municipalities'):{},'city-corporations':row.city_corporation_id?parents('city-corporations'):{},upazilas:{},districts:{},divisions:{}};const out={...row};
 const mouza=row.mouza_id?parentRow('mouzas',row.mouza_id):null;
 if(mouza){out.mouza_bn=mouza.name_bn;out.mouza_en=mouza.name_en;}
 const union=row.union_id?P.unions[row.union_id]:null;
 if(union){out.union_bn=union.name_bn;out.union_en=union.name_en;
   if(out.upazila_id==null)out.upazila_id=union.upazila_id;}
 // Smallest-parent derivation parity with page.js (clickable audit
 // 2026-12-28): special-unit villages and village/city-area/
 // municipality-area parents derive upazila/district/division upward.
 if(row.special_unit_id&&out.upazila_id==null){const u=parents('special-units')[row.special_unit_id];
   if(u)out.upazila_id=u.upazila_id;}
 if(row.village_id){const v=parentRow('villages',row.village_id);
   if(v){if(out.union_id==null&&v.union_id){out.union_id=v.union_id;
       const u=parents('unions')[v.union_id];
       if(u){out.union_bn=u.name_bn;out.union_en=u.name_en;
         if(out.upazila_id==null)out.upazila_id=u.upazila_id;}}
     if(out.upazila_id==null&&v.special_unit_id){const u=parents('special-units')[v.special_unit_id];
       if(u)out.upazila_id=u.upazila_id;}}}
 if(row.city_area_id&&out.city_corporation_id==null){const a=parentRow('city-areas',row.city_area_id);
   if(a&&a.city_corporation_id)out.city_corporation_id=a.city_corporation_id;}
 if(row.municipality_area_id&&out.municipality_id==null){const a=parentRow('municipality-areas',row.municipality_area_id);
   if(a&&a.municipality_id)out.municipality_id=a.municipality_id;}
 const muni=out.municipality_id?parents('municipalities')[out.municipality_id]:null;
 if(muni){out.municipality_bn=muni.name_bn;out.municipality_en=muni.name_en;
   if(out.upazila_id==null)out.upazila_id=muni.upazila_id;
   if(out.district_id==null)out.district_id=muni.district_id;}
 const cc=out.city_corporation_id?parents('city-corporations')[out.city_corporation_id]:null;
 if(cc){out.city_corporation_bn=cc.name_bn;out.city_corporation_en=cc.name_en;
   if(out.district_id==null)out.district_id=cc.district_id;
   if(out.division_id==null)out.division_id=cc.division_id;}
 const pr=row.parent_river_id?parentRow('rivers',row.parent_river_id):null;
 if(pr){out.parent_river_bn=pr.name_bn;out.parent_river_en=pr.name_en;}
 // Port rivers (port_rivers junction): resolved names for the list নদী column.
 if(Array.isArray(row.river_ids)&&row.river_ids.length)out.rivers=row.river_ids.map(id=>{const x=parentRow('rivers',id);return x?{id:x.id,name_bn:x.name_bn||null,name_en:x.name_en||null}:null;}).filter(Boolean);
 const th=row.thana_id?parents('thanas')[row.thana_id]:null;
 if(th){out.thana_bn=th.name_bn;out.thana_en=th.name_en;if(out.upazila_id==null&&th.upazila_id)out.upazila_id=th.upazila_id;if(out.city_corporation_id==null&&th.city_corporation_id)out.city_corporation_id=th.city_corporation_id;if(out.district_id==null&&th.district_id)out.district_id=th.district_id;}
 // City areas: thana is text-only in data; expose evidenced resolution
 // in the city corporation's district — exact Bengali name unique in
 // that district, or bn+en equal after dropping মডেল/Model (clickable
 // audit 2026-12-28, all 4,517 resolve; mirrors page.js). Ambiguous
 // would stay absent — never guessed.
 if(table==='city-areas'&&row.thana_bn){
   const ccRow=row.city_corporation_id?parents('city-corporations')[row.city_corporation_id]:null;
   if(ccRow){const inDist=load('thanas').filter(t=>t.district_id===ccRow.district_id);
     let cands=inDist.filter(t=>t.name_bn===row.thana_bn);
     if(cands.length!==1){const kb=s=>String(s||'').replace(/\s*মডেল(?=\s*থানা$)/,'').trim();
       const ke=s=>String(s||'').toLowerCase().replace(/\s*model(?=\s*thana$)/,'').trim();
       cands=inDist.filter(t=>kb(t.name_bn)===kb(row.thana_bn)&&ke(t.name_en)===ke(row.thana_en));}
     if(cands.length===1)out.thana_resolved_id=cands[0].id;}}
 if(out.district_id==null&&(row.district_ids||[]).length)out.district_id=row.district_ids[0];
 if(out.division_id==null&&(row.division_ids||[]).length)out.division_id=row.division_ids[0];
 if(out.upazila_id==null&&(row.upazila_ids||[]).length)out.upazila_id=row.upazila_ids[0];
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
 if(row.population==null){const v=dataStore.totalsFor(table,row.id);
   if(v)Object.assign(out,{population_total:v[0],households_total:v[1],population_male_total:v[2],population_female_total:v[3],population_hijra_total:v[4]});}
 // Child aggregates (all parents, 2026-12-28): mouza census totals
 // from its villages/city/municipality areas, plus numeric sums of
 // listed children (area).
 {if(table==='mouzas'){const v=dataStore.aggregatePop(row.id);
    if(v){out.population_total=v[0];out.households_total=v[1];
     out.population_male_total=v[2];out.population_female_total=v[3];
     out.population_hijra_total=v[4];}}
   const sums=dataStore.aggregateSums(table,row.id);
   if(sums)out.aggregates=sums;}
 return reorderRow(out);
}
function nearestParent(table,row){
 const one=(t,id)=>{const r=id!=null&&TABLES[t]?parentRow(t,id):null;
   return r?{table:t,id:r.id,name_bn:r.name_bn||null,name_en:r.name_en||null}:null;};
 const many=(t,ids)=>{const list=(ids||[]).map(id=>one(t,id)).filter(Boolean);
   return list.length?{table:t,ids:list.map(x=>x.id),
     name_bn:list.map(x=>x.name_bn||x.name_en).join(', '),
     name_en:list.map(x=>x.name_en||x.name_bn).join(', ')}:null;};
 if(table==='divisions')return null;
 return one('villages',row.village_id)||one('municipality-areas',row.municipality_area_id)||one('city-areas',row.city_area_id)||one('mouzas',row.mouza_id)||one('unions',row.union_id)
  ||one('thanas',row.thana_id)||one('municipalities',row.municipality_id)
  ||one('city-corporations',row.city_corporation_id)
  ||one('rivers',row.parent_river_id)
  ||many('upazilas',row.upazila_ids)||one('upazilas',row.upazila_id)
  ||many('districts',row.district_ids)||one('districts',row.district_id)
  ||many('divisions',row.division_ids)||one('divisions',row.division_id);
}
let currentReq=null;
let _analysisPayload=null;
// Precomputed /api/analysis payload (plain254): computing it cold
// parsed villages/mouzas/primary/health/... (~340k rows, ~1.3-2.3s
// and hundreds of MB RSS) for a result that only changes when the
// data does. the payload is embedded in geo.sqlite at build time
// (scripts/build-analysis-payload.js + build-sqlite.js; regenerate
// after any data change). GEO_NO_ANALYSIS_PAYLOAD=1 falls back to the
// exact computation below.
function analysisPayload(){
 if(_analysisPayload)return _analysisPayload;
 if(process.env.GEO_NO_ANALYSIS_PAYLOAD!=='1'){
   const parsed=dataStore.analysisPayload();
   if(parsed&&parsed.data&&Array.isArray(parsed.data.divisions)
      &&Array.isArray(parsed.data.districts))_analysisPayload=parsed;
 }
 return _analysisPayload;
}
const etagCache=new Map(); // url -> {etag,length,cacheControl}, LRU 512 (plain250)
// Vercel CPU (2026-12-28): data only changes on redeploy and a new
// deployment purges the CDN cache, so CDN TTL can be long — every
// revalidation is a function invocation billed as Active CPU (Hobby
// 4h/month, 75% used). Browser max-age stays short (300s) so a fresh
// deploy is seen within minutes; revalidation then hits the CDN.
const CACHE_OK='public, max-age=300, s-maxage=2592000, stale-while-revalidate=604800';
// Deterministic per deployment (404/400/redirect): CDN-cache long,
// browser max-age=0 so no redirect/404 can stick in a browser.
const CACHE_CDN='public, max-age=0, s-maxage=2592000, stale-while-revalidate=604800';
function send(res,code,obj,cacheControl){
 const body=code===204?'':JSON.stringify(obj);
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
 res.setHeader('Access-Control-Allow-Headers','*');
 res.setHeader('Access-Control-Max-Age','86400');
 // 4xx are deterministic within a deployment (a data fix is a new
 // deployment, which purges the CDN), so CDN-cache them; browser
 // max-age=0 keeps them from sticking client-side.
 res.setHeader('Cache-Control',cacheControl||(code===200?CACHE_OK
   :(code>=400&&code<500)?CACHE_CDN:'no-store'));
 if(code===200&&body){
   const etag='"'+crypto.createHash('sha1').update(body).digest('base64url')+'"';
   res.setHeader('ETag',etag);
   res.setHeader('Content-Length',Buffer.byteLength(body));
   if(currentReq&&(currentReq.method==='GET'||currentReq.method==='HEAD'))
     lruSet(etagCache,currentReq.url,
       {etag,length:Buffer.byteLength(body),cacheControl:res.getHeader('Cache-Control')},512);
   if(currentReq&&currentReq.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 }
 res.statusCode=code;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.end(currentReq&&currentReq.method==='HEAD'?'':body);
}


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
 islands:['area_ha'],chars:['area_ha'],
 'tourist-places':['area_ha','established_year','height_m'],
 'education-institutions':['established_year'],
 'railway-stations':['opened_year','closed_year'],
 airports:['opened_year','elevation_m'],ports:['opened_year'],'gas-fields':['discovery_year'],'gi-products':['registration_no','application_year','certificate_year'],'export-processing-zones':['established_year','area_acres'],'weather-stations':['established_year','altitude_m']};
const rangeParams=table=>(RANGE_FIELDS[table]||[]).flatMap(f=>['min_'+f,'max_'+f]);
const parseRangeValue=raw=>{
 const s=String(raw).replace(/[০-৯]/g,d=>'0123456789'['০১২৩৪৫৬৭৮৯'.indexOf(d)]).replace(/[,\s]/g,'');
 return /^-?\d+(\.\d+)?$/.test(s)?Number(s):null;};
function rangeValue(table,row,f){
 if(f==='population'||f==='households'){
   if(row[f]!=null)return Number(row[f]);
   const v=table==='mouzas'?dataStore.aggregatePop(row.id):dataStore.totalsFor(table,row.id);
   return v?v[f==='population'?0:1]:null;}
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

// ?sort=<column>&order=asc|desc — same keys as the UI table headers.
const SORT_KEYS=new Set(['name_bn','name_en','population','households','formed_year',
 'division','district','upazila','union','mauza','ward','thana','city_corporation',
 'municipality','type','status','location','postcode','length_km','source_mouth','outfall_mouth','area_ha','nearest_parent','parent_river','river','height_m','established_year','station_code','code','iata','discovery_year','registration_no','application_year','area_acres','fuel','owner_en','ownership','category','forest_type','nature_kind','cluster','line','ward_code','eiin','bank_en']);
function sortValue(table,row,key){
 const place=(t,id)=>{const r=id!=null?parents(t)[id]:null;return r?(r.name_bn||r.name_en):null;};
 const union=row.union_id?parents('unions')[row.union_id]:null;
 const muni=row.municipality_id?parents('municipalities')[row.municipality_id]:null;
 const cc=row.city_corporation_id?parents('city-corporations')[row.city_corporation_id]:null;
 // Thana parent (health facilities): district/division derive through
 // the thana, same as enrich() — sort must not treat them as missing.
 const th=row.thana_id?parents('thanas')[row.thana_id]:null;
 const upazila_id=row.upazila_id||(union&&union.upazila_id)||(muni&&muni.upazila_id)||(th&&th.upazila_id)||null;
 const up=upazila_id?parents('upazilas')[upazila_id]:null;
 const district_id=row.district_id||(muni&&muni.district_id)||(cc&&cc.district_id)||(th&&th.district_id)||(up&&up.district_id)||null;
 const dist=district_id?parents('districts')[district_id]:null;
 const division_id=row.division_id||(cc&&cc.division_id)||(th&&th.division_id)||(dist&&dist.division_id)||null;
 const total=f=>{if(row[f]!=null)return row[f];
   const v=table==='mouzas'?dataStore.aggregatePop(row.id):dataStore.totalsFor(table,row.id);
   return v?v[f==='population'?0:1]:null;};
 switch(key){
  case 'name_bn':return row.name_bn||null; // unified with page: one sort copy
  case 'name_en':return row.name_en||null;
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
  case 'established_year':return row.established_year!=null?Number(row.established_year):null;
  case 'station_code':return row.station_code||null;
  case 'discovery_year':return row.discovery_year!=null?Number(row.discovery_year):null;
  case 'registration_no':return row.registration_no!=null?Number(row.registration_no):null;
  case 'application_year':return row.application_year!=null?Number(row.application_year):null;
  case 'area_acres':return row.area_acres!=null?Number(row.area_acres):null;
  case 'code':return row.code||null;
  case 'iata':return row.iata||null;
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
 const rawPer=q.perPage!==undefined?q.perPage:q.limit;
 const parsedPer=parseInt(rawPer);
 const perPage=Number.isNaN(parsedPer)?10:Math.max(5,Math.min(parsedPer,100));
 let currentPage,offset;
 if(q.page!==undefined){currentPage=Math.max(1,parseInt(q.page)||1);offset=(currentPage-1)*perPage;}
 else{offset=Math.max(0,parseInt(q.offset)||0);currentPage=Math.floor(offset/perPage)+1;}
 const totalPages=Math.max(1,Math.ceil(total/perPage)); // plain153: empty result is page 1 of 1, not 0
 // Clamp overflow to the last page, like the HTML pager (round 54):
 // ?page=999999 used to return empty data with currentPage beyond
 // totalPages and a meta range past the total in the JS UI.
 if(currentPage>totalPages){currentPage=totalPages;offset=(currentPage-1)*perPage;}
 const hasPrevious=currentPage>1;
 const hasNext=currentPage<totalPages;
 return {currentPage,perPage,total,totalPages,
   previousPage:hasPrevious?currentPage-1:null,
   nextPage:hasNext?currentPage+1:null,
   hasPrevious,hasNext,offset};
}

// Derived parent filters (round 23): a row matches division/district/
// upazila/... through its parent chain, not only a stored field --
// villages carry union_id only, so ?upazila_id=/?district_id=/
// ?division_id= resolve village -> union (or special unit) -> upazila
// -> district -> division. Singular district_id also matches the
// district_ids arrays of many-to-many tables. Only geographic parent
// links are followed: river_ids/parent_river_id and junction entity
// ids are NOT location parents (a port's river flowing through a
// district does not put the port in that district).
const CHAIN_LINKS={village_id:'villages',city_area_id:'city-areas',
 municipality_area_id:'municipality-areas',union_id:'unions',
 special_unit_id:'special-units',municipality_id:'municipalities',
 city_corporation_id:'city-corporations',thana_id:'thanas',
 upazila_id:'upazilas',district_id:'districts',postcode_id:'postcodes',
 union_ids:'unions',thana_ids:'thanas',municipality_ids:'municipalities'};
const CHAIN_ENTRIES=Object.entries(CHAIN_LINKS); // hoisted: villages filter scans 90,049 rows
const PARENT_FILTERS=new Set(['division_id','district_id','upazila_id',
 'union_id','thana_id','city_corporation_id','municipality_id',
 'village_id','city_area_id','municipality_area_id','mouza_id','special_unit_id']);
const PLURAL_FIELD={division_id:'division_ids',district_id:'district_ids',
 upazila_id:'upazila_ids',union_id:'union_ids',thana_id:'thana_ids',
 municipality_id:'municipality_ids'};
// Ancestor sets (plain250, mirrors page.js): one context per
// field=value precomputes lazily per table the ids that match
// (small tables parsed; villages/city/municipality areas from a
// raw parent-field header scan), so a parent filter is Set
// lookups instead of a per-row chain walk with whole-table
// parents() maps. Chain semantics unchanged (handler chain has
// no mouza_id link, as before).
const CHAIN_ONLY={mouza_id:1,village_id:1,city_area_id:1,municipality_area_id:1,special_unit_id:1};
const SMALL_LINKS=new Set(['village_id','city_area_id','municipality_area_id','mouza_id']);
const CHAIN_TEST_ORDER=[...CHAIN_ENTRIES].sort((a,b)=>
  (SMALL_LINKS.has(a[0])?1:0)-(SMALL_LINKS.has(b[0])?1:0));
const SCAN_TABLES=new Set(['villages','city-areas','municipality-areas']);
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

// Tables whose hydrate() is a no-op/reorder only (mirrors page.js),
// so raw first-rows extraction needs no derived fields.
const RAW_FIRST_OK=new Set(['divisions','districts','upazilas','unions','villages',
 'city-areas','municipality-areas','special-units','health-facilities',
 'education-institutions','power-plants','cantonments',
 'hatbazars','fire-stations','bus-terminals','mouzas','bank-branches',
 'gas-fields','gi-products','export-processing-zones',
 'weather-stations']);
const listFirstCache=new Map();
function sortOrderIds(table,field,order){
 return dataStore.sortOrderIds('api',table,field,order);
}
function relatedCountsFor(field,value,table){
 return {[table]:ancestorCtx(field,value).setFor(table).size};
}

// Canonical URL redirect (round 39): case, trailing/double slash,
// underscore slug (data-file name), non-canonical id form (leading
// zero, +id, id.0, Bengali digits) and merged-away duplicate ids all
// 301 to the one canonical /<table>/<id> URL instead of 404 or a
// duplicate 200. MERGED_IDS: duplicate rows deleted in the tourist /
// mass-grave dedupe rounds, mapped to the keeper row that absorbed
// them, so old shared/indexed URLs keep working. Ids are never reused.
const MERGED_IDS={'tourist-places':{255:248,594:376,611:907,680:675,731:762,816:849,868:771,876:681,880:819,884:619,929:907,934:699,975:681,998:667,1027:82,1028:1,1031:25,1033:49,1046:162,1075:131,1076:130,1077:132,1079:205,1082:206,1096:124,1120:1032,1130:332,1131:278,1192:339,1264:433,1270:428,1288:458,1295:467,1312:466,1332:499,1333:506,1345:516,1377:379,1384:830,1428:773,1464:226,1474:1467,1477:1470,1482:226,1496:628,1509:724,1523:700,1527:702,1539:703,1559:738,1567:735,1607:756,1608:281,1642:366,1659:514,1662:354,1668:416,1702:150,1716:110,1740:196,1743:202,1774:568,1785:588,1803:1406,1819:1798,1822:819,1833:829,1868:770,1883:636,1903:631,1907:933,1915:935,1963:532,1968:325,1970:278,1971:278,1979:303,1982:321,2011:490,2017:466,2030:441,2036:439,2039:1423,2056:1029,2070:1722,2082:60,2107:737,2128:639,2140:609,2168:82,2169:80,2175:570,1034:32,354:2174,950:604,2104:1532,1935:222,2023:1414,2079:59,1122:63,870:545,1648:443,1278:445,1039:164,1112:182,53:2493,86:2424,207:1084,393:1617,533:1961,579:869,707:2452,723:1532,877:948,911:643,963:599,1004:655,1011:674,1017:674,1038:1756,1149:1978,1157:2205,1185:300,1272:2050,1275:450,1290:453,1302:461,1305:469,1317:1632,1322:1630,1324:485,1364:377,1366:370,1430:806,1499:1961,1518:728,1552:740,1563:2399,1590:2433,1599:759,1649:2259,1669:417,1683:1685,1712:78,1715:104,1762:1042,1787:581,1972:278,1984:2194,1985:2194,1988:306,1989:306,1998:2210,2000:314,2004:2229,2006:476,2014:1632,2019:1314,2041:2040,2048:1357,2064:197,2069:61,2086:2271,2095:864,2127:637,2139:973,2145:684,2165:3,2167:76,2172:442,2186:1978,2187:1983,2195:1969,2258:466,2273:2063,2323:2426,2370:664,2402:2494,2409:1582,1469:212,1181:2201,2162:2376,2314:2310,1584:743,1536:741,51:1032,2886:853},'mass-graves':{377:821,1047:596,1154:627},'hatbazars':{79:88,91:89,187:164,570:569,698:709,773:769,776:754,777:767,779:755,782:757,785:765,787:768,790:771,791:756,793:772,794:763,926:915,962:969,963:973,964:967,972:961,1746:1761,1749:1748,1991:1971,2748:2739,2770:2769,2775:2781,2822:2806,2824:2820,3053:3052,3176:3175,3371:3353,3494:3491,3912:3903,4087:4076,4100:4080,4103:4078,4192:4190,4243:4242,4257:4259,4260:4258,4261:5966,4262:5966,4271:332,4274:355,4275:349,4279:352,4280:355,4286:4285,4302:4301,4309:4308,4310:425,4313:4312,4315:432,4317:422,4323:423,4327:4316,4329:4319,4333:3135,4334:3138,4342:4346,4355:462,4356:4354,4357:469,4360:4359,4369:4370,4384:4383,4403:4448,4408:4458,4424:4423,4475:4474,4504:4491,4514:4515,4527:4529,4528:4529,4570:607,4585:712,4594:862,4601:6293,4603:55,4608:3294,4663:4662,4673:6412,4683:4682,4691:1058,4727:3334,4741:4734,4801:6574,4842:1341,4863:1415,4864:5370,4884:1434,4885:1444,4891:1446,4919:4918,4926:116,4936:6887,4941:1490,4943:1500,4992:6995,5010:5013,5015:123,5057:5056,5090:7182,5103:1754,5107:1763,5109:3405,5127:5128,5129:1842,5135:5134,5137:5136,5146:1872,5155:7305,5183:1997,5185:1996,5186:1996,5214:5213,5299:379,5300:379,5314:5312,5320:5319,5347:3644,5349:3624,5357:5359,5373:5365,5381:5380,5386:5384,5401:3649,5404:4188,5408:5407,5415:2564,5427:2579,5432:2611,5433:5430,5467:5463,5491:203,5501:2682,5508:5509,5516:5511,5518:5507,5520:8154,5541:5536,5566:3162,5600:5599,5608:2836,5609:2841,5610:2835,5612:5611,5613:3839,5619:3835,5666:5662,5673:2932,5676:2957,5683:8517,5684:8517,5691:2963,5705:3005,5707:5698,5709:3004,5715:2994,5721:5720,5740:5739,5749:5748,5752:5751,5753:5751,5773:5763,5780:5779,5802:5771,5853:4028,6522:6521,6866:6860,6867:6861,6869:6865,7036:7035,7109:7108,7510:7509,7568:7567,7708:7707,7761:7760,7769:7768,7781:7780,7783:7780,7853:7852,7858:7857,7871:7870,8250:8249}};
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

const API_SLUGS=new Set([...Object.keys(TABLES),'search','analysis']);
function canonicalRoute(raw){
 const segs=raw.split('/').filter(Boolean);
 if(!segs.length)return '';
 let slug=canonSlug(segs[0]); if(slug===null)return null;
 // universitie-* was the live spelling until round 6 fixed it.
 slug=slug.replace(/^universitie-/,'university-');
 if(!API_SLUGS.has(slug))return null;
 if(segs.length===1)return slug;
 if(segs.length===2&&Object.hasOwn(TABLES,slug)){
   const id=canonId(segs[1]); if(id===null)return null;
   const keeper=MERGED_IDS[slug]&&MERGED_IDS[slug][id];
   return slug+'/'+(keeper||id);
 }
 return null;
}
function redirect301(req,res,target){
 res.statusCode=301;
 res.setHeader('Location',target);
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Cache-Control',CACHE_CDN); // CDN-only, browser max-age=0 (see CACHE_CDN)
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.end(req.method==='HEAD'?'':JSON.stringify({redirect:target}));
}
module.exports=async(req,res)=>{
 currentReq=req;
 // ETag/HEAD cache (plain250, mirrors page.js): deterministic per
 // deploy, so repeat conditional/HEAD answers skip routing, table
 // loads, stringify and hashing entirely.
 if(req.method==='GET'||req.method==='HEAD'){
   const hit=etagCache.get(req.url);
   if(hit&&(req.method==='HEAD'||req.headers['if-none-match']===hit.etag)){
     res.setHeader('Access-Control-Allow-Origin','*');
     res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
     res.setHeader('Access-Control-Allow-Headers','*');
     res.setHeader('Access-Control-Max-Age','86400');
     res.setHeader('Cache-Control',hit.cacheControl||CACHE_OK);
     res.setHeader('Content-Type','application/json; charset=utf-8');
     res.setHeader('ETag',hit.etag);
     res.setHeader('Content-Length',hit.length);
     res.statusCode=req.method==='HEAD'?200:304;
     return res.end();
   }
 }
 if(req.method==='OPTIONS')return send(res,204,{});
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'method not allowed'});
 if((new URL(req.url,'http://x')).searchParams.get('q')?.length>200)return send(res,400,{error:'q too long'});
 const url=new URL(req.url,'http://x');
 // plain268: forests merged into tourist places; old /api/forests
 // links 301 to the বন ও জাতীয় উদ্যানসমূহ filter / keeper row.
 {const _raw=(url.pathname==='/api/index'?(url.searchParams.get('path')||''):url.pathname.replace(/^\/api\/?/,''));
  const _segs=_raw.split('/').filter(Boolean);
  if(_segs[0]==='forests'||_segs[0]==='forest-divisions'||_segs[0]==='forest-districts'||_segs[0]==='forest-upazilas'){
   const FM={1:404,2:380,3:227,4:175,5:743,6:133,7:76,8:2866,9:741,10:712,11:2867,12:2868,13:1937,14:2460,15:1800,16:568,17:2869,18:2870,19:2871,20:735,21:843,22:2872,23:2873,24:2874,25:2875,26:27,27:2876,28:2877,29:35,30:2878,31:2879,32:833,33:2880,34:2881,35:1886,36:829,37:2882,38:2883,39:702,40:2884,41:414,42:187,43:1582,44:1515,45:2885,46:807,47:1032,48:36,49:1840,50:1598,51:595,52:853,53:2887};
   const id=_segs[1]?canonId(_segs[1]):null;
   const target=_segs[0]==='forests'&&id&&FM[id]?'/api/tourist-places/'+FM[id]:'/api/tourist-places?tag=forests_national_parks';
   return redirect301(req,res,target);}
  // Five merged tables + their junction endpoints.
  const _q=Object.fromEntries(url.searchParams);delete _q.path;
  const _route=_segs[0]&&_segs[0].replace(/_/g,'-').toLowerCase();
  if(mergedRedirects.MERGED_ROUTES[_route]){
   const mr=mergedRedirects.MERGED_ROUTES[_route];
   const id=_segs[1]?canonId(_segs[1]):null;
   if(id&&_segs.length===2)
     return redirect301(req,res,'/api/'+mr.table+'/'
       +mergedRedirects.mergedTargetId(_route,Number(id)));
   if(_segs.length===1){
     const out=new URLSearchParams(mr.listQuery);
     const TYPE_RENAME={universities:'university_type',
       'primary-schools':'primary_type','medical-colleges':'medical_type'};
     for(const [k,v] of Object.entries(_q)){
       if(k==='type'&&TYPE_RENAME[_route]){out.set(TYPE_RENAME[_route],v);continue;}
       if(TABLES[mr.table].filters.includes(k)
         ||rangeParams(mr.table).includes(k)
         ||['q','sort','order','page','perPage','per_page','limit','offset','lang'].includes(k))
         out.set(k,v);
     }
     return redirect301(req,res,'/api/'+mr.table+'?'+out.toString());
   }
  }
  if(mergedRedirects.MERGED_JUNCTIONS[_route]&&_segs.length===1){
   const [oldParam,newRoute,newParam,oldDetail,listQuery]
     =mergedRedirects.MERGED_JUNCTIONS[_route];
   const out=new URLSearchParams();
   if(_q[oldParam]!==undefined){
     const eid=canonId(_q[oldParam]);
     if(eid)out.set(newParam,mergedRedirects.mergedTargetId(oldDetail,Number(eid)));
     for(const [k,v] of Object.entries(_q))
       if(k!==oldParam&&TABLES[newRoute].filters.includes(k))out.set(k,v);
     for(const k of ['page','perPage','per_page','limit','offset','sort','order','lang'])
       if(_q[k]!==undefined)out.set(k,_q[k]);
     return redirect301(req,res,'/api/'+newRoute+'?'+out.toString());
   }
   // Geography-only junction query: the filtered list keeps the
   // old kind/category meaning the broader junction would lose.
   const listTable=mergedRedirects.MERGED_ROUTES[oldDetail].table;
   for(const [k,v] of new URLSearchParams(listQuery))out.set(k,v);
   for(const [k,v] of Object.entries(_q))
     if(TABLES[listTable].filters.includes(k)
       ||['q','sort','order','page','perPage','per_page','limit','offset','lang'].includes(k))
       out.set(k,v);
   return redirect301(req,res,'/api/'+listTable+'?'+out.toString());
  }}
 // plain153: duplicate parameters are a 400, never last-one-wins —
 // ?page=1&page=2 silently served page 2. The Vercel rewrite injects
 // ?path= exactly once, so a duplicate is always the client's.
 {const seen=new Set(),dups=[];
  for(const k of url.searchParams.keys()){if(seen.has(k)&&!dups.includes(k))dups.push(k);seen.add(k);}
  if(dups.length)return send(res,400,{error:'duplicate parameter',parameters:dups});}
 // ?path= is the internal rewrite parameter: only honoured on the
 // function path itself; on a pretty /api/<table> URL it used to
 // override the endpoint — now stripped by 301 (round 39).
 const internal=url.pathname==='/api/index';
 const raw=internal?(url.searchParams.get('path')||'')
   :url.pathname.replace(/^\/api\/?/,'');
 let parts=raw.split('/').filter(Boolean);
 if(req.method==='GET'||req.method==='HEAD'){
   const canon=canonicalRoute(raw);
   if(canon!==null){
     const params=new URLSearchParams(url.searchParams);
     params.delete('path');
     // Vercel rewrites inject ?path=<route> into req.url while keeping
     // the pretty pathname (/api/search?path=search&q=…). That injected
     // value equals this route, so it is not a user override: stripping
     // it by 301 looped forever, because the rewrite re-injected it on
     // the redirected request (preview search loop, 2026-12-28). Only
     // a path value that differs from the route is an override attempt.
     const injected=url.searchParams.get('path');
     let changed=(!internal&&injected!==null
       &&injected!==raw&&injected!==canon);
     if(params.has('lang')){
       if(params.get('lang').toLowerCase()==='en'){
         if(params.get('lang')!=='en'){params.set('lang','en');changed=true;}
       }else{params.delete('lang');changed=true;}
     }
     const current=internal?('/api'+(raw?'/'+raw:'')):url.pathname;
     // API root: /api and /api/ are BOTH canonical, never redirect
     // between them. On shared hosting the physical api/ folder
     // (Vercel functions) makes LiteSpeed 301 /api -> /api/ before
     // Node runs; answering /api/ with a 301 back to /api looped
     // forever (geo.jummania.com, 2026-12-28). Keep whichever form
     // arrived; a changed-param redirect also stays on that form.
     const target=(!canon&&(current==='/api'||current==='/api/'))
       ?current:'/api'+(canon?'/'+canon:'');
     if(target!==current||changed){
       const qs=params.toString();
       return redirect301(req,res,target+(qs?'?'+qs:''));
     }
   }
 }
 const q=Object.fromEntries(url.searchParams);
 if(q.per_page!==undefined&&q.perPage===undefined){q.perPage=q.per_page;delete q.per_page;}
 // Unknown parameters must not silently return unfiltered data (round 22):
 // /api/villages?upazila_id=1 used to return all 90,049 villages.
 const COMMON=['q','page','perPage','per_page','limit','offset','sort','order','id','path','lang'];
 const COMMON_SEARCH=['q','page','perPage','per_page','limit','offset','sort','order','path','lang'];
 // plain153 API validation: numeric parameters must be integers in
 // range (Bengali digits accepted, as in ranges/canonical ids).
 // Before, ?district_id=abc / ?page=-1 / ?perPage=abc silently
 // returned an empty or clamped list. perPage/limit above 100 still
 // clamp (documented max); page beyond the end still clamps to the
 // last page. Internal params (path/id/lang) never leak into the
 // supported list of an error response.
 const bnDigits=v=>String(v).replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c));
 const validate=(allowed,numericFilters)=>{
   const bad=Object.keys(q).filter(k=>!allowed.includes(k));
   if(bad.length){send(res,400,{error:'unknown parameter',parameters:bad,
     supported:allowed.filter(k=>!['path','id','lang'].includes(k))});return true;}
   if(q.sort!==undefined&&!SORT_KEYS.has(q.sort)){send(res,400,{error:'unknown sort',sort:q.sort});return true;}
   if(q.order!==undefined&&!['asc','desc'].includes(q.order)){send(res,400,{error:'unknown order',order:q.order});return true;}
   if(q.perPage!==undefined&&q.limit!==undefined)
     {send(res,400,{error:'conflicting parameters',parameters:['perPage','limit']});return true;}
   if(q.perPage!==undefined&&q.per_page!==undefined&&q.perPage!==q.per_page)
     {send(res,400,{error:'conflicting parameters',parameters:['perPage','per_page']});return true;}
   if(q.page!==undefined&&q.offset!==undefined)
     {send(res,400,{error:'conflicting parameters',parameters:['page','offset']});return true;}
   const intParam=(k,min)=>{
     if(q[k]===undefined)return null;
     const v=bnDigits(q[k].trim());
     if(!/^\d+$/.test(v)||Number(v)<min||v.length>12)
       {send(res,400,{error:'invalid numeric parameter',parameter:k,value:q[k]});return true;}
     q[k]=String(Number(v));return null;};
   for(const [k,min] of [['page',1],['perPage',1],['limit',1],['offset',0],['id',1]]){
     const r=intParam(k,min);if(r)return r;}
   for(const f of numericFilters||[]){
     if(q[f]===undefined)continue;
     const v=bnDigits(q[f].trim());
     const ok=f==='postcode'?/^\d{4}$/.test(v):/^[1-9]\d*$/.test(v);
     if(!ok){send(res,400,{error:'invalid numeric filter value',parameter:f,value:q[f]});return true;}
     q[f]=f==='postcode'?v:String(Number(v));}
   return null;
 };
 if(parts.length===0){
   const badRoot=validate(['path','lang']);if(badRoot)return badRoot;
   return send(res,200,{name:'Bangladesh Geo API',version:'1.0.0',
     endpoints:Object.keys(TABLES).map(t=>'/api/'+t).concat(['/api/search?q=তালশহর','/api/analysis']),
     pagination:{defaultPerPage:10,minPerPage:5,maxPerPage:100,parameters:['page','perPage','per_page','limit','offset','sort','order','q']},
     counts:{divisions:8,districts:64,upazilas:503,unions:4582,villages:90049,'city-corporations':13,'city-areas':4517,municipalities:325,'municipality-areas':10636,'special-units':12,'mass-graves':3058,postcodes:1404,thanas:639,'post-offices':9788,'tourist-places':2558,rivers:1415,haors:313,bils:2844,islands:108,chars:81,'railway-stations':571,airports:15,ports:84,'health-facilities':39479,'gas-fields':29,'gi-products':67,'export-processing-zones':14,'weather-stations':51,'education-institutions':101750,'bank-branches':11533,cantonments:34,'power-plants':136,mouzas:63238,hatbazars:8499,'fire-stations':543,'bus-terminals':86}},'public, max-age=300, s-maxage=300, stale-while-revalidate=604800');
 }

 if(parts[0]==='analysis'){
   if(parts.length>1)return send(res,404,{error:'not found'});
   const bad=validate(['path','lang']);if(bad)return bad;
   // Memoized per process (plain250): recomputing over ~340k rows
   // made warm /api/analysis 515-759ms; data changes only on deploy.
   if(analysisPayload())return send(res,200,_analysisPayload);
   const dists=load('districts'),upas=load('upazilas'),unions=load('unions'),
     villages=load('villages'),tourist=load('tourist_places'),graves=load('mass_graves'),
     thanas=load('thanas'),postcodes=load('postcodes'),postOffices=load('post_offices');
   // Newer datasets: many-to-many rows counted in each district/division
   // they span (same basis as the /analysis page note).
   const nature={rivers:load('rivers'),haors:load('haors'),bils:load('bils'),
     islands:load('islands'),chars:load('chars')};
   const services={railway_stations:load('railway_stations'),airports:load('airports'),
     ports:load('ports')};
   const eduRows=load('education_institutions'),healthRows=load('health_facilities');
   const cantonments=load('cantonments');
   const hatbazars=load('hatbazars');
   const fireStations=load('fire_stations');
   const busTerminals=load('bus_terminals');
   const powerPlants=load('power_plants');
   const bankBranches=load('bank_branches');
   const mouzas=load('mouzas');
   const distDiv={},upaDist={},unionUpa={},specUpa={};
   for(const d of dists)distDiv[d.id]=d.division_id;
   for(const u of upas)upaDist[u.id]=u.district_id;
   for(const u of unions)unionUpa[u.id]=u.upazila_id;
   for(const u of load('special_units'))specUpa[u.id]=u.upazila_id;
   const villageUpa=v=>unionUpa[v.union_id]||specUpa[v.special_unit_id];
   // Division + district counts in ONE pass (was: stats(level) twice,
   // scanning every row twice per /api/analysis request; lightweight
   // 2026-12-28). Still computed fresh per request.
   const count=(rows,fd,ft)=>{const cd={},ct={};
     for(const r of rows){const a=fd(r);if(a!=null)cd[a]=(cd[a]||0)+1;
       const b=ft(r);if(b!=null)ct[b]=(ct[b]||0)+1;}
     return {divisions:cd,districts:ct};};
   const n={};
   n.districts=count(dists,d=>d.division_id,d=>d.id);
   n.upazilas=count(upas,u=>distDiv[u.district_id],u=>u.district_id);
   n.unions=count(unions,u=>distDiv[upaDist[u.upazila_id]],u=>upaDist[u.upazila_id]);
   n.villages=count(villages,v=>distDiv[upaDist[villageUpa(v)]],v=>upaDist[villageUpa(v)]);
   n.tourist_places=(()=>{const cd={},ct={};
     for(const r of tourist){
       const ds=new Set([r.district_id,...(r.district_ids||[])].filter(x=>x!=null));
       for(const d of ds)ct[d]=(ct[d]||0)+1;
       const vs=new Set([...(r.division_ids||[]),
         ...[...ds].map(d=>distDiv[d]).filter(x=>x!=null)]);
       for(const v of vs)cd[v]=(cd[v]||0)+1;}
     return {divisions:cd,districts:ct};})();
   n.mass_graves=count(graves,g=>g.division_id,g=>g.district_id);
   n.thanas=count(thanas,t=>distDiv[t.district_id],t=>t.district_id);
   n.postcodes=count(postcodes,t=>distDiv[t.district_id],t=>t.district_id);
   // Post offices (plain221, mirrors page.js): count every
   // district/division the parent filter reaches (thana/upazila/
   // postcode district can differ from stored district_id), so
   // /api/analysis equals /api/post-offices?district_id= totals.
   const thanaDistPO={},postcodeDistPO={};
   for(const x of thanas)thanaDistPO[x.id]=x.district_id;
   for(const x of postcodes)postcodeDistPO[x.id]=x.district_id;
   n.post_offices=(()=>{const cd={},ct={};
     for(const r of postOffices){
       const ds=new Set([r.district_id,thanaDistPO[r.thana_id],
         upaDist[r.upazila_id],postcodeDistPO[r.postcode_id]].filter(x=>x!=null));
       for(const d of ds)ct[d]=(ct[d]||0)+1;
       for(const dv of new Set([...ds].map(d=>distDiv[d]).filter(x=>x!=null)))cd[dv]=(cd[dv]||0)+1;}
     return {divisions:cd,districts:ct};})();
   const countIds=rows=>{const cd={},ct={};
     for(const r of rows){
       for(const k of new Set(r.division_ids||[]))cd[k]=(cd[k]||0)+1;
       for(const k of new Set(r.district_ids||[]))ct[k]=(ct[k]||0)+1;}
     return {divisions:cd,districts:ct};};
   for(const [k,rows] of Object.entries(nature))n[k]=countIds(rows);
   for(const kind of ['hill','waterfall'])
     n[kind+'s']=countIds(tourist.filter(r=>r.nature_kind===kind));
   for(const [k,rows] of Object.entries(services))n[k]=countIds(rows);
   n.universities=countIds(eduRows.filter(r=>r.category==='university'));
   const thanaDist={},muniDist={},ccDist2={};
   for(const t of thanas)thanaDist[t.id]=t.district_id;
   for(const m of load('municipalities'))muniDist[m.id]=upaDist[m.upazila_id];
   for(const c of load('city_corporations'))ccDist2[c.id]=c.district_id;
   const cityAreaDist={};for(const a of load('city_areas'))cityAreaDist[a.id]=ccDist2[a.city_corporation_id];
   const muniAreaDist={};for(const a of load('municipality_areas'))muniAreaDist[a.id]=muniDist[a.municipality_id];
   const villageDist={};for(const v of villages)villageDist[v.id]=upaDist[villageUpa(v)];
   const mouzaDist={};for(const m of load('mouzas'))
     mouzaDist[m.id]=upaDist[unionUpa[m.union_id]]||muniDist[m.municipality_id]||ccDist2[m.city_corporation_id];
   const primaryDistrict=r=>r.district_id||(r.village_id&&villageDist[r.village_id])
     ||(r.city_area_id&&cityAreaDist[r.city_area_id])||(r.municipality_area_id&&muniAreaDist[r.municipality_area_id])
     ||(r.mouza_id&&mouzaDist[r.mouza_id])||(r.upazila_id&&upaDist[r.upazila_id])
     ||(r.union_id&&upaDist[unionUpa[r.union_id]])||(r.thana_id&&thanaDist[r.thana_id])
     ||(r.municipality_id&&muniDist[r.municipality_id])
     ||(r.city_corporation_id&&ccDist2[r.city_corporation_id])||null;
   const countNewer=(rows,divFallback)=>{const cd={},ct={};
     for(const r of rows){const d=primaryDistrict(r);
       if(d){ct[d]=(ct[d]||0)+1;const dv=distDiv[d];if(dv!=null)cd[dv]=(cd[dv]||0)+1;}
       else if(divFallback&&r.division_id)cd[r.division_id]=(cd[r.division_id]||0)+1;}
     return {divisions:cd,districts:ct};};
   n.primary_schools=countNewer(eduRows.filter(r=>r.category==='primary_school'),false);
   n.cantonments=countNewer(cantonments,true);
   n.hatbazars=countNewer(hatbazars,true);
   n.fire_stations=countNewer(fireStations,true);
   n.bus_terminals=countNewer(busTerminals,true);
   n.power_plants=countNewer(powerPlants,true);
   n.bank_branches=countNewer(bankBranches,true);
   n.mouzas=countNewer(mouzas,true);
   n.health_facilities=countNewer(healthRows,true);
   n.medical_colleges=countNewer(healthRows.filter(r=>r.category==='medical_college'),true);
   n.gas_fields=countNewer(load('gas_fields'),true);
   n.gi_products=countNewer(load('gi_products'),true);
   n.export_processing_zones=countNewer(load('export_processing_zones'),true);
   n.weather_stations=countNewer(load('weather_stations'),true);
   n.education_institutions=countNewer(eduRows,true);
   const stats=(level)=>{
     const c=k=>n[k][level];
     const rows=load(level).map(d=>{const v=dataStore.totalsFor(level,d.id);
       const t=v?{population_total:v[0],households_total:v[1],population_male_total:v[2],population_female_total:v[3]}:{};
       const pop=t.population_total||0,hh=t.households_total||0;
       return {id:d.id,name_bn:d.name_bn,name_en:d.name_en,population:pop,households:hh,
         population_male:t.population_male_total||0,population_female:t.population_female_total||0,
         districts:c('districts')[d.id]||0,upazilas:c('upazilas')[d.id]||0,unions:c('unions')[d.id]||0,
         villages:c('villages')[d.id]||0,mass_graves:c('mass_graves')[d.id]||0,thanas:c('thanas')[d.id]||0,
         postcodes:c('postcodes')[d.id]||0,tourist_places:c('tourist_places')[d.id]||0,
         rivers:c('rivers')[d.id]||0,haors:c('haors')[d.id]||0,bils:c('bils')[d.id]||0,
         islands:c('islands')[d.id]||0,chars:c('chars')[d.id]||0,hills:c('hills')[d.id]||0,
         waterfalls:c('waterfalls')[d.id]||0,
         railway_stations:c('railway_stations')[d.id]||0,airports:c('airports')[d.id]||0,
         ports:c('ports')[d.id]||0,universities:c('universities')[d.id]||0,
         post_offices:c('post_offices')[d.id]||0,primary_schools:c('primary_schools')[d.id]||0,cantonments:c('cantonments')[d.id]||0,power_plants:c('power_plants')[d.id]||0,bank_branches:c('bank_branches')[d.id]||0,mouzas:c('mouzas')[d.id]||0,hatbazars:c('hatbazars')[d.id]||0,fire_stations:c('fire_stations')[d.id]||0,bus_terminals:c('bus_terminals')[d.id]||0,health_facilities:c('health_facilities')[d.id]||0,medical_colleges:c('medical_colleges')[d.id]||0,gas_fields:c('gas_fields')[d.id]||0,gi_products:c('gi_products')[d.id]||0,export_processing_zones:c('export_processing_zones')[d.id]||0,weather_stations:c('weather_stations')[d.id]||0,education_institutions:c('education_institutions')[d.id]||0,
         mass_graves_share_percent:graves.length?round((c('mass_graves')[d.id]||0)/graves.length*100,2):null,
         post_offices_per_lakh:pop?round((c('post_offices')[d.id]||0)/pop*100000,2):null,
         avg_household_size:hh?round(pop/hh,2):null,
         females_per_100_males:t.population_male_total?round(t.population_female_total/t.population_male_total*100,1):null,
         villages_per_union:c('unions')[d.id]?round((c('villages')[d.id]||0)/c('unions')[d.id],1):null};});
     const total=rows.reduce((a,r)=>a+r.population,0);
     for(const r of rows)r.population_share_percent=total?round(r.population/total*100,2):0;
     return rows.sort((a,b)=>b.population-a.population);
   };
   // Intl rounding to match the /analysis page (toFixed rounds 17.15 down
   // to 17.1 from binary float; page showed 17.2 for Madaripur, round 28).
   const round=(v,d)=>Number(new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(v));
   const names={},nameDistricts={};
   for(const v of villages){const name=(v.name_bn||'').trim();if(!name)continue;
     names[name]=(names[name]||0)+1;
     (nameDistricts[name]=nameDistricts[name]||new Set()).add(upaDist[villageUpa(v)]);}
   const common_village_names=Object.entries(names).sort((a,b)=>b[1]-a[1]).slice(0,20)
     .map(([name,count])=>({name_bn:name,villages:count,districts:nameDistricts[name].size}));
   const decades={};
   const addDecade=(rows,key)=>{for(const r of rows){if(!r.formed_year)continue;
     const d=Math.floor(r.formed_year/10)*10;(decades[d]=decades[d]||{decade:d,districts:0,upazilas:0})[key]++;}};
   // Unions omitted: villages/unions carry no formed_year field.
   addDecade(dists,'districts');addDecade(upas,'upazilas');
   _analysisPayload={data:{divisions:stats('divisions'),districts:stats('districts'),
     common_village_names,formed_by_decade:Object.values(decades).sort((a,b)=>a.decade-b.decade)}};
   return send(res,200,_analysisPayload);
 }
 if(parts[0]==='search'){
   if(parts.length>1)return send(res,404,{error:'not found'});
   const bad=validate(COMMON_SEARCH);if(bad)return bad;
   const term=norm(q.q);
   if(!term)return send(res,400,{error:'q parameter required'});
   const ft=foldTerm(term);
   // Junction rows are not in the index (no name; parent-name matching
   // pulled them into results, round 9).
   const found=searchAll(term,ft);
   found.sort((a,b)=>tableRank(a.table)-tableRank(b.table)||a.row.id-b.row.id);
   if(SORT_KEYS.has(q.sort)){ // sort within each table group, keep small-to-large order of groups
     const byTable={};for(const x of found)(byTable[x.table]=byTable[x.table]||[]).push(x);
     for(const [t,xs] of Object.entries(byTable)){
       if(xs.some(x=>x.row._light)){
         const map=loadRows(TABLES[t].file,xs.map(x=>x.row.id));
         for(const x of xs)x.row=map.get(x.row.id)||x.row;
       }
       const sorted=sortRows(t,xs.map(x=>x.row),q);
       const pos=new Map(sorted.map((r,i)=>[r.id,i]));
       xs.sort((a,b)=>pos.get(a.row.id)-pos.get(b.row.id));
     }
     const seen=[];for(const x of found)if(!seen.includes(x.table))seen.push(x.table);
     found.length=0;for(const t of seen)found.push(...byTable[t]);
   }
   const counts={};
   for(const x of found)counts[x.table]=(counts[x.table]||0)+1;
   const page=pagination(q,found.length);
   const slice=found.slice(page.offset,page.offset+page.perPage);
   for(const x of slice)if(x.row._light)x.row=dataStore.rowById(TABLES[x.table].file,x.row.id,hydrate)||x.row;
   prefetchParents(slice.map(x=>x.row));
   const data=slice.map(x=>({table:x.table,...enrich(x.table,x.row)}));
   return send(res,200,{data,pagination:page,total:found.length,counts_by_table:counts,q:q.q});
 }
 const cfg=Object.hasOwn(TABLES,parts[0])?TABLES[parts[0]]:null;
 if(!cfg)return send(res,404,{error:'unknown endpoint',endpoints:Object.keys(TABLES)});
 if(parts.length>2)return send(res,404,{error:'not found'});
 {const bad=validate([...COMMON,...cfg.filters,...rangeParams(parts[0])],
    cfg.filters.filter(f=>/_ids?$/.test(f)||f==='postcode'));if(bad)return bad;
  for(const f of cfg.filters)if(q[f]==='')return send(res,400,{error:'empty filter value',parameter:f});
  const badRange=validateRanges(parts[0],q);if(badRange)return send(res,400,badRange);}
 const id=parts[1]||q.id;
 // A filter beside an id was silently ignored (round 24): the row came
 // back whether or not it matched. Reject instead of misleading.
 if(id&&[...cfg.filters,...rangeParams(parts[0])].some(f=>q[f]!==undefined))
   return send(res,400,{error:'filter not supported with id',parameters:[...cfg.filters,...rangeParams(parts[0])].filter(f=>q[f]!==undefined)});
 if(id){
   // Single row only (plain250): extracting one row must not parse
   // the whole table (/api/villages/8191 was 1.4s / 62.5MB cache).
   const row=dataStore.rowById(cfg.file,Number(id),hydrate);
   if(!row)return send(res,404,{error:'not found',id});
   return send(res,200,{data:enrich(parts[0],row,true)});
 }
 // Plain / single-parent-filter list (plain250): first page rows
 // from raw extraction + precomputed total, no whole-table parse.
 // Anything else (q/sort/range/other filters) takes the full path.
 {
   const filterKeys=cfg.filters.filter(f=>q[f]!==undefined);
   const rangeKeys=rangeParams(parts[0]).filter(f=>q[f]!==undefined);
   const parentField=filterKeys.length===1&&PARENT_FILTERS.has(filterKeys[0])
     ? filterKeys[0] : null;
   // Precomputed name sort (plain255, mirrors page.js).
   if(!q.q&&!rangeKeys.length&&!filterKeys.length
      &&(q.sort==='name_bn'||q.sort==='name_en')){
     const ids=sortOrderIds(parts[0],q.sort,q.order==='desc'?'desc':'asc');
     const total=dataStore.COUNTS[cfg.file];
     if(ids&&total!=null){
       const page=pagination(q,total);
       {
         const want=ids.slice(page.offset,page.offset+page.perPage);
         const map=loadRows(cfg.file,want);
         if(map&&map.size===want.length){
           const slice=want.map(id=>map.get(id));
           prefetchParents(slice);
           const data=slice.map(r=>enrich(parts[0],r));
           return send(res,200,{data,pagination:page});
         }
       }
     }
   }
   const NUMERIC_SORT={population:1,households:1,formed_year:1,length_km:1,height_m:1,area_ha:1,established_year:1,discovery_year:1,registration_no:1,application_year:1,area_acres:1};
   if(!q.q&&!rangeKeys.length&&!filterKeys.length&&NUMERIC_SORT[q.sort]){
     const page0=pagination(q,dataStore.COUNTS[cfg.file]||0);
     const pageIds=dataStore.sortedIdsPage(parts[0],cfg.file,q.sort,q.order==='desc'?'desc':'asc',page0.offset,page0.perPage);
     if(pageIds){
       const page=pagination(q,pageIds.total);
       const map=loadRows(cfg.file,pageIds.ids);
       if(map){
         const slice=pageIds.ids.map(id=>map.get(id)).filter(Boolean);
         prefetchParents(slice);
         const data=slice.map(r=>enrich(parts[0],r));
         return send(res,200,{data,pagination:page});
       }
     }
   }
   if(!q.q&&!q.sort&&!rangeKeys.length&&(filterKeys.length===0||parentField)
      &&RAW_FIRST_OK.has(parts[0])){
     let total=filterKeys.length===0?dataStore.COUNTS[cfg.file]:null;
     if(parentField){
       const counts=relatedCountsFor(parentField,q[parentField],parts[0]);
       total=counts?counts[parts[0]]:null;
     }
     if(total!=null){
       const page=pagination(q,total);
       const need=page.offset+page.perPage;
       {
         const cacheKey=parts[0]+'|'+(parentField?parentField+'='+q[parentField]:'')+'|'+page.offset+'|'+page.perPage;
         let rows=listFirstCache.get(cacheKey)||null;
         if(!rows){
         if(parentField){
           const ctx=ancestorCtx(parentField,q[parentField]);
           const ids=[...ctx.setFor(parts[0])].sort((a,b)=>a-b)
             .slice(page.offset,page.offset+page.perPage);
           const map=loadRows(cfg.file,ids);
           rows=map?ids.map(id=>map.get(id)).filter(Boolean):null;
         }else{
           rows=dataStore.rowsSlice(cfg.file,page.offset,page.perPage,hydrate);
         }
           if(rows)lruSet(listFirstCache,cacheKey,rows,128);
         }
         if(rows){
           const slice=rows;
           prefetchParents(slice);
           const data=slice.map(r=>enrich(parts[0],r));
           return send(res,200,{data,pagination:page});
         }
       }
     }
   }
 }
 let filtered;
 {
   let startIds=null;
   if(q.q&&norm(q.q)){
     const term=norm(q.q),generic=GENERIC_TABLE[foldBn(term)],tokens=queryTokens(term);
     if(generic===parts[0]&&generic!=='villages'){
       const gf=GENERIC_FILTER[foldBn(term)];
       if(gf)startIds=new Set(dataStore.idsWhereStored(cfg.file,gf[0],gf[1])||[]);
     }else{
       if(tokens.length>=2)startIds=multiCandidateIds(parts[0],tokens);
       else if(!(parts[0]==='rivers'&&RIVER_ALIAS[term]))
         startIds=candidateIdSet(parts[0],term,foldTerm(term));
     }
   }
   for(const f of cfg.filters){
     if(q[f]===undefined)continue;
     let ids=null;
    if(PARENT_FILTERS.has(f))ids=ancestorCtx(f,q[f]).setFor(parts[0]);
     else if(f==='tag'&&touristType.NATURE_ORDER.includes(q[f]))
      ids=dataStore.idsWhereStored(cfg.file,'nature_kind',q[f].slice(0,-1));
     else if(CATEGORY_FIELDS.has(f)&&!f.startsWith('tags')){
      const exact=dataStore.idsWhereStored(cfg.file,f,String(q[f]));
      if(exact&&exact.size)ids=exact;
     }
     else if(!CATEGORY_FIELDS.has(f)&&f!=='tag')
      ids=dataStore.idsWhereStored(cfg.file,f,String(q[f]));
     if(ids)startIds=startIds?new Set([...startIds].filter(id=>ids.has(id))):new Set(ids);
   }
   for(const f of rangeParams(parts[0])){
     if(q[f]===undefined)continue;
     const field=f.replace(/^(min|max)_/,'');
     const lo=q['min_'+field]!==undefined?parseRangeValue(q['min_'+field]):null;
     const hi=q['max_'+field]!==undefined?parseRangeValue(q['max_'+field]):null;
     const ids=dataStore.rangeIds(parts[0],cfg.file,field,lo,hi);
     if(ids)startIds=startIds?new Set([...startIds].filter(id=>ids.has(id))):ids;
   }
   const represented=!(q.q&&norm(q.q))&&!q.sort&&cfg.filters.every(f=>
     q[f]===undefined||PARENT_FILTERS.has(f)
     ||(f==='tag'&&touristType.NATURE_ORDER.includes(q[f]))
     ||((CATEGORY_FIELDS.has(f)&&!f.startsWith('tags'))
         &&dataStore.idsWhereStored(cfg.file,f,String(q[f]))?.size)
     ||(!CATEGORY_FIELDS.has(f)&&f!=='tag'));
   if(startIds&&represented){
     const ids=[...startIds].sort((a,b)=>a-b);
     const page=pagination(q,ids.length);
     const want=ids.slice(page.offset,page.offset+page.perPage);
     const map=loadRows(cfg.file,want);
     const slice=want.map(id=>map.get(id)).filter(Boolean);
     prefetchParents(slice);
     return send(res,200,{data:slice.map(r=>enrich(parts[0],r)),pagination:page});
   }
   if(startIds){
     const ids=[...startIds].sort((a,b)=>a-b);
     const map=loadRows(cfg.file,ids);
     filtered=map?ids.map(id=>map.get(id)).filter(Boolean):load(cfg.file);
   }else filtered=load(cfg.file);
 }
 for(const f of cfg.filters){
   if(q[f]===undefined)continue;
   // Round 61: type/status filter params on every table that carries
   // the field (only ports/post-offices had one; universities?type=
   // public was 400, UI ?status= silently showed the unfiltered list).
   // Category filters match like category search (round 60): exact
   // BN/EN label, raw enum or short alias, case/spelling folded --
   // never substring (সরকারি must not pull in বেসরকারি). This also
   // fixes ports?type=সমুদ্রবন্দর (was 0) and post-offices?type=edbo.
   if(parts[0]==='tourist-places'&&f==='branch'){
     filtered=filtered.filter(r=>touristType.branchOf(r)===q[f]);
   }else if(parts[0]==='tourist-places'&&f==='type'&&(q[f]==='none'||q[f]==='ধরন নেই'||String(q[f]).toLowerCase()==='no type')){
     filtered=filtered.filter(r=>touristType.groupOf(r.type)==='other');
   }else if(parts[0]==='tourist-places'&&f==='type'&&touristGroupKey(q[f])){
     const g=touristGroupKey(q[f]);
     filtered=filtered.filter(r=>touristType.groupOf(r.type)===g);
   }else if(CATEGORY_FIELDS.has(f)||f==='tag'){
     const term=norm(q[f]),ft=foldTerm(term);
     filtered=filtered.filter(r=>{const v=categoryVals(r,f==='tag'?'tags':f);
       return v.split('\n').includes(term)
         ||(ft&&v.split('\n').map(foldBn).includes(ft));});
   }else filtered=filtered.filter(r=>PARENT_FILTERS.has(f)?matchesParent(r,f,q[f])
     :Array.isArray(r[f])?r[f].map(String).includes(String(q[f])):String(r[f])===String(q[f]));
 }
 filtered=applyRanges(parts[0],filtered,q);
 if(q.q&&norm(q.q)){
   const term=norm(q.q),ft=foldTerm(term);
   const generic=GENERIC_TABLE[foldBn(term)];
   const tokens=queryTokens(term);
   if(generic===parts[0]&&generic!=='villages'){
     // Generic word for this very table: every (otherwise filtered)
     // row belongs, even when its name lacks the generic word.
     // Merged subset words (পাহাড় on tourist-places) keep only
     // their nature_kind/category rows.
     filtered=filtered.filter(r=>genericRowOk(parts[0],r,term));
   }else if(tokens.length>=2){
     const candIds=multiCandidateIds(parts[0],tokens);
     if(candIds)filtered=filtered.filter(r=>candIds.has(r.id));
     filtered=filtered.filter(r=>matchesMulti(parts[0],r,tokens))
       .sort((a,b)=>a.id-b.id);
   }else{
     const candIds=/[\p{L}\p{N}]/u.test(term)?candidateIdSet(parts[0],term,ft):new Set();
     const alias=parts[0]==='rivers'?RIVER_ALIAS[term]:null;
     // Alias rivers are not index candidates for the Latin term, so
     // match the pre-q filtered set for them, not the candidate subset.
     const pool=alias?filtered:(candIds?filtered.filter(r=>candIds.has(r.id)):filtered);
     filtered=pool.filter(r=>(!(candIds&&!candIds.has(r.id))&&matches(r,term,ft,parts[0]))
         ||(alias&&(r.name_bn||'').includes(alias)))
       .sort((a,b)=>a.id-b.id);
   }
 }
 filtered=sortRows(parts[0],filtered,q);
 const page=pagination(q,filtered.length);
 const slice=filtered.slice(page.offset,page.offset+page.perPage);prefetchParents(slice);
 const data=slice.map(r=>enrich(parts[0],r));
 return send(res,200,{data,pagination:page});
};
// For api-server/scripts/build-search-index.js only (not HTTP).
module.exports._load=load;
module.exports._TABLES=TABLES;
module.exports._searchEntry=searchEntry;
module.exports._PLACE_TABLES=PLACE_TABLES;
module.exports._foldBn=foldBn;
module.exports._sortRows=sortRows;
