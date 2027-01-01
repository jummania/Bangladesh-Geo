'use strict';
// Tourist place type (Jumman, 2026-12-29): archaeological sites,
// ancient cities, museums, zamindar houses, rajbaris, memorials and
// mosques were all mixed into the one tourist list with no way to
// filter them. Type is derived ONLY from a keyword in the place's own
// Bengali name (জাদুঘর, জমিদার, মসজিদ, বিহার…) — evidenced, never
// guessed from the description. A name with no type keyword stays
// null (dash in the list); there is no excavation-site type because
// no name evidences one (the single খনন name is a dug pond).
// Stored in data/json+csv too; hydrate re-derives it so a runtime
// bundle from before this field still filters correctly.
const LABELS={
 archaeological_site:['প্রত্নতাত্ত্বিক স্থান','Archaeological site'],
 ancient_city:['প্রাচীন নগরী','Ancient city'],
 fort:['দুর্গ ও কেল্লা','Fort'],
 museum:['জাদুঘর','Museum'],
 zamindar_house:['জমিদারবাড়ি','Zamindar house'],
 rajbari:['রাজবাড়ি','Rajbari'],
 memorial:['স্মৃতিসৌধ','Memorial'],
 sculpture:['ভাস্কর্য','Sculpture'],
 mosque:['মসজিদ','Mosque'],
 temple:['মন্দির','Temple'],
 church:['গির্জা ও প্যাগোডা','Church & pagoda'],
 shrine:['মাজার ও সমাধি','Shrine & tomb'],
 monastery:['মঠ ও আশ্রম','Monastery & ashram'],
 house:['বাড়ি ও ভবন','House & building'],
 education:['শিক্ষাপ্রতিষ্ঠান','Educational institution'],
 beach:['সমুদ্র সৈকত','Sea beach'],
 waterfall:['ঝরনা','Waterfall'],
 hill:['পাহাড় ও ভ্যালি','Hill & valley'],
 cave:['গুহা ও সুড়ঙ্গ','Cave & tunnel'],
 forest:['বন ও অভয়ারণ্য','Forest & sanctuary'],
 tea_garden:['চা বাগান','Tea garden'],
 park:['পার্ক ও উদ্যান','Park & garden'],
 zoo:['চিড়িয়াখানা','Zoo'],
 resort:['রিসোর্ট ও হোটেল','Resort & hotel'],
 lake:['লেক, দীঘি ও পুকুর','Lake & pond'],
 haor_bil:['হাওর ও বিল','Haor & bil'],
 river:['নদী ও খাল','River & canal'],
 island:['দ্বীপ ও চর','Island & char'],
 bridge:['সেতু ও বাঁধ','Bridge & dam'],
 ghat:['ঘাট','Ghat'],
 market:['হাটবাজার','Market'],
 village:['গ্রাম ও পল্লী','Village'],
 fair:['মেলা','Fair'],
 theatre:['থিয়েটার','Theatre'],
 stadium:['স্টেডিয়াম ও মাঠ','Stadium & field'],
 tree:['গাছ','Tree'],
 transport:['বন্দর ও স্টেশন','Port & station'],
};
// Filter-chip order: the heritage types Jumman named first, then the
// rest by size. Chips render only types with rows.
const ORDER=['archaeological_site','ancient_city','fort','museum',
 'zamindar_house','rajbari','memorial','mosque','temple','shrine',
 'monastery','church','sculpture','house','education','beach',
 'waterfall','hill','cave','forest','tea_garden','park','zoo',
 'resort','lake','haor_bil','river','island','bridge','ghat',
 'market','village','fair','theatre','stadium','tree','transport'];
// Merged filter groups (Jumman, 2026-12-29, plain226): 38 type
// chips made the filter list longer than the table and spoiled the
// UI. The ধরন filter is now a select dropdown of these merged
// groups; the small types (গুহা, মেলা, থিয়েটার, স্টেডিয়াম, গাছ)
// sit in অন্যান্য, and rows whose name evidences no type (561) get
// ধরন নেই so every row is reachable. The stored/column type stays
// the fine type above — only the filter merges — and an old
// ?type=memorial link still filters that one type.
const GROUPS=[
 ['archaeological','প্রত্নতাত্ত্বিক স্থান ও প্রাচীন নগরী','Archaeological site & ancient city',['archaeological_site','ancient_city']],
 ['fort','দুর্গ ও কেল্লা','Fort',['fort']],
 ['museum','জাদুঘর','Museum',['museum']],
 ['zamindar_rajbari','জমিদারবাড়ি ও রাজবাড়ি','Zamindar house & rajbari',['zamindar_house','rajbari']],
 ['memorial_sculpture','স্মৃতিসৌধ ও ভাস্কর্য','Memorial & sculpture',['memorial','sculpture']],
 ['mosque','মসজিদ','Mosque',['mosque']],
 ['temple','মন্দির','Temple',['temple']],
 ['shrine','মাজার ও সমাধি','Shrine & tomb',['shrine']],
 ['monastery_church','মঠ, আশ্রম, গির্জা ও প্যাগোডা','Monastery, church & pagoda',['monastery','church']],
 ['house','বাড়ি ও ভবন','House & building',['house']],
 ['education','শিক্ষাপ্রতিষ্ঠান','Educational institution',['education']],
 ['beach','সমুদ্র সৈকত','Sea beach',['beach']],
 ['waterfall_hill','ঝরনা ও পাহাড়','Waterfall & hill',['waterfall','hill']],
 ['forest_tea','বন ও চা বাগান','Forest & tea garden',['forest','tea_garden']],
 ['park_zoo','পার্ক, উদ্যান ও চিড়িয়াখানা','Park & zoo',['park','zoo']],
 ['resort','রিসোর্ট ও হোটেল','Resort & hotel',['resort']],
 ['lake_river','লেক, হাওর, বিল ও নদী','Lake, haor, bil & river',['lake','haor_bil','river']],
 ['island','দ্বীপ ও চর','Island & char',['island']],
 ['bridge_ghat_transport','সেতু, ঘাট, বন্দর ও স্টেশন','Bridge, ghat, port & station',['bridge','ghat','transport']],
 ['market_village','হাটবাজার ও গ্রাম','Market & village',['market','village']],
 ['other','অন্যান্য','Other',['cave','fair','theatre','stadium','tree']],
];
const GROUP_OF={};
for(const [key,,,types] of GROUPS)for(const t of types)GROUP_OF[t]=key;
const groupOf=type=>type?GROUP_OF[type]||'other':'other';
// Branch tree (Jumman, 2027-01-01): main branch -> sub type/tag.
// Every row belongs to exactly one branch by its fine type; untyped
// rows are অন্যান্য (no ধরন নেই). Tags overlap, so they are sub-filters
// inside their branch, never a second branch membership.
const BRANCHES=[
 ['nature','প্রকৃতি','Nature',['beach','waterfall','hill','cave','forest','tea_garden','lake','haor_bil','river','island','tree'],['hills','waterfalls','forests_national_parks','natural_lake','dighi','pond','reservoir']],
 ['heritage','ঐতিহ্য','Heritage',['archaeological_site','ancient_city','fort','museum','zamindar_house','rajbari','memorial','sculpture','house'],['heritage_structure','historic_fort','archaeological_museum','liberation_war_memorial']],
 ['religious','ধর্মীয়','Religious',['mosque','temple','shrine','monastery','church'],['pilgrimage_site']],
 ['recreation','বিনোদন','Recreation',['park','zoo','resort','fair','theatre','stadium'],['cultural_centre']],
 ['local','স্থানীয় জীবন','Local life',['education','bridge','ghat','market','village','transport'],[]],
 ['other','অন্যান্য','Other',[],[]],
];
const BRANCH_OF={};
for(const [key,,,types] of BRANCHES)for(const t of types)BRANCH_OF[t]=key;
const branchOf=row=>row&&row.type?BRANCH_OF[row.type]||'other':'other';
const branchOfTag=tag=>{const b=BRANCHES.find(x=>x[4].includes(tag));return b?b[0]:null;};
// Keyword match: at the start, after a space/comma, or ending the
// name (মুন্সিবাড়ী, লালদীঘি, সোনারচর) — never buried mid-word, so
// আলেকজান্ডার is not a লেক and রামঠাকুর is not a মঠ.
function has(name,kw){
 let i=name.indexOf(kw);
 while(i>=0){
  const before=i===0?' ':name[i-1];
  if(before===' '||before===','||i+kw.length===name.length)return true;
  i=name.indexOf(kw,i+1);
 }
 return false;
}
const any=(name,kws)=>kws.some(k=>has(name,k));
// Token-only keywords: গড়াই নদী is not a গড়, চট্টগ্রাম is not a
// গ্রাম, কক্সবাজার is not a বাজার, খালিশপুর is not a খাল.
const TOKEN_ONLY=new Set(['গড়','ভিটা','দুর্গ','জঙ্গল','বাজার','খাল','গ্রাম','কুণ্ড','কূপ']);
// কুণ্ড/কূপ token-only (plain207): সীতাকুণ্ড is a place suffix, not a
// pond — কুমিরা ঘাট, সীতাকুণ্ড was type lake, now ghat.
const hasToken=(name,kw)=>new RegExp('(^|[ ,\\-])'+kw+'($|[ ,)\\-])').test(name);
const match=(name,kws)=>kws.some(k=>TOKEN_ONLY.has(k)?hasToken(name,k):has(name,k));
// Ordered specific-first: জমিদারবাড়ি before বাড়ি, চা বাগান before
// বাগান, সাফারি পার্ক (zoo) before পার্ক, ঈদগাহ ময়দান (mosque)
// before ময়দান, বিশ্ববিদ্যালয় before খাল (নোয়াখালী…বিশ্ববিদ্যালয়).
const RULES=[
 ['museum',['জাদুঘর','যাদুঘর','মিউজিয়াম','সংগ্রহশালা']],
 ['zamindar_house',['জমিদার']],
 ['rajbari',['রাজবাড়ি','রাজবাড়ী','রাজবাড়ি','রাজবাড়ী','রাজপ্রাসাদ']],
 ['memorial',['স্মৃতিসৌধ','শহীদ মিনার','স্মৃতিস্তম্ভ','স্মৃতি ফলক','স্মৃতিকেন্দ্র','বধ্যভূমি']],
 ['ancient_city',['প্রাচীন নগরী','দুর্গ নগরী','রাজধানী নগরী','পানাম নগর','মহাস্থানগড়','উয়ারী-বটেশ্বর','উয়ারী বটেশ্বর']],
 ['archaeological_site',['প্রত্নতাত্ত্বিক','প্রত্ন','পুরাকীর্তি','ধ্বংসাবশেষ','ঢিবি','বিহার','ধাপ','ভিটা','স্তূপ','মুড়া','গড়']],
 ['resort',['রিসোর্ট','হোটেল','মোটেল']],
 ['mosque',['মসজিদ','ঈদগাহ','ঈদ্গাহ']],
 ['temple',['মন্দির','দেউল','আখড়া','ধাম','কালীবাড়ি']],
 ['church',['গির্জা','চার্চ','প্যাগোডা','গুরুদুয়ারা']],
 ['monastery',['মঠ','আশ্রম','সেবাশ্রম']],
 // Shrine before fort: কেল্লা শহীদ মাজার is a shrine, not a fort
 // (plain206, found while adding the historic-fort tag).
 ['shrine',['মাজার','দরগা','দরগাহ','সমাধি','রওজা','কবর','সিমেট্রি','দরবার শরীফ']],
 ['fort',['দুর্গ','কেল্লা']],
 ['sculpture',['ভাস্কর্য']],
 ['beach',['সমুদ্র সৈকত','সৈকত','বীচ','সমুদ্রতীর']],
 ['waterfall',['ঝর্ণা','ঝর্না','ঝরনা','জলপ্রপাত']],
 ['cave',['গুহা','সুড়ঙ্গ']],
 ['tea_garden',['চা বাগান','চা-বাগান']],
 ['zoo',['চিড়িয়াখানা','সাফারি পার্ক']],
 ['education',['বিশ্ববিদ্যালয়','কলেজ','স্কুল','মাদ্রাসা','একাডেমী','গ্রন্থাগার','গবেষণা']],
 ['park',['ইকোপার্ক','ইকো পার্ক','পার্ক','উদ্যান','গার্ডেন','বাগান','পিকনিক স্পট']],
 ['lake',['লেক','হ্রদ','দীঘি','দিঘী','পুকুর','জলাশয়','সরোবর','বাওড়','কুণ্ড','কূপ']],
 ['haor_bil',['হাওর','বিল']],
 ['hill',['পাহাড়','টিলা','পর্বত','শৃঙ্গ','হিল','ভ্যালি','ট্রেইল','গিরিপথ','ভিউ পয়েন্ট']],
 ['forest',['অভয়ারণ্য','বনাঞ্চল','জঙ্গল','সুন্দরবন','মায়াবন']],
 ['bridge',['সেতু','ব্রিজ','ব্যারেজ','বাঁধ']],
 ['island',['দ্বীপ','আইল্যান্ড','চর']],
 ['transport',['বন্দর','স্টেশন','বিমানবন্দর']],
 ['river',['নদী','খাল','মোহনা']],
 ['ghat',['ঘাট']],
 ['market',['বাজার','হাট']],
 ['house',['বাড়ি','বাড়ী','বাড়ি','ভবন','প্রাসাদ','কুঠি','কুঠির','বাংলো','দালান','হল','হাউস','হাউজ','মঞ্জিল','কাটরা','কাটারা']],
 ['village',['গ্রাম','পল্লী']],
 ['fair',['মেলা']],
 ['theatre',['থিয়েটার','নভোথিয়েটার']],
 ['stadium',['স্টেডিয়াম','ময়দান','খেলার মাঠ']],
 ['tree',['বটগাছ','আমগাছ','গাছ']],
];
function classify(nameBn){
 const name=String(nameBn||'').trim();
 if(!name)return null;
 for(const [type,kws] of RULES)if(match(name,kws))return type;
 // বন alone only as its own word (আদমপুর বন, মিয়াওয়াকি বন) — the
 // ending rule would make every ভবন/বন্দর a forest.
 if(/(^| )বন($|,| )/.test(name))return 'forest';
 return null;
}
// Special tags (Jumman, 2026-12-29, plain206): the six categories he
// named next — মুক্তিযুদ্ধের স্মৃতিস্তম্ভ, ঐতিহাসিক দুর্গ, প্রত্নতাত্ত্বিক
// জাদুঘর, ঐতিহ্যবাহী স্থাপনা, ধর্মীয় তীর্থস্থান, সাংস্কৃতিক কেন্দ্র.
// They overlap the single type (a museum can also be archaeological),
// so they are a tags array, filter ?tag=. Evidence only, from the
// name, the type, or an explicit phrase in the description — never
// guessed: a শহীদ মিনার (language movement) is not a liberation-war
// memorial, and the 451 religious places are not all called
// pilgrimage sites; only rows whose own text says তীর্থ get that tag.
const TAG_LABELS={
 hills:['পাহাড়সমূহ','Hills'],
 waterfalls:['ঝরনাসমূহ','Waterfalls'],
 liberation_war_memorial:['মুক্তিযুদ্ধের স্মৃতিস্তম্ভ','Liberation War memorial'],
 historic_fort:['ঐতিহাসিক দুর্গ','Historic fort'],
 archaeological_museum:['প্রত্নতাত্ত্বিক জাদুঘর','Archaeological museum'],
 heritage_structure:['ঐতিহ্যবাহী স্থাপনা','Heritage structure'],
 pilgrimage_site:['ধর্মীয় তীর্থস্থান','Religious pilgrimage site'],
 cultural_centre:['সাংস্কৃতিক কেন্দ্র','Cultural centre'],
 forests_national_parks:['বন ও জাতীয় উদ্যানসমূহ','Forests & national parks'],
 natural_lake:['হ্রদ','Lake'],
 dighi:['দীঘি','Dighi'],
 pond:['পুকুর ও জলাশয়','Pond & waterbody'],
 reservoir:['জলাধার','Reservoir'],
};
const NATURE_ORDER=['hills','waterfalls'];
const TAG_ORDER=['liberation_war_memorial','historic_fort',
 'archaeological_museum','heritage_structure','pilgrimage_site',
 'cultural_centre','forests_national_parks'];
// Water tags (Jumman, 2026-12-29, plain207): হ্রদ, জলাধার and the
// forest types were asked after the six special tags. The lake type
// mixes lakes, dighis and ponds (96 rows), so these tags split it by
// the name keyword; reservoir overlaps and needs description
// evidence. Rendered as their own জল chips line, same ?tag= filter.
const WATER_ORDER=['natural_lake','dighi','pond','reservoir'];
const HERITAGE_TYPES=new Set(['archaeological_site','ancient_city',
 'fort','zamindar_house','rajbari']);
const STRUCTURE_TYPES=new Set(['house','mosque','temple','shrine',
 'monastery','church','museum','memorial','bridge','ghat','education']);
function classifyTags(row,type){
 const name=String(row.name_bn||''),desc=String(row.description||'');
 const text=name+' '+desc,tags=[];
 // Only hills/waterfalls are merged into tourist places; they keep
 // their identity in nature_kind, plural tag = old list filter.
 // Rivers/haors/bils/islands/chars are their own tables again.
 if(row.nature_kind==='hill'||row.nature_kind==='waterfall')
   tags.push(row.nature_kind+'s');
 // Memorial/sculpture (or a named স্তম্ভ/স্মৃতি কমপ্লেক্স) whose own
 // text ties it to 1971: মুক্তিযুদ্ধ, বধ্যভূমি, গণকবর, বীরশ্রেষ্ঠ…
 const memorialLike=type==='memorial'||type==='sculpture'
  ||/স্তম্ভ|অপরাজেয় বাংলা|স্মৃতি কমপ্লেক্স|স্বাধীনতা কমপ্লেক্স|মুক্তিযুদ্ধ.*স্মৃতি|বীরশ্রেষ্ঠ.*কমপ্লেক্স/.test(name);
 if(memorialLike&&/মুক্তিযুদ্ধ|মুক্তিযোদ্ধা|বধ্যভূমি|বদ্যভূমি|গণকবর|বীরশ্রেষ্ঠ|বুদ্ধিজীব|জাতীয় স্মৃতিসৌধ|মুজিবনগর|অপরাজেয় বাংলা|একাত্তর|১৯৭১|৭১-এর|স্বাধীনতা সংগ্রাম|স্বাধীনতা যুদ্ধ|স্বাধীন বাংলা বেতার|রাজারবাগ শহীদ|স্বাধীনতাস্তম্ভ|বিজয় স্তম্ভ|স্বোপার্জিত স্বাধীনতা/.test(text))
  tags.push('liberation_war_memorial');
 if(type==='fort')tags.push('historic_fort');
 // Museum whose name says প্রত্ন, or whose description says its
 // collection is archaeological (প্রত্নতাত্ত্বিক … সংগ্রহশালা/সংগ্রহ,
 // প্রত্ন সংগ্রহ, প্রত্নতত্ত্ব অধিদপ্তরের তত্ত্বাবধান). A historic house
 // called a প্রত্নতাত্ত্বিক নিদর্শন does not qualify.
 if(type==='museum'&&(name.includes('প্রত্ন')
  ||/প্রত্নতাত্ত্বিক[^।]{0,45}(জাদুঘর|সংগ্রহশালা|সংগ্রহ)|প্রত্ন সংগ্রহ|প্রত্নতত্ত্ব অধিদপ্তর|প্রত্নতত্ত অধিদপ্তর/.test(desc)))
  tags.push('archaeological_museum');
 // Heritage structure: a heritage type by name, or another structure
 // type whose own text calls it ঐতিহ্যবাহী/ঐতিহাসিক. Lakes, parks
 // and markets with ঐতিহাসিক in the text are not structures.
 // ঐতিহ্যবাহী ইউনিয়ন / ঐতিহাসিক সন্দ্বীপ দ্বীপ: the adjective
 // modifies the union/island, not the ghat (plain207).
 if(HERITAGE_TYPES.has(type)
  ||(STRUCTURE_TYPES.has(type)
   &&/ঐতিহ্যবাহী|ঐতিহাসিক/.test(text.replace(/ঐতিহ্যবাহী ইউনি\S*|ঐতিহাসিক সন্দ্বীপ দ্বীপ/g,''))))
  tags.push('heritage_structure');
 // Pilgrimage: তীর্থ in the name, or তীর্থস্থান/তীর্থ স্থান/পুণ্য তীর্থ
 // in the description (জাতীয় তীর্থস্থান alone is metaphor, excluded;
 // a generic তীর্থযাত্রী mention does not qualify).
 if(name.includes('তীর্থ')
  ||(/তীর্থস্থান|তীর্থ স্থান|পুণ্য তীর্থ/.test(desc)
   &&desc.replace(/জাতীয় তীর্থস্থান/g,'').match(/তীর্থস্থান|তীর্থ স্থান|পুণ্য তীর্থ/)))
  tags.push('pilgrimage_site');
 // Cultural centre: named as one (শিল্পকলা, কালচারাল একাডেমী,
 // সাংস্কৃতিক, নজরুল/বাংলা/শিশু একাডেমী, মঞ্চ, টাউন হল…). নভোথিয়েটার
 // (planetarium) and military/ansar academies do not qualify.
 if(type!=='sculpture'&&/শিল্পকলা|কালচারাল একাডেমী|সাংস্কৃতিক|সংস্কৃতি যাদুঘর|নজরুল একাডেমী|নজরুল স্মৃতি কেন্দ্র|বাংলা একাডেমী|শিশু একাডেমী|মহিলা সমিতি মঞ্চ|মুক্তমঞ্চ|পরিমল থিয়েটার|ওসমানী স্মৃতি মিলনায়তন|জেএম সেন হল|টাউন হল|নর্থব্রুক হল/.test(name))
  tags.push('cultural_centre');
 // Water split of the lake type, by name keyword only: লেক/হ্রদ in
 // the name is a lake — except লেক ভিউ আইল্যান্ড (an island in
 // Kaptai Lake), নরসুন্দা লেকসিটি (riverfront) and বার্গি লেক
 // ভ্যালি (a valley), which stay untagged; দীঘি/দিঘী is a dighi;
 // পুকুর/সরোবর/বাওড়/কুণ্ড/কূপ a pond or waterbody.
 if(type==='lake'){
  if(/লেক|হ্রদ/.test(name)&&!/লেক ভিউ|লেকসিটি|লেক ভ্যালি/.test(name))
   tags.push('natural_lake');
  else if(/দীঘি|দিঘী/.test(name))tags.push('dighi');
  else if(/পুকুর|সরোবর|বাওড়|কুণ্ড|কূপ|জলাশয়/.test(name))
   tags.push('pond');
  // Reservoir: only where the row's own description evidences
  // artificial storage — কৃত্রিম হ্রদ/লেক (কাপ্তাই, মহামায়া, ফয়েজ,
  // প্রান্তিক), জলাধার (মাইজদী দীঘি), or a lake that is an
  // irrigation project (বাওয়াছড়া). Dug dighis in general and
  // lakes with no such text (ভাটিয়ারী) are NOT called reservoirs.
  if(/কৃত্রিম হ্রদ|কৃত্রিম লেক|জলাধার|সেচ প্রকল্প/.test(desc))
   tags.push('reservoir');
 }
 // Forests & national parks (plain268): former forests table merged
 // into tourist places; forest_type carries the old type, and rows
 // already typed forest by name belong to the same filter.
 if(row.forest_type||type==='forest')tags.push('forests_national_parks');
 return tags;
}
module.exports={LABELS,ORDER,GROUPS,groupOf,BRANCHES,branchOf,branchOfTag,classify,TAG_LABELS,TAG_ORDER,NATURE_ORDER,WATER_ORDER,classifyTags};
