/* Bangladesh Geo UI — API base (change here if the API domain changes) */
const API_BASE = "/api";
// Unified display, both languages: the server-rendered detail/list/search/
// home section is the main content with JS on too — exactly what JS-off
// shows, same layout and text structure, only the language differs.
let prerenderEl = document.querySelector(".seo-prerender:not(.sources-page)");
let unifiedMode = !!prerenderEl;
// Stored English preference on a Bengali URL: reload once with ?lang=en so
// shell and server content are the same language (never a mixed UI).
if (unifiedMode && !new URLSearchParams(location.search).get("lang")
    && localStorage.getItem("geo-lang") === "en") {
  const u = new URL(location.href); u.searchParams.set("lang", "en");
  location.replace(u.pathname + u.search);
}
function exitUnified(){
  unifiedMode = false;
  document.querySelectorAll("main .seo-prerender").forEach(el => el.remove());
  prerenderEl = null;
}
const REPO_URL = "https://github.com/jummania/Bangladesh-Geo";
const PAGE = 10; // matches API default perPage (min 5, max 100)

const I18N = {
  bn: { title:"বাংলাদেশ জিও", browse:"বিভাগ",adminGroup:"প্রশাসন",natureGroup:"প্রকৃতি ও জল",placesGroup:"জায়গা ও সেবা",analysisTab:"বিশ্লেষণ",specialTab:"বিশেষ ইউনিট", city:"সিটি কর্পোরেশন", municipality:"পৌরসভা", massgraves:"বধ্যভূমি ও গণকবর", postcodesTab:"পোস্ট অফিস ও পোস্টকোড", thanasTab:"থানা", postOfficesTab:"পোস্ট অফিস", touristTab:"ভ্রমণের জায়গা", riversTab:"নদী", haorsTab:"হাওর", bilsTab:"বিল", islandsTab:"দ্বীপ", charsTab:"চর", hillsTab:"পাহাড়", waterfallsTab:"ঝরনা", forestsTab:"বন ও জাতীয় উদ্যান", railwayStationsTab:"রেলস্টেশন", airportsTab:"বিমানবন্দর", portsTab:"নদী-বন্দর", universitiesTab:"বিশ্ববিদ্যালয়", touristTitle:"ভ্রমণের জায়গা", thanasTitle:"থানা (পুলিশ স্টেশন)", postcodesTitle:"পোস্টকোড", postcodePh:"পোস্ট অফিস, উপজেলা বা কোড খুঁজুন… যেমন: 1000",
    eyebrow:"উন্মুক্ত তথ্য · Open Data", heroTitle:"বাংলাদেশের প্রতিটি গ্রাম, এক জায়গায়",
    heroSub:"বিভাগ থেকে গ্রাম পর্যন্ত — জনসংখ্যা, খানা, অবস্থানসহ সম্পূর্ণ প্রশাসনিক তথ্য। আরও আছে প্রকৃতি ও ভ্রমণ।",
    searchPh:"গ্রাম, ইউনিয়ন, উপজেলা খুঁজুন… যেমন: তালশহর", search:"খুঁজুন", try:"চেষ্টা করুন:",
    filterPh:"এই তালিকায় খুঁজুন…", loadMore:"আরো দেখুন", prev:"পূর্ববর্তী", next:"পরবর্তী", page:"পৃষ্ঠা", massgravesTitle:"বধ্যভূমি ও গণকবর",
    footer:"তথ্যসূত্র", lastUpdated:"সর্বশেষ হালনাগাদ: ২৭ ডিসেম্বর ২০২৬",
    cityAreas:"সিটি এলাকা", muniAreas:"পৌরসভা এলাকা",
    footMission:"বিভাগ থেকে গ্রাম পর্যন্ত বাংলাদেশের প্রশাসনিক কাঠামো, সঙ্গে নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস, রেলস্টেশন ও বিশ্ববিদ্যালয় — relational কাঠামোতে, প্রতিটি জায়গা তার parent জায়গার সঙ্গে যুক্ত। যা আমাদের কাছে তালিকাভুক্ত আছে তাই দেখানো হয়েছে; অনিশ্চিত কোনো তথ্য অনুমান করে বসানো হয় নি।",
    footQuick:"দ্রুত লিংক", footHome:"হোম", footSitemap:"সাইটম্যাপ", footLists:"তালিকা",
    footTrust:"বিশ্বাস ও আইনি তথ্য", footPrivacy:"গোপনীয়তা নীতি", footTerms:"ব্যবহারের শর্তাবলি",
    footDisclaimer:"দাবিত্যাগ", footEditorial:"সম্পাদকীয় ও যাচাই নীতি",
    footContact:"যোগাযোগ", footIssues:"ভুল জানান (GitHub Issues)",
    footCopyright:"© ২০২৬ Bangladesh Geo — Sharif Uddin Jumman (Jummania)। সর্বস্বত্ব সংরক্ষিত।",
    footLicence:"তথ্য CC BY 4.0 (credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/) · code Apache 2.0",
    divisions:"বিভাগ", districts:"জেলা", upazilas:"উপজেলা", unions:"ইউনিয়ন", villages:"গ্রাম",
    "city-corporations":"সিটি কর্পোরেশন", "city-areas":"সিটি এলাকা", municipalities:"পৌরসভা",
    "municipality-areas":"পৌর এলাকা", "special-units":"বিশেষ ইউনিট", "mass-graves":"বধ্যভূমি ও গণকবর", postcodes:"পোস্টকোড", thanas:"থানা", "post-offices":"পোস্ট অফিস", "tourist-places":"ভ্রমণের জায়গা", rivers:"নদী", haors:"হাওর", bils:"বিল", islands:"দ্বীপ", chars:"চর", hills:"পাহাড়", waterfalls:"ঝরনা", forests:"বন ও জাতীয় উদ্যান", "railway-stations":"রেলস্টেশন", airports:"বিমানবন্দর", ports:"নদী-বন্দর", universities:"বিশ্ববিদ্যালয়",
    population:"জনসংখ্যা", households:"খানা", male:"পুরুষ", female:"নারী", hijra:"হিজড়া",
    formed:"গঠিত", formedYear:"গঠিত বছর", bbs:"BBS কোড", location:"অবস্থান", map:"মানচিত্রে দেখুন", osm:"OpenStreetMap",
    results:"ফলাফল", total:"মোট", showing:"দেখানো হচ্ছে", loading:"লোড হচ্ছে…",
    none:"কিছু পাওয়া যায়নি।", error:"তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    open:"খুলুন →", detail:"বিস্তারিত →", ward:"ওয়ার্ড", thana:"থানা", mauza:"মৌজা",
    source:"উৎস", website:"ওয়েবসাইট", govSite:"এই ইউনিয়নের গভার্নমেন্ট সাইট", allDivisions:"সব বিভাগ", allCity:"সব সিটি কর্পোরেশন",
    allMuni:"সব পৌরসভা", areas:"এলাকা", searchFor:"খোঁজা হয়েছে", parentChain:"প্যারেন্ট চেইন", details:"তথ্য", mapTitle:"মানচিত্র", approxMap:"নিজস্ব স্থানাঙ্ক নেই — প্যারেন্ট এলাকার আনুমানিক অবস্থান", noLocation:"স্থানাঙ্ক পাওয়া যায়নি", division:"বিভাগ", district:"জেলা", upazila:"উপজেলা", union:"ইউনিয়ন", village:"গ্রাম", cityCorporation:"সিটি কর্পোরেশন", cityArea:"সিটি এলাকা", municipality:"পৌরসভা", municipalityArea:"পৌর এলাকা", specialUnit:"বিশেষ ইউনিট", massGrave:"বধ্যভূমি ও গণকবর", river:"নদী", haor:"হাওর", bil:"বিল", island:"দ্বীপ", char:"চর", hill:"পাহাড়", waterfall:"ঝরনা", forest:"বন ও জাতীয় উদ্যান", railwayStation:"রেলস্টেশন", airport:"বিমানবন্দর", port:"নদী-বন্দর", university:"বিশ্ববিদ্যালয়", establishedYear:"প্রতিষ্ঠিত", touristPlace:"ভ্রমণের জায়গা", postcode:"পোস্টকোড", postOffice:"পোস্ট অফিস", status:"অবস্থা", id:"আইডি", type:"ধরন", date:"তারিখ", dag:"দাগ নং", khatian:"খতিয়ান নং", coordinates:"স্থানাঙ্ক", name:"নাম", info:"তথ্য", lengthKm:"দৈর্ঘ্য (কিমি)", parentRiver:"মূল নদী", flowingUpazilas:"প্রবাহিত উপজেলা", areaHa:"আয়তন (হেক্টর)", heightM:"উচ্চতা (মিটার)", sourceMouth:"উৎস মুখ", outfallMouth:"পতিত মুখ" },
  en: { title:"Bangladesh Geo", browse:"Division",adminGroup:"Administration",natureGroup:"Nature & Water",placesGroup:"Places & Services",analysisTab:"Analysis",specialTab:"Special Unit", city:"City Corporation", municipality:"Municipality", massgraves:"Killing Field & Mass Grave", postcodesTab:"Post Office & Postcode", thanasTab:"Thana", postOfficesTab:"Post Office", touristTab:"Tourist Place", riversTab:"Rivers", haorsTab:"Haors", bilsTab:"Bils", islandsTab:"Islands", charsTab:"Chars", hillsTab:"Hills", waterfallsTab:"Waterfalls", forestsTab:"Forests & National Parks", railwayStationsTab:"Railway Stations", airportsTab:"Airports", portsTab:"River Ports", universitiesTab:"Universities", touristTitle:"Tourist Places", thanasTitle:"Thana (Police Station)", postcodesTitle:"Postcode", postcodePh:"Search post office, upazila or code… e.g. 1000",
    eyebrow:"Open Data · উন্মুক্ত তথ্য", heroTitle:"Every village of Bangladesh, in one place",
    heroSub:"From division to village — complete administrative information with population, households and location. Plus nature and travel.",
    searchPh:"Search village, union, upazila… e.g. Talshahar", search:"Search", try:"Try:",
    filterPh:"Search this list…", loadMore:"Load more", prev:"Previous", next:"Next", page:"Page", massgravesTitle:"Killing Fields & Mass Graves",
    footer:"Sources", lastUpdated:"Last updated: 27 December 2026",
    cityAreas:"City Area", muniAreas:"Municipality Area",
    footMission:"The administrative structure of Bangladesh from division to village, plus rivers, haors, tourist places, post offices, railway stations and universities — relational, every place linked to its parent place. What is listed with us is what is shown; no uncertain information has been filled in by guessing.",
    footQuick:"Quick Links", footHome:"Home", footSitemap:"Sitemap", footLists:"Lists",
    footTrust:"Trust & Legal", footPrivacy:"Privacy Policy", footTerms:"Terms of Service",
    footDisclaimer:"Disclaimer", footEditorial:"Editorial & Fact-Checking Policy",
    footContact:"Contact", footIssues:"Report an error (GitHub Issues)",
    footCopyright:"© 2026 Bangladesh Geo — Sharif Uddin Jumman (Jummania). All rights reserved.",
    footLicence:"Data CC BY 4.0 (credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/) · Code Apache 2.0",
    divisions:"Divisions", districts:"Districts", upazilas:"Upazilas", unions:"Unions", villages:"Villages",
    "city-corporations":"City Corporations", "city-areas":"City Areas", municipalities:"Municipalities",
    "municipality-areas":"Municipality Areas", "special-units":"Special Units", "mass-graves":"Killing Fields & Mass Graves", postcodes:"Postcodes", thanas:"Thanas", "post-offices":"Post Offices", "tourist-places":"Tourist Places", rivers:"Rivers", haors:"Haors", bils:"Bils", islands:"Islands", chars:"Chars", hills:"Hills", waterfalls:"Waterfalls", forests:"Forests & National Parks", "railway-stations":"Railway Stations", airports:"Airports", ports:"River Ports", universities:"Universities",
    population:"Population", households:"Households", male:"Male", female:"Female", hijra:"Hijra",
    formed:"Formed", formedYear:"Formed year", bbs:"BBS code", location:"Location", map:"View on map", osm:"OpenStreetMap",
    results:"results", total:"Total", showing:"Showing", loading:"Loading…",
    none:"Nothing found.", error:"Could not load data. Please try again.",
    open:"Open →", detail:"Details →", ward:"Ward", thana:"Thana", mauza:"Mauza",
    source:"Source", website:"Website", govSite:"Government website of this union", allDivisions:"All divisions", allCity:"All city corporations",
    allMuni:"All municipalities", areas:"Areas", searchFor:"Results for", parentChain:"Parent chain", details:"Details", mapTitle:"Map", approxMap:"No own coordinates — approximate parent-area location", noLocation:"Coordinates not available", division:"Division", district:"District", upazila:"Upazila", union:"Union", village:"Village", cityCorporation:"City Corporation", cityArea:"City Area", municipality:"Municipality", municipalityArea:"Municipality Area", specialUnit:"Special Unit", massGrave:"Killing Field & Mass Grave", river:"River", haor:"Haor", bil:"Bil", island:"Island", char:"Char", hill:"Hill", waterfall:"Waterfall", forest:"Forest & National Park", railwayStation:"Railway Station", airport:"Airport", port:"Port", university:"University", establishedYear:"Established", touristPlace:"Tourist Place", postcode:"Postcode", postOffice:"Post Office", status:"Status", id:"ID", type:"Type", date:"Date", dag:"Dag no.", khatian:"Khatian no.", coordinates:"Coordinates", name:"Name", info:"Info", lengthKm:"Length (km)", parentRiver:"Parent River", flowingUpazilas:"Flowing Upazilas", areaHa:"Area (hectares)", heightM:"Height (m)", sourceMouth:"Source mouth", outfallMouth:"Outfall mouth" }
};
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem("geo-lang") || "bn";
let currentTab = "browse", currentSearch = "", detailState = null, applyingURL = false;
const TABLES = ["divisions","districts","upazilas","unions","villages","city-corporations","city-areas","municipalities","municipality-areas","special-units","mass-graves","postcodes","thanas","post-offices","tourist-places","rivers","haors","bils","islands","chars","hills","waterfalls","forests","railway-stations","airports","ports","universities"];
const TAB_TABLE = { browse:"divisions", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages", city:"city-corporations", "city-areas":"city-areas", municipality:"municipalities", "municipality-areas":"municipality-areas", massgraves:"mass-graves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", tourist:"tourist-places", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", hills:"hills", waterfalls:"waterfalls", forests:"forests", "railway-stations":"railway-stations", airports:"airports", ports:"ports", universities:"universities", special:"special-units" };
const TABLE_TAB = { divisions:"browse", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages",
  "city-corporations":"city", "city-areas":"city-areas", municipalities:"municipality", "municipality-areas":"municipality-areas",
  "special-units":"special", "mass-graves":"massgraves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", "tourist-places":"tourist", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", hills:"hills", waterfalls:"waterfalls", forests:"forests", "railway-stations":"railway-stations", airports:"airports", ports:"ports", universities:"universities" };
let routeTable = null, routeId = null, routeParams = {}, routePage = 1, routePerPage = PAGE;
const shown = { browse: PAGE, city: PAGE, municipality: PAGE, massgraves: PAGE, postcodes: PAGE, thanas: PAGE, "post-offices": PAGE, tourist: PAGE, rivers: PAGE, haors: PAGE, bils: PAGE, islands: PAGE, chars: PAGE, hills: PAGE, waterfalls: PAGE, forests: PAGE, "railway-stations": PAGE, airports: PAGE, ports: PAGE, universities: PAGE, special: PAGE };
function routeURL(){
  let path = "/";
  if(currentSearch && !routeTable) path = "/search";
  else if(routeTable) path = "/" + routeTable + (routeId ? "/" + routeId : "");
  const p = new URLSearchParams();
  Object.entries(routeParams).forEach(([k,v])=>{ if(v!==null&&v!=="") p.set(k,v); });
  const q = currentSearch && !routeTable ? currentSearch : activeFilter();
  if(q) p.set("q", q);
  if(routePage > 1) p.set("page", routePage);
  if(routePerPage !== PAGE) p.set("perPage", routePerPage);
  if(lang !== "bn") p.set("lang", lang);
  return path + (p.toString() ? "?" + p : "");
}
function activeFilter(){
  const map = { browse:"browseFilter", city:"cityFilter", municipality:"muniFilter", massgraves:"graveFilter", postcodes:"postcodeFilter", thanas:"thanaFilter", special:"specialFilter" };
  const el = $(map[currentTab]); return el ? el.value.trim() : "";
}
function syncURL(push=true){
  if(applyingURL) return;
  const url = routeURL();
  if(url !== location.pathname + location.search) history[push?"pushState":"replaceState"](null,"",url);
}
function setRoute(table, id=null, params={}, push=true){
  routeTable = table; routeId = id; routeParams = {...params};
  if(table) currentTab = TABLE_TAB[table] || currentTab;
  routePage = 1; routePerPage = PAGE;
  syncURL(push);
}
function pageSizeFor(table){ return routeTable===table ? routePerPage : PAGE; }
function extraParams(table){
  if(routeTable !== table) return {};
  const out = {...routeParams}; delete out.q; return out;
}
const t = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const bnDigits = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const numFmtIn=new Intl.NumberFormat("en-IN"),numFmtUs=new Intl.NumberFormat("en-US");
const num = n => n == null ? "—" : (lang === "bn" ? bnDigits(numFmtIn.format(Number(n))) : numFmtUs.format(Number(n)));
const totalCount = total => `${t("total")} <strong>${num(total)}${lang === "bn" ? "টি" : ""}</strong>`;
const resultsCount = total => lang === "bn"
  ? `${t("total")} <strong>${num(total)}টি</strong> ${t("results")}`
  : `${t("total")} <strong>${num(total)}</strong> ${t("results")}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nameOf = r => lang === "bn" ? (r.name_bn || r.name_en || "—") : (r.name_en || r.name_bn || "—");
const subName = r => lang === "bn" ? (r.name_en || "") : (r.name_bn || "");
const $ = id => document.getElementById(id);
const parentMaps = { divisions: {}, districts: {}, upazilas: {} };
async function loadParentMaps() {
  try {
    const [dv, d, ...upPages] = await Promise.all([
      api("/divisions?perPage=100"), api("/districts?perPage=100"),
      ...[1,2,3,4,5,6].map(pg => api(`/upazilas?perPage=100&page=${pg}`))]);
    dv.data.forEach(r => parentMaps.divisions[r.id] = r);
    d.data.forEach(r => parentMaps.districts[r.id] = r);
    upPages.forEach(u => u.data.forEach(r => parentMaps.upazilas[r.id] = r));
  } catch (e) { /* parent names are decorative */ }
}
const parentName = (map, id) => { const r = parentMaps[map][id]; return r ? nameOf(r) : ""; };

async function api(path) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error("API " + res.status);
  return res.json();
}
function toast(msg) {
  const el = $("toast"); el.textContent = msg; el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 4200);
}
const loadingHTML = () => `<div class="loading"><div class="spinner"></div>${t("loading")}</div>`;

const placeLink = (table, id, label) => id != null && label
  ? `<a class="place-link" href="/${table}/${id}" data-place-table="${table}" data-place-id="${id}">${esc(label)}</a>`
  : esc(label || "");
// Dynamic table columns: no generic "তথ্য" column — each table shows the
// fields it actually has, under their own names (মৌজা, গঠিত বছর, ওয়ার্ড…),
// matching the server-rendered table.
const TYPE_BN = { mass_grave:"গণকবর", killing_field:"বধ্যভূমি", boddhobhumi:"বধ্যভূমি",
  torture_centre:"নির্যাতন কেন্দ্র", genocide_site:"গণহত্যার স্থান",
  forest_range:"বন রেঞ্জ", cantonment:"সেনানিবাস", forest:"বন", national_park:"জাতীয় উদ্যান",
  wildlife_sanctuary:"বন্যপ্রাণী অভয়ারণ্য", ecopark:"ইকোপার্ক", safari_park:"সাফারি পার্ক",
  other:"অন্যান্য", detached_char:"বিচ্ছিন্ন চর", attached_char:"সংলগ্ন চর", sea:"সমুদ্রবন্দর",
  river:"নদীবন্দর", land:"স্থলবন্দর", international:"আন্তর্জাতিক", domestic:"অভ্যন্তরীণ",
  domestic_prior_approval:"অভ্যন্তরীণ (পূর্বানুমতি)", domestic_no_service:"অভ্যন্তরীণ (সেবা নেই)",
  under_construction:"নির্মাণাধীন", railway_station:"রেলস্টেশন", public:"সরকারি",
  private:"বেসরকারি", cbhe:"সিবিএইচই" };
const TYPE_EN = { cbhe:"CBHE", domestic_prior_approval:"Domestic (prior approval)",
  domestic_no_service:"Domestic (no service)", under_construction:"Under construction",
  sea:"Sea port", river:"River port", land:"Land port", railway_station:"Railway station",
  national_park:"National park", wildlife_sanctuary:"Wildlife sanctuary",
  safari_park:"Safari park", forest_range:"Forest range", detached_char:"Detached char",
  attached_char:"Attached char", mass_grave:"Mass grave", killing_field:"Killing field",
  torture_centre:"Torture centre", genocide_site:"Genocide site" };
const typeLabel = r => (lang === "bn"
  ? (r.type_bn || (Array.isArray(r.type) ? r.type.map(x => TYPE_BN[x] || x).join(", ")
     : (TYPE_BN[r.type] || r.type)))
  : (Array.isArray(r.type) ? r.type.map(x => TYPE_EN[x] || x.replace(/_/g, " ")).join(", ")
     : r.type ? (TYPE_EN[r.type] || r.type.replace(/_/g, " "))
     : ({"মেট্রোপলিটন থানা":"Metropolitan thana","নন-মেট্রোপলিটন থানা":"Non-metropolitan thana"}[r.type_bn] || null))) || null;
const textCell = v => { if (Array.isArray(v)) v = v.join(", ");
  if (typeof v === "boolean") v = v ? (lang === "bn" ? "হ্যাঁ" : "Yes") : (lang === "bn" ? "না" : "No");
  if (v && typeof v === "object") v = Object.values(v).filter(x => x != null && typeof x !== "object").join(" · ");
  return v ? esc(v) : null; };
const parentCell = (map, table, id) => id != null && parentName(map, id)
  ? placeLink(table, id, parentName(map, id)) : null;
const namedCell = (table, id, bn, en) => {
  const label = lang === "bn" ? (bn || en) : (en || bn);
  return id != null && label ? placeLink(table, id, label) : null;
};
// এলাকা column only when needed (Jumman, 2026-12-26): no এলাকা where the
// table's own parent columns already cover the smallest parent
// (fixed hierarchy, special-units, postcodes, thanas, post-offices — it
// only repeated the neighbouring value). Where the parent level truly
// varies (tourist-places, mass-graves, railway, airports, ports,
// universities) এলাকা is the ONE dynamic smallest-parent column, with a
// জেলা column beside it — no dash-heavy ইউনিয়ন/থানা/উপজেলা columns.
// Matches page.js.
const NO_AREA = new Set(["divisions", "districts", "upazilas", "unions", "villages",
  "city-corporations", "city-areas", "municipalities", "municipality-areas",
  "special-units", "postcodes", "post-offices", "rivers",
  "haors", "bils", "islands", "chars", "hills", "waterfalls", "forests"]);
const showArea = table => !NO_AREA.has(table);
const nearestParentLabel = table => (lang === "bn" ? "এলাকা" : "Area");
const nearestParentCell = (r, table) => {
  const np = r.nearest_parent;
  if (np) {
    const label = lang === "bn" ? (np.name_bn || np.name_en) : (np.name_en || np.name_bn);
    if (np.id != null) return placeLink(np.table, np.id, label);
    if (Array.isArray(np.ids) && np.ids.length && parentMaps[np.table]) {
      const links = np.ids.map(id => parentCell(np.table, np.table, id)).filter(Boolean);
      if (links.length === np.ids.length) return links.join(", ");
    }
    return textCell(label);
  }
  return parentCell("unions", "unions", r.union_id)
    || parentCell("thanas", "thanas", r.thana_id)
    || parentCell("upazilas", "upazilas", r.upazila_id)
    || parentCell("districts", "districts", r.district_id)
    || parentCell("divisions", "divisions", r.division_id);
};
const junctionUpazilaCol = key => [key, r => (r.upazila_ids || []).map(id => parentCell("upazilas", "upazilas", id)).filter(Boolean).join(", ") || null, "nearest_parent"];
const junctionDistrictCol = ["district", r => (r.district_ids || []).map(id => parentCell("districts", "districts", id)).filter(Boolean).join(", ") || null, "district"];
const formedCol = ["formedYear", r => r.formed_year ? esc(lang === "bn" ? bnDigits(r.formed_year) : r.formed_year) : null, "formed_year"];
const upazilaCol = ["upazila", r => parentCell("upazilas", "upazilas", r.upazila_id) || textCell(r.upazila_en), "upazila"];
const districtCol = ["district", r => parentCell("districts", "districts", r.district_id), "district"];
const divisionCol = ["division", r => parentCell("divisions", "divisions", r.division_id), "division"];
const mauzaCol = ["mauza", r => textCell(r.mauza_en || r.mouza), "mauza"];
const wardCol = ["ward", r => textCell(r.ward), "ward"];
const typeCol = ["type", r => textCell(typeLabel(r)), "type"];
const STATUS_BN = {proposed:"প্রস্তাবিত", closed:"বন্ধ", suspended:"স্থগিত", vanished:"হারিয়ে গেছে (নিমজ্জিত)", existing:"চালু", declared:"ঘোষিত", operational:"চালু", operational_bot:"চালু (BOT)", declared_not_operational:"ঘোষিত, চালু হয়নি", declared_awaiting_activation:"ঘোষিত, চালুর অপেক্ষায়", declared_reconstruction:"ঘোষিত (পুনর্গঠনাধীন)", declared_closed_awaiting_reopening:"ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়", under_construction:"নির্মাণাধীন"};
const STATUS_EN = {operational_bot:"Operational (BOT)", declared_not_operational:"Declared, not operational", declared_awaiting_activation:"Declared, awaiting activation", declared_reconstruction:"Declared (under reconstruction)", declared_closed_awaiting_reopening:"Declared, closed — awaiting reopening", under_construction:"Under construction"};
const statusCol = ["status", r => textCell(r.status ? (lang === "en" ? (STATUS_EN[r.status] || r.status.replace(/_/g, " ")) : (STATUS_BN[r.status] || r.status.replace(/_/g, " "))) : "—"), "status"];
const TABLE_COLS = {
  divisions: [formedCol],
  districts: [divisionCol, formedCol],
  upazilas: [districtCol, formedCol],
  unions: [upazilaCol, districtCol],
  villages: [mauzaCol, ["union", r => namedCell("unions", r.union_id, r.union_bn, r.union_en), "union"], upazilaCol, districtCol],
  "city-corporations": [districtCol, divisionCol, formedCol],
  "city-areas": [wardCol, ["thana", r => namedCell("thanas", r.thana_resolved_id, r.thana_bn, r.thana_en)
    || textCell(lang === "bn" ? (r.thana_bn || r.thana_en) : (r.thana_en || r.thana_bn)), "thana"], mauzaCol,
    ["cityCorporation", r => namedCell("city-corporations", r.city_corporation_id, r.city_corporation_bn, r.city_corporation_en), "city_corporation"]],
  municipalities: [upazilaCol, districtCol],
  "municipality-areas": [wardCol, mauzaCol,
    ["municipality", r => namedCell("municipalities", r.municipality_id, r.municipality_bn, r.municipality_en), "municipality"]],
  "special-units": [typeCol, upazilaCol, districtCol],
  "mass-graves": [typeCol, districtCol],
  postcodes: [["postcode", r => textCell(r.postcode), "postcode"], upazilaCol, districtCol],
  thanas: [typeCol, districtCol],
  "post-offices": [["postcode", r => textCell(r.postcode), "postcode"], typeCol,
    ["thana", r => namedCell("thanas", r.thana_id, r.thana_bn, r.thana_en), "thana"], upazilaCol, districtCol],
  "tourist-places": [districtCol],
  rivers: [["parentRiver", r => namedCell("rivers", r.parent_river_id, r.parent_river_bn, r.parent_river_en), "parent_river"],
    ["flowingUpazilas", r => (r.upazila_ids || []).map(id => parentCell("upazilas", "upazilas", id)).filter(Boolean).join(", ") || null, "nearest_parent"],
    ["lengthKm", r => textCell(r.length_km != null ? bnNum(r.length_km) : "—"), "length_km"], ["sourceMouth", r => textCell(r.source_mouth || "—"), "source_mouth"], ["outfallMouth", r => textCell(r.outfall_mouth || "—"), "outfall_mouth"]],
  haors: [junctionUpazilaCol("flowingUpazilas"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  bils: [junctionUpazilaCol("flowingUpazilas"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  islands: [junctionUpazilaCol("upazila"), junctionDistrictCol],
  chars: [junctionUpazilaCol("upazila"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  hills: [junctionUpazilaCol("upazila"), junctionDistrictCol, ["heightM", r => textCell(r.height_m != null ? bnNum(r.height_m) : "—"), "height_m"]],
  waterfalls: [junctionUpazilaCol("upazila"), junctionDistrictCol],
  forests: [junctionUpazilaCol("upazila"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  "railway-stations": [typeCol],
  airports: [typeCol],
  ports: [typeCol, statusCol],
  universities: [["establishedYear", r => textCell(r.established_year != null ? bnNum(r.established_year) : "—"), "established_year"]],
};
// Tables with no population/households of their own get no such columns.
const NO_POP = new Set(["mass-graves", "postcodes", "thanas", "post-offices", "tourist-places", "rivers", "haors", "bils", "islands", "chars", "hills", "waterfalls", "forests", "railway-stations", "airports", "ports", "universities"]);
function cardHTML(table, r, clickableLabel) {
  const pop = r.population != null ? r.population : r.population_total;
  const hh = r.households != null ? r.households : r.households_total;
  const cols = TABLE_COLS[table] || [];
  return `<tr class="card" tabindex="0" data-table="${table}" data-id="${r.id}">`
    + `<td class="num rownum"></td>`
    + (lang === "bn"
      ? `<td><a href="/${table}/${r.id}">${esc(r.name_bn || "—")}</a></td>`
        + `<td>${esc(r.name_en || "—")}</td>`
      : `<td><a href="/${table}/${r.id}">${esc(r.name_en || "—")}</a></td>`
        + `<td>${esc(r.name_bn || "—")}</td>`)
    + (table === "ports" ? `<td>${(r.rivers || []).map(x => placeLink("rivers", x.id, lang === "bn" ? (x.name_bn || x.name_en) : (x.name_en || x.name_bn))).join(", ") || "—"}</td>` : "")
    + (showArea(table) ? `<td>${nearestParentCell(r, table) || "—"}</td>` : "")
    + (NO_POP.has(table) ? ""
      : `<td class="num">${pop != null ? num(pop) : "—"}</td>`
        + `<td class="num">${hh != null ? num(hh) : "—"}</td>`)
    + cols.map(([, fn]) => `<td>${fn(r) || "—"}</td>`).join("")
    + `</tr>`;
}
// Place names mentioned inside info (card parent, titles, map note) open
// that place's detail; capture phase so the card's own click does not fire.
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest(".place-link");
  if (!a) return;
  e.stopPropagation(); // let the link open that place's detail page
}, true);
const sourceLine = () => lang === "bn"
  ? `<p class="source-line">তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।</p>`
  : `<p class="source-line">Source: Population and Housing Census 2022, Bangladesh Bureau of Statistics (BBS); Bengali names from the BBS geocode list.</p>`;
// Header click sorts via ?sort=&order= URL (server-side, JS on/off same):
// first click ছোট থেকে বড় (asc), again বড় থেকে ছোট (desc).
function sortTh(label, key) {
  const p = new URLSearchParams(location.search);
  const active = p.get("sort") === key;
  const order = p.get("order") === "desc" ? "desc" : "asc";
  const nextOrder = active && order === "asc" ? "desc" : "asc";
  p.set("sort", key); p.set("order", nextOrder); p.delete("page");
  const arrow = active ? (order === "asc" ? " ↑" : " ↓") : " ↕";
  const aria = active ? ` aria-sort="${order === "asc" ? "ascending" : "descending"}"` : "";
  const title = lang === "bn"
    ? (nextOrder === "asc" ? "ছোট থেকে বড় সাজান" : "বড় থেকে ছোট সাজান")
    : (nextOrder === "asc" ? "Sort ascending" : "Sort descending");
  return `<th scope="col"${aria}><a class="sort-link${active ? " active" : ""}" href="${esc(location.pathname + "?" + p)}" title="${title}">${esc(label)}<span aria-hidden="true">${arrow}</span></a></th>`;
}
function tableWrap(rows, withSource=true, start=1, table=null) {
  const cols = TABLE_COLS[table] || [];
  return `<div class="table-wrap"><table class="data-table"><thead><tr>`
    + `<th scope="col">#</th>` + (lang === "bn"
      ? sortTh("নাম (বাংলা)", "name_bn") + sortTh("নাম (English)", "name_en")
      : sortTh("Name (English)", "name_en") + sortTh("Name (Bengali)", "name_bn"))
    + (table === "ports" ? sortTh(t("river"), "river") : "")
    + (showArea(table) ? sortTh(nearestParentLabel(table), "nearest_parent") : "")
    + (NO_POP.has(table) ? "" : sortTh(t("population"), "population") + sortTh(t("households"), "households"))
    + cols.map(([key, , sortKey]) => sortKey ? sortTh(t(key), sortKey) : `<th scope="col">${esc(t(key))}</th>`).join("")
    + `</tr></thead><tbody data-start="${start}">${rows}</tbody></table></div>${withSource ? sourceLine() : ""}`;
}
function fillRowNums(grid) {
  const tb = grid.querySelector("tbody[data-start]");
  if (!tb) return;
  let n = +tb.dataset.start || 1;
  tb.querySelectorAll(".rownum").forEach(td => { td.textContent = num(n++); });
}
function setRows(grid, html, start=1, table=null) {
  grid.innerHTML = html ? tableWrap(html, true, start, table) : `<div class="empty">${t("none")}</div>`;
  fillRowNums(grid);
}
function appendRows(grid, html, table=null) {
  const tb = grid.querySelector("tbody[data-start]");
  if (tb) { tb.insertAdjacentHTML("beforeend", html); fillRowNums(grid); }
  else setRows(grid, html, 1, table);
}
/* ---------- Prev/Next pagination (page/perPage, mirrors API) ---------- */
function pagerHTML(pg) {
  if (!pg || pg.totalPages < 2) return "";
  return `<nav class="pager" aria-label="${t("page")}">
    <button type="button" class="pager-btn" data-pager="prev" ${pg.hasPrevious ? "" : "disabled"}>${t("prev")}</button>
    <span class="pager-info">${t("page")} ${num(pg.currentPage)} / ${num(pg.totalPages)}</span>
    <button type="button" class="pager-btn" data-pager="next" ${pg.hasNext ? "" : "disabled"}>${t("next")}</button>
  </nav>`;
}
function renderPager(anchor, pg, onPage) {
  // anchor = the old Load-more button; pager sits right below the list, replacing it
  if (anchor) anchor.classList.add("hidden");
  let el = anchor && anchor.parentElement.querySelector(":scope > .pager");
  if (!el && anchor) { el = document.createElement("div"); anchor.after(el); }
  if (!el) return;
  el.outerHTML = pagerHTML(pg) || '<div class="pager-empty"></div>';
  const nav = anchor.parentElement.querySelector(":scope > .pager");
  if (!nav) return;
  const prev = nav.querySelector('[data-pager="prev"]'), next = nav.querySelector('[data-pager="next"]');
  if (prev) prev.onclick = () => { if (pg.previousPage) onPage(pg.previousPage); };
  if (next) next.onclick = () => { if (pg.nextPage) onPage(pg.nextPage); };
}
function goPage(table, params, newPage, reload) {
  routeTable = table; routeId = null; routeParams = { ...params };
  currentTab = TABLE_TAB[table] || currentTab;
  routePage = Math.max(1, newPage);
  syncURL();
  reload();
}
function pageMeta(meta, pg) {
  const from = pg.total ? pg.offset + 1 : 0;
  const to = Math.min(pg.offset + pg.perPage, pg.total);
  meta.innerHTML = `${totalCount(pg.total)} · ${t("page")} ${num(pg.currentPage)}/${num(pg.totalPages || 1)} · ${t("showing")} ${num(from)}–${num(to)}`;
}
function listStart(pg) { return pg.offset + 1; }


/* ---------- generic paginated list ---------- */
function makeList({ grid, more, meta, endpoint, table, label, onClick }) {
  const state = { offset: 0, total: 0, q: "", params: {} };
  async function load(reset) {
    if (reset) { state.offset = 0; grid.innerHTML = loadingHTML(); }
    const p = new URLSearchParams({ perPage: PAGE, offset: state.offset, ...state.params });
    if (state.q) p.set("q", state.q);
    try {
      const d = await api(`/${endpoint}?${p}`);
      state.total = d.pagination.total;
      const html = d.data.map(r => cardHTML(table, r, label)).join("");
      if (reset) setRows(grid, html, 1, table);
      else appendRows(grid, html, table);
      state.offset += d.data.length;
      meta.innerHTML = `${totalCount(state.total)} · ${t("showing")} <strong>${num(state.offset)}${lang === "bn" ? "টি" : ""}</strong>`;
      more.classList.toggle("hidden", state.offset >= state.total);
      grid.querySelectorAll(".card").forEach(c => c.onclick = () => onClick(c.dataset.table, +c.dataset.id));
    } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; toast(t("error")); }
  }
  more.onclick = () => load(false);
  return { state, load };
}
const debounce = (fn, ms = 350) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };

/* ---------- browse hierarchy ---------- */
const LEVELS = [
  { table: "divisions", child: "districts", filter: "division_id" },
  { table: "districts", child: "upazilas", filter: "district_id" },
  { table: "upazilas", child: "unions", filter: "upazila_id" },
  { table: "unions", child: "villages", filter: "union_id" },
  { table: "villages", child: null, filter: null }
];
let browseStack = []; // [{level, id, name}]
const browseList = makeList({
  grid: $("browseGrid"), more: $("browseMore"), meta: $("browseMeta"),
  endpoint: "divisions", table: "divisions",
  onClick: (table, id) => browseOpen(table, id)
});
async function browseRender() {
  const depth = browseStack.length;
  const routeDepth = LEVELS.findIndex(l => l.table === routeTable);
  const level = LEVELS[Math.max(depth, routeDepth)];
  // breadcrumb
  let bc = `<button type="button" data-depth="-1" class="${depth === 0 ? "current" : ""}">${t("allDivisions")}</button>`;
  browseStack.forEach((s, i) => {
    bc += `<span class="sep">›</span><button type="button" data-depth="${i}" class="${i === depth - 1 ? "current" : ""}">${esc(s.name)}</button>`;
  });
  $("breadcrumb").innerHTML = bc;
  $("breadcrumb").querySelectorAll("button").forEach(b => b.onclick = () => {
    const d=+b.dataset.depth;
    if(d<0) spaNavigate("/divisions");
    else showDetail(LEVELS[d].table, browseStack[d].id);
  });
  $("browseTitle").innerHTML = depth === 0 ? esc(t(level.table))
    : `${placeLink(LEVELS[depth - 1].table, browseStack[depth - 1].id, browseStack[depth - 1].name)} — ${esc(t(level.table))}`;
  // re-point list endpoint/table/label
  Object.assign(browseList, {});
  browseList.state.params = depth === 0 ? {} : { [LEVELS[depth - 1].filter]: browseStack[depth - 1].id };
  browseList.state.q = $("browseFilter").value.trim();
  // monkey-patch endpoint via closure replacement:
  await loadBrowse(level);
}
async function loadBrowse(level) {
  const grid = $("browseGrid"), more = $("browseMore"), meta = $("browseMeta");
  grid.innerHTML = loadingHTML();
  const curPage = routeTable === level.table ? routePage : 1;
  const p = new URLSearchParams({ page: curPage, perPage: pageSizeFor(level.table), ...extraParams(level.table), ...browseList.state.params });
  const q = $("browseFilter").value.trim(); if (q) p.set("q", q);
  try {
    const d = await api(`/${level.table}?${p}`);
    const html = d.data.map(r => cardHTML(level.table, r, level.child ? t("open") : t("detail"))).join("");
    setRows(grid, html, listStart(d.pagination), level.table);
    pageMeta(meta, d.pagination);
    renderPager(more, d.pagination, np => goPage(level.table, { ...browseList.state.params }, np, () => loadBrowse(level)));
    grid.querySelectorAll(".card").forEach(c => c.onclick = () => browseOpen(c.dataset.table, +c.dataset.id));
  } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
function browseOpen(table, id) { showDetail(table, id); }
$("browseFilter").addEventListener("input", debounce(() => { shown.browse=PAGE; routePage=1; syncURL(false); browseRender(); }));

/* ---------- city / municipality / mass graves ---------- */
function drillList(prefix, parentTable, childTable, filterKey, allLabelKey) {
  const grid = $(prefix + "Grid"), more = $(prefix + "More"), meta = $(prefix + "Meta");
  const filter = $(prefix + "Filter"), title = $(prefix + "Title"), crumb = $(prefix + "Crumb");
  let parent = null;
  async function page(reset) {
    grid.innerHTML = loadingHTML();
    const table = parent ? childTable : parentTable;
    const curPage = routeTable === table ? routePage : 1;
    const p = new URLSearchParams({ page: curPage, perPage: pageSizeFor(table), ...extraParams(table) });
    if (parent) p.set(filterKey, parent.id);
    const q = filter.value.trim(); if (q) p.set("q", q);
    try {
      const d = await api(`/${table}?${p}`);
      const html = d.data.map(r => cardHTML(table, r, parent ? t("detail") : t("open"))).join("");
      setRows(grid, html, listStart(d.pagination), table);
      pageMeta(meta, d.pagination);
      renderPager(more, d.pagination, np => goPage(table, parent ? { [filterKey]: parent.id } : {}, np, () => page(true)));
      grid.querySelectorAll(".card").forEach(c => c.onclick = () => showDetail(table, +c.dataset.id));
    } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
  }
  function render() {
    title.innerHTML = parent ? `${placeLink(parentTable, parent.id, parent.name)} — ${esc(t(childTable))}` : esc(t(parentTable));
    crumb.innerHTML = `<button type="button" class="${parent ? "" : "current"}">${t(allLabelKey)}</button>` +
      (parent ? `<span class="sep">›</span><button type="button" class="current">${esc(parent.name)}</button>` : "");
    crumb.querySelector("button").onclick = () => { parent = null; filter.value = ""; setRoute(parentTable); render(); };
    page(true);
  }
  filter.addEventListener("input", debounce(() => { routePage=1; syncURL(false); page(true); }));
  return { render, get parent(){return parent;}, setParent:(v)=>{parent=v;}, reset: () => { parent = null; render(); } };
}
const cityList = drillList("city", "city-corporations", "city-areas", "city_corporation_id", "allCity");
const muniList = drillList("muni", "municipalities", "municipality-areas", "municipality_id", "allMuni");

async function gravePage(reset) {
  const grid = $("graveGrid");
  grid.innerHTML = loadingHTML();
  const curPage = routeTable === "mass-graves" ? routePage : 1;
  const p = new URLSearchParams({ page: curPage, perPage: pageSizeFor("mass-graves"), ...extraParams("mass-graves") });
  const q = $("graveFilter").value.trim(); if (q) p.set("q", q);
  try {
    const d = await api(`/mass-graves?${p}`);
    const html = d.data.map(r => cardHTML("mass-graves", r)).join("");
    setRows(grid, html, listStart(d.pagination), "mass-graves");
    pageMeta($("graveMeta"), d.pagination);
    renderPager($("graveMore"), d.pagination, np => goPage("mass-graves", extraParams("mass-graves"), np, () => gravePage(true)));
    grid.querySelectorAll(".card").forEach(c => c.onclick = () => showDetail("mass-graves", +c.dataset.id));
  } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
$("graveFilter").addEventListener("input", debounce(() => { routePage=1; syncURL(false); gravePage(true); }));

async function postcodePage(reset){
  const grid=$("postcodeGrid");
  grid.innerHTML=loadingHTML();
  const curPage=routeTable==="postcodes"?routePage:1;
  const p=new URLSearchParams({page:curPage,perPage:pageSizeFor("postcodes"),...extraParams("postcodes")});
  const q=$("postcodeFilter").value.trim(); if(q)p.set("q",q);
  try{
    const d=await api(`/postcodes?${p}`);
    const html=d.data.map(r=>cardHTML("postcodes",r)).join("");
    setRows(grid,html,listStart(d.pagination),"postcodes");
    pageMeta($("postcodeMeta"),d.pagination);
    renderPager($("postcodeMore"),d.pagination,np=>goPage("postcodes",extraParams("postcodes"),np,()=>postcodePage(true)));
    grid.querySelectorAll(".card").forEach(c=>c.onclick=()=>showDetail("postcodes",+c.dataset.id));
  }catch(e){grid.innerHTML=`<div class="empty">${t("error")}</div>`;}
}
$("postcodeFilter").addEventListener("input",debounce(()=>{routePage=1;syncURL(false);postcodePage(true);}));

async function thanaPage(reset){
  const grid=$("thanaGrid");
  grid.innerHTML=loadingHTML();
  const curPage=routeTable==="thanas"?routePage:1;
  const p=new URLSearchParams({page:curPage,perPage:pageSizeFor("thanas"),...extraParams("thanas")});
  const q=$("thanaFilter").value.trim(); if(q)p.set("q",q);
  try{
    const d=await api(`/thanas?${p}`);
    const html=d.data.map(r=>cardHTML("thanas",r)).join("");
    setRows(grid,html,listStart(d.pagination),"thanas");
    pageMeta($("thanaMeta"),d.pagination);
    renderPager($("thanaMore"),d.pagination,np=>goPage("thanas",extraParams("thanas"),np,()=>thanaPage(true)));
    grid.querySelectorAll(".card").forEach(c=>c.onclick=()=>showDetail("thanas",+c.dataset.id));
  }catch(e){grid.innerHTML=`<div class="empty">${t("error")}</div>`;}
}
$("thanaFilter").addEventListener("input",debounce(()=>{routePage=1;syncURL(false);thanaPage(true);}));

async function specialPage(reset){
  const grid=$("specialGrid"); if(!grid) return;
  grid.innerHTML=loadingHTML();
  const curPage=routeTable==="special-units"?routePage:1;
  const p=new URLSearchParams({page:curPage,perPage:pageSizeFor("special-units"),...extraParams("special-units")});
  const q=$("specialFilter").value.trim(); if(q)p.set("q",q);
  try{
    const d=await api(`/special-units?${p}`);
    const html=d.data.map(r=>cardHTML("special-units",r)).join("");
    setRows(grid,html,listStart(d.pagination),"special-units");
    pageMeta($("specialMeta"),d.pagination);
    renderPager($("specialMore"),d.pagination,np=>goPage("special-units",extraParams("special-units"),np,()=>specialPage(true)));
    grid.querySelectorAll(".card").forEach(c=>c.onclick=()=>showDetail("special-units",+c.dataset.id));
  }catch(e){grid.innerHTML=`<div class="empty">${t("error")}</div>`;}
}
if($("specialFilter")) $("specialFilter").addEventListener("input",debounce(()=>{routePage=1;syncURL(false);specialPage(true);}));

/* ---------- detail drawer ---------- */
const detailCache = new Map();
async function fetchOne(table, id) {
  if (!table || id == null) return null;
  const key = table + ":" + id;
  if (!detailCache.has(key)) {
    detailCache.set(key, api(`/${table}/${id}`).then(d => d.data).catch(() => null));
  }
  return detailCache.get(key);
}
const SINGULAR = { divisions:"division", districts:"district", upazilas:"upazila", unions:"union",
  villages:"village", "city-corporations":"cityCorporation", "city-areas":"cityArea",
  municipalities:"municipality", "municipality-areas":"municipalityArea",
  "special-units":"specialUnit", "mass-graves":"massGrave", postcodes:"postcode", thanas:"thana", "post-offices":"postOffice", rivers:"river", haors:"haor", bils:"bil", islands:"island", chars:"char", hills:"hill", waterfalls:"waterfall", forests:"forest", "railway-stations":"railwayStation", airports:"airport", ports:"port", universities:"university", "tourist-places":"touristPlace" };
async function parentChain(table, r) {
  // Returns nodes from the record itself up to division: [{table,id,record,label}]
  const nodes = [{ table, id: r.id, record: r }];
  const seen = new Set([table + ":" + r.id]);
  async function add(t2, id) {
    if (!t2 || id == null || seen.has(t2 + ":" + id)) return null;
    const rec = await fetchOne(t2, id);
    if (!rec) return null;
    seen.add(t2 + ":" + id);
    nodes.push({ table: t2, id, record: rec });
    return rec;
  }
  async function addUpazilaChain(upId) {
    const up = await add("upazilas", upId);
    if (up) await addDistrictChain(up.district_id);
    return up;
  }
  async function addDistrictChain(distId, divId) {
    const dist = await add("districts", distId);
    await add("divisions", dist ? dist.division_id : divId);
    return dist;
  }
  async function addUnionChain(unionId) {
    const un = await add("unions", unionId);
    if (un) await addUpazilaChain(un.upazila_id);
    return un;
  }
  async function addVillageChain(villageId) {
    const v = await add("villages", villageId);
    if (v) {
      if (v.union_id) await addUnionChain(v.union_id);
      else if (v.special_unit_id) {
        const su = await add("special-units", v.special_unit_id);
        if (su) await addUpazilaChain(su.upazila_id);
      }
    }
    return v;
  }
  async function addCityCorpChain(ccId) {
    const cc = await add("city-corporations", ccId);
    if (cc) await addDistrictChain(cc.district_id, cc.division_id);
    return cc;
  }
  async function addMunicipalityChain(mId) {
    const m = await add("municipalities", mId);
    if (m) {
      if (m.upazila_id) await addUpazilaChain(m.upazila_id);
      else await addDistrictChain(m.district_id, m.division_id);
    }
    return m;
  }

  switch (table) {
    case "divisions": break;
    case "districts": await add("divisions", r.division_id); break;
    case "upazilas": await addDistrictChain(r.district_id); break;
    case "unions": await addUpazilaChain(r.upazila_id); break;
    case "villages":
      if (r.union_id) await addUnionChain(r.union_id);
      else if (r.special_unit_id) {
        const su = await add("special-units", r.special_unit_id);
        if (su) await addUpazilaChain(su.upazila_id);
      }
      break;
    case "city-corporations": await addDistrictChain(r.district_id, r.division_id); break;
    case "city-areas": {
      const thanaName = lang === "bn" ? (r.thana_bn || r.thana_en) : (r.thana_en || r.thana_bn);
      if (thanaName) nodes.push({ table: "thanas", id: null, record: { name_bn: r.thana_bn, name_en: r.thana_en } });
      await addCityCorpChain(r.city_corporation_id);
      break;
    }
    case "municipalities":
      if (r.upazila_id) await addUpazilaChain(r.upazila_id);
      else await addDistrictChain(r.district_id, r.division_id);
      break;
    case "municipality-areas": await addMunicipalityChain(r.municipality_id); break;
    case "special-units": await addUpazilaChain(r.upazila_id); break;
    case "mass-graves":
      if (r.village_id) await addVillageChain(r.village_id);
      else if (r.union_id) await addUnionChain(r.union_id);
      else if (r.city_corporation_id) await addCityCorpChain(r.city_corporation_id);
      else if (r.upazila_id) await addUpazilaChain(r.upazila_id);
      else await addDistrictChain(r.district_id, r.division_id);
      // Ensure division present even if a mid link was missing
      if (!nodes.some(n => n.table === "divisions") && r.division_id) await add("divisions", r.division_id);
      break;
    case "postcodes":
    case "thanas":
      if (r.upazila_id) await addUpazilaChain(r.upazila_id);
      else await addDistrictChain(r.district_id, r.division_id);
      if (!nodes.some(n => n.table === "divisions") && r.division_id) await add("divisions", r.division_id);
      break;
    default:
      // Many-to-many tables (rivers, haors, bils, islands, chars, hills, waterfalls)
      if ((r.upazila_ids||[]).length) await addUpazilaChain(r.upazila_ids[0]);
      else if ((r.district_ids||[]).length) await addDistrictChain(r.district_ids[0], (r.division_ids||[])[0]);
      else if ((r.division_ids||[]).length) await add("divisions", r.division_ids[0]);
      break;
  }
  return nodes;
}
function chainHTML(nodes) {
  if (nodes.length < 2) return "";
  const items = nodes.map((n, i) => {
    const label = t(SINGULAR[n.table] || n.table);
    const nm = esc(nameOf(n.record));
    const sub = subName(n.record);
    const inner = `<small>${esc(label)}</small><b>${nm}</b>${sub ? `<span>${esc(sub)}</span>` : ""}`;
    return i === 0
      ? `<li class="chain-node current"><div>${inner}</div></li>`
      : (n.id != null
          ? `<li class="chain-node"><button type="button" data-chain-table="${n.table}" data-chain-id="${n.id}">${inner}</button></li>`
          : `<li class="chain-node"><div>${inner}</div></li>`);
  }).join("");
  return `<section class="detail-section"><h3>${t("parentChain")}</h3><ol class="chain">${items}</ol></section>`;
}
function mapHTML(nodes) {
  const own = nodes[0].record;
  let lat = own.latitude, lon = own.longitude, approx = false, approxName = "", approxNode = null;
  if (lat == null || lon == null) {
    const p = nodes.slice(1).find(n => n.record.latitude != null && n.record.longitude != null);
    if (p) { lat = p.record.latitude; lon = p.record.longitude; approx = true; approxName = nameOf(p.record); approxNode = p; }
  }
  if (lat == null || lon == null) {
    return `<section class="detail-section"><h3>${t("mapTitle")}</h3><p class="map-fallback">${t("noLocation")}</p></section>`;
  }
  const d = approx ? 0.09 : 0.018;
  const bbox = `${lon - d},${lat - d},${lon + d},${lat + d}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`;
  return `<section class="detail-section"><h3>${t("mapTitle")}</h3>
    ${approx ? `<p class="map-note">${t("approxMap")}${approxName ? " · " + placeLink(approxNode.table, approxNode.id, approxName) : ""}</p>` : ""}
    <div class="map-wrap"><iframe title="${esc(t("mapTitle"))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${src}"></iframe></div>
    <p class="map-coords">📍 ${t("coordinates")}: ${lat}, ${lon}</p>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${lat},${lon}">${t("map")} ↗</a>
    <a class="btn alt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${approx ? 11 : 14}/${lat}/${lon}">${t("osm")} ↗</a>
  </section>`;
}
function showDetail(table, id) { spaNavigate(`/${table}/${id}`); }
function closeDrawer() { $("drawer").classList.add("hidden"); if(detailState){detailState=null; routeId=null; syncURL();} }
$("drawerClose").onclick = closeDrawer;
$("drawerBackdrop").onclick = closeDrawer;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });

/* ---------- search ---------- */
// Bengali spelling variants (পুথাই -> পূথাই: উ/ূ, ই/ী, ণ/ন, শ/ষ/স,
// ড়/র, য়/য, chandrabindu optional) are folded server-side in
// lib/handler.js + lib/page.js, exact matches first. The client must
// send the ORIGINAL term — folding here would lose exact-first ranking.
async function doSearch(q, preservePage=false) {
  q = q.trim(); if (!q) return; currentSearch=q; $("searchInput").value=q; routeTable=null; routeId=null; routeParams={}; if(!preservePage){routePage=1;routePerPage=PAGE;} syncURL();
  const sec = $("searchSection");
  sec.classList.remove("hidden");
  $("searchTitle").textContent = `${t("searchFor")} “${q}”`;
  $("searchResults").innerHTML = loadingHTML();
  sec.scrollIntoView({ behavior: "smooth" });
  try {
    const urlP = new URLSearchParams(location.search);
    const sortQ = urlP.get("sort") ? `&sort=${encodeURIComponent(urlP.get("sort"))}&order=${urlP.get("order") === "desc" ? "desc" : "asc"}` : "";
    const d = await api(`/search?q=${encodeURIComponent(q)}&page=${routePage}&perPage=${routePerPage}${sortQ}`);
    if (!d.data.length) { $("searchResults").innerHTML = `<div class="empty">${t("none")}</div>`; return; }
    const groups = {};
    d.data.forEach(r => (groups[r.table] ||= []).push(r));
    $("searchResults").innerHTML =
      `<p class="meta">${resultsCount(d.pagination.total)}</p>` +
      Object.entries(groups).map(([table, rows]) =>
        `<h3>${esc(t(table))} (${num(rows.length)})</h3>${tableWrap(rows.map(r => cardHTML(table, r)).join(""), false, 1, table)}`
      ).join("") + pagerHTML(d.pagination) + sourceLine();
    const sp = $("searchResults").querySelector(".pager");
    if (sp) {
      const pv = sp.querySelector('[data-pager="prev"]'), nx = sp.querySelector('[data-pager="next"]');
      if (pv) pv.onclick = () => { if (d.pagination.previousPage) { routePage = d.pagination.previousPage; syncURL(); doSearch(q, true); } };
      if (nx) nx.onclick = () => { if (d.pagination.nextPage) { routePage = d.pagination.nextPage; syncURL(); doSearch(q, true); } };
    }
    $("searchResults").querySelectorAll(".card").forEach(c => c.onclick = () =>
      showDetail(c.dataset.table, +c.dataset.id));
  } catch (e) { $("searchResults").innerHTML = `<div class="empty">${t("error")}</div>`; }
}
if (!unifiedMode) {
  $("searchForm").addEventListener("submit", e => { e.preventDefault(); doSearch($("searchInput").value); });
}
$("closeSearch").onclick = () => { $("searchSection").classList.add("hidden"); currentSearch=""; setRoute(TAB_TABLE[currentTab]||"divisions"); };

/* ---------- tabs / language / stats ---------- */
const TAB_GROUP={browse:"admin",districts:"admin",upazilas:"admin",unions:"admin",villages:"admin",city:"admin","city-areas":"admin",municipality:"admin","municipality-areas":"admin",thanas:"admin",special:"admin",rivers:"nature",haors:"nature",bils:"nature",islands:"nature",chars:"nature",hills:"nature",waterfalls:"nature",forests:"nature",tourist:"places",postcodes:"places","post-offices":"places",massgraves:"places","railway-stations":"places",airports:"places",ports:"places",universities:"places"};
function markTabs(name){
  document.querySelectorAll(".tab-sub").forEach(b=>{const on=b.dataset.tab===name||(name==="post-offices"&&b.dataset.tab==="postcodes");b.classList.toggle("active",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  document.querySelectorAll("summary.tab").forEach(b=>b.classList.toggle("active",b.dataset.group===TAB_GROUP[name]));
  document.querySelectorAll("a.tab").forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle("active",on);b.setAttribute("aria-selected",on?"true":"false");});
}
function switchTab(name, navigate=true) { currentTab=name;
  if(navigate && !applyingURL){ currentSearch=""; $("searchSection").classList.add("hidden"); setRoute(TAB_TABLE[name]); }
  markTabs(name);
  ["browse", "city", "municipality", "massgraves", "postcodes", "thanas", "special"].forEach(n => {
    const el=$("tab-" + n); if(el) el.classList.toggle("hidden", n !== name);
  });
}
document.querySelectorAll("a.tab,.tab-sub").forEach(b => b.onclick = e => {
  document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
  if (unifiedMode) return; // capture handler SPA-navigates to the tab route
  e.preventDefault(); switchTab(b.dataset.tab); applyLang();
});
document.querySelectorAll("details.tab-group").forEach(d=>d.addEventListener("toggle",()=>{
  if(d.open)document.querySelectorAll("details.tab-group[open]").forEach(o=>{if(o!==d)o.removeAttribute("open");});
}));
document.addEventListener("click",e=>{
  if(!e.target.closest||!e.target.closest("details.tab-group"))
    document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
});


async function loadStats() {
  try {
    const d = await api("");
    const order = ["divisions","districts","upazilas","unions","villages","city-corporations","municipalities","mass-graves","postcodes","thanas"];
    $("stats").innerHTML = order.map(k =>
      `<div class="stat"><b>${num(d.counts[k])}</b><span>${esc(t(k))}</span></div>`).join("");
  } catch (e) { $("stats").innerHTML = ""; }
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  document.querySelectorAll("[data-i18n-ph]").forEach(el => el.placeholder = t(el.dataset.i18nPh));
  const lt=$("langToggle"); lt.textContent = lang === "bn" ? "EN" : "বাংলা";
  const lp=new URLSearchParams(location.search);
  if(lang==="bn") lp.set("lang","en"); else lp.delete("lang");
  lt.href=location.pathname+(lp.toString()?"?"+lp:"");
  $("apiLink").href = API_BASE; $("apiLink2").href = API_BASE;
  if (unifiedMode) { document.querySelectorAll(".tabpane").forEach(el => el.classList.add("hidden")); return; }
  loadParentMaps().then(async () => { loadStats();
    browseRender(); cityList.render(); muniList.render();
    gravePage(true); postcodePage(true); thanaPage(true); specialPage(true); });
}
$("langToggle").onclick = e => { e.preventDefault();
  lang = lang === "bn" ? "en" : "bn";
  localStorage.setItem("geo-lang", lang); syncURL();
  location.reload();
};
function legacyRedirect(p){
  // Old ?tab=&detail=&q= URLs -> new /<table>[/<id>] routes (replace, no history entry)
  const hasLegacy = ["tab","detail","filter","division","district","upazila","union","city","municipality",
    "city_filter","municipality_filter","massgraves_filter","postcodes_filter","thanas_filter"].some(k=>p.has(k))
    || [...p.keys()].some(k=>k.endsWith("_shown"));
  if(!hasLegacy && !(location.pathname==="/" && p.has("q"))) return false;
  const out=new URLSearchParams();
  if(p.get("lang")) out.set("lang",p.get("lang"));
  const shownKey={browse:"browse_shown",city:"city_shown",municipality:"municipality_shown",massgraves:"massgraves_shown",postcodes:"postcodes_shown",thanas:"thanas_shown"};
  const tab=p.get("tab")||"browse";
  if(shownKey[tab] && +p.get(shownKey[tab])>PAGE) out.set("page",Math.ceil(+p.get(shownKey[tab])/PAGE));
  let path="/", q=p.get("q")||"";
  const det=p.get("detail");
  if(det && det.includes(":")){
    const [tb,id]=det.split(":");
    if(TABLES.includes(tb) && id){ path="/"+tb+"/"+id; q = q || p.get(tab+"_filter") || p.get("filter") || ""; }
  } else if(tab==="browse"){
    if(p.get("union")){ path="/villages"; out.set("union_id",p.get("union")); }
    else if(p.get("upazila")){ path="/unions"; out.set("upazila_id",p.get("upazila")); }
    else if(p.get("district")){ path="/upazilas"; out.set("district_id",p.get("district")); }
    else if(p.get("division")){ path="/districts"; out.set("division_id",p.get("division")); }
    else path="/divisions";
    q = q || p.get("filter") || "";
    if(q && !p.get("union") && !p.get("upazila") && !p.get("district") && !p.get("division") && p.has("q")) path="/search";
  } else if(tab==="city"){
    if(p.get("city")){ path="/city-areas"; out.set("city_corporation_id",p.get("city")); } else path="/city-corporations";
    q = q || p.get("city_filter") || "";
  } else if(tab==="municipality"){
    if(p.get("municipality")){ path="/municipality-areas"; out.set("municipality_id",p.get("municipality")); } else path="/municipalities";
    q = q || p.get("municipality_filter") || "";
  } else if(TAB_TABLE[tab]){
    path="/"+TAB_TABLE[tab]; q = q || p.get(tab+"_filter") || "";
  } else if(q){ path="/search"; }
  if(q) out.set("q",q);
  history.replaceState(null,"",path+(out.toString()?"?"+out:""));
  return true;
}
async function buildBrowseStack(table, params){
  browseStack=[];
  const chain=[]; // [levelIndex, id]
  if(table==="districts" && params.division_id) chain.push([0,params.division_id]);
  if(table==="upazilas" && params.district_id) chain.push([1,params.district_id]);
  if(table==="unions" && params.upazila_id) chain.push([2,params.upazila_id]);
  if(table==="villages" && params.union_id) chain.push([3,params.union_id]);
  if(table==="villages" && params.special_unit_id) return; // filtered list, no hierarchy stack
  for(const [i,id] of chain){
    // fetch ancestors first when only a deep parent id is given
    let rec=await fetchOne(LEVELS[i].table,+id); if(!rec) break;
    const nodes=[{level:LEVELS[i].table,id:+id,name:nameOf(rec)}];
    let cur=rec, idx=i;
    while(idx>0){
      const parentKey=["division_id","district_id","upazila_id"][idx-1];
      const pid=cur[parentKey]; if(!pid) break;
      const prec=await fetchOne(LEVELS[idx-1].table,+pid); if(!prec) break;
      nodes.unshift({level:LEVELS[idx-1].table,id:+pid,name:nameOf(prec)});
      cur=prec; idx--;
    }
    browseStack=nodes;
  }
}
async function applyURL(){
  applyingURL=true;
  let p=new URLSearchParams(location.search);
  if(legacyRedirect(p)) p=new URLSearchParams(location.search);
  if(p.get("lang")) lang=p.get("lang");
  routePage=Math.max(1,+p.get("page")||1);
  routePerPage=Math.max(5,Math.min(+p.get("perPage")||PAGE,100));
  const segs=location.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  routeTable=null; routeId=null; routeParams={}; currentSearch="";
  const q=p.get("q")||"";
  ["browseFilter","cityFilter","muniFilter","graveFilter","postcodeFilter","thanaFilter","specialFilter"].forEach(id=>{ if($(id)) $(id).value=""; });
  if(segs[0]==="sources"){
    currentTab="sources";
    document.querySelectorAll(".tabpane").forEach(el=>el.classList.add("hidden"));
  } else if(segs[0]==="search"){
    currentSearch=q; currentTab="browse";
  } else if(segs.length && TABLES.includes(segs[0])){
    routeTable=segs[0]; routeId=segs[1]?+segs[1]:null;
    currentTab=TABLE_TAB[routeTable];
    p.forEach((v,k)=>{ if(!["q","page","perPage","lang","limit","offset"].includes(k)) routeParams[k]=v; });
    if(p.has("limit") && !p.has("perPage")) routePerPage=Math.max(5,Math.min(+p.get("limit")||PAGE,100));
    const filterId={browse:"browseFilter",city:"cityFilter",municipality:"muniFilter",massgraves:"graveFilter",postcodes:"postcodeFilter",thanas:"thanaFilter",special:"specialFilter"}[currentTab];
    if(filterId && $(filterId)) $(filterId).value=q;
  } else {
    currentTab="browse"; // home "/"
  }
  Object.keys(shown).forEach(k=>shown[k]=routePage*routePerPage);
  await buildBrowseStack(routeTable, routeParams);
  async function setDrill(list,table,id){ if(!id){list.setParent(null);return;} const rec=await fetchOne(table,+id); list.setParent(rec?{id:+id,name:nameOf(rec)}:null); }
  await setDrill(cityList,"city-corporations",routeTable==="city-areas"?routeParams.city_corporation_id:null);
  await setDrill(muniList,"municipalities",routeTable==="municipality-areas"?routeParams.municipality_id:null);
  switchTab(currentTab,false);
  applyingURL=false;
  applyLang();
  if (!unifiedMode && currentSearch) doSearch(currentSearch, true);
}
window.addEventListener("popstate",()=>{ closeDrawerSilent(); if(document.querySelector("main .seo-prerender")) spaNavigate(location.pathname+location.search,false); else applyURL(); });
function closeDrawerSilent(){ $("drawer").classList.add("hidden"); detailState=null; }
// JS-on only: fill the server-rendered detail map placeholder with the
// embedded OSM map (like the old sidebar). JS-off shows nothing here.
function embedDetailMap(){
  const el=document.querySelector(".detail-map");
  if(!el||el.dataset.done)return;
  el.dataset.done="1";
  if(el.dataset.empty){
    el.innerHTML=`<section class="detail-section"><h3>${t("mapTitle")}</h3><p class="map-fallback">${t("noLocation")}</p></section>`;
    return;
  }
  const lat=parseFloat(el.dataset.lat),lon=parseFloat(el.dataset.lon),approx=!!el.dataset.approx;
  const d=approx?0.09:0.018;
  const bbox=`${lon-d},${lat-d},${lon+d},${lat+d}`;
  const src=`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`;
  const approxNote=approx?`<p class="map-note">${t("approxMap")}${el.dataset.approxName?` · <a class="place-link" href="${esc(el.dataset.approxHref||"#")}">${esc(el.dataset.approxName)}</a>`:""}</p>`:"";
  el.innerHTML=`<section class="detail-section"><h3>${t("mapTitle")}</h3>${approxNote}
    <div class="map-wrap"><iframe title="${esc(t("mapTitle"))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${src}"></iframe></div>
    <p class="map-coords">📍 ${t("coordinates")}: ${lat}, ${lon}</p>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${lat},${lon}">${t("map")} ↗</a>
    <a class="btn alt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${approx?11:14}/${lat}/${lon}">${t("osm")} ↗</a>
  </section>`;
}

/* ---------- SPA navigation (JS on): same-page sort/pager/filter fetches
   only the table fragment; other navigation fetches server HTML, swaps main
   content, pushState — no full page refresh. JS-off: normal links/forms.
   The swapped section is exactly the server-rendered .seo-prerender, so
   JS on/off show identical data. ---------- */
const spaCache = new Map();
let spaSeq = 0, spaAbort = null;
function spaUpdateRoute(url){
  const u = new URL(url, location.origin);
  const urlLang = u.searchParams.get("lang") === "en" ? "en" : "bn";
  if (urlLang !== lang) { lang = urlLang; localStorage.setItem("geo-lang", lang); }
  const segs = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const p = u.searchParams;
  routePage = Math.max(1, +p.get("page") || 1);
  routePerPage = Math.max(5, Math.min(+p.get("perPage") || PAGE, 100));
  routeTable = null; routeId = null; routeParams = {}; currentSearch = "";
  if(segs[0] === "search"){ currentSearch = p.get("q") || ""; currentTab = "browse"; }
  else if(segs.length && TABLES.includes(segs[0])){
    routeTable = segs[0]; routeId = segs[1] ? +segs[1] : null;
    currentTab = TABLE_TAB[routeTable] || currentTab;
    p.forEach((v,k)=>{ if(!["q","page","perPage","lang"].includes(k)) routeParams[k] = v; });
  } else if(segs[0] === "sources"){ currentTab = "sources"; }
  else currentTab = "browse";
  const si = $("searchInput");
  if(si && segs[0] === "search") si.value = currentSearch;
}
async function spaNavigate(url, push = true, regionName = null){
  const target = new URL(url, location.origin);
  const path = target.pathname + target.search;
  if(push && path === location.pathname + location.search) return;
  const seq = ++spaSeq;
  if(spaAbort) spaAbort.abort();
  spaAbort = ("AbortController" in window) ? new AbortController() : null;
  const main = document.querySelector("main.container");
  if(main) main.setAttribute("aria-busy", "true");
  document.body.style.cursor = "progress";
  try{
    // Sort / pager / filter on the same page: fetch ONLY the table region
    // fragment (?fragment=table), not the full HTML. Everything else —
    // hero, detail facts, the embedded map iframe — stays untouched,
    // so the map does not reload.
    // No named region (search form) on a multi-table page (post offices +
    // postcodes): a single fragment would leave the other table stale,
    // so fall through to the full section swap instead.
    const existingRegion = main && (regionName
      ? main.querySelector(`.table-region[data-region="${regionName}"]`)
      : (main.querySelectorAll(".table-region").length === 1
          ? main.querySelector(".table-region") : null));
    if(target.pathname === location.pathname && existingRegion){
      const fragPath = path + (target.search ? "&" : "?") + "fragment=table"
        + (regionName ? "&region=" + encodeURIComponent(regionName) : "");
      let frag = spaCache.get("frag:" + (regionName || "") + ":" + path);
      if(!frag){
        const res = await fetch(fragPath, { headers: { "Accept": "text/html" },
          signal: spaAbort ? spaAbort.signal : undefined });
        if(res.ok){
          frag = await res.text();
          if(spaCache.size >= 30) spaCache.delete(spaCache.keys().next().value);
          spaCache.set("frag:" + (regionName || "") + ":" + path, frag);
        }
      }
      if(seq !== spaSeq) return;
      if(frag){
        const fdoc = new DOMParser().parseFromString(frag, "text/html");
        const region = fdoc.querySelector(".table-region");
        if(region){
          const scrollY = window.scrollY;
          const newRegion = document.importNode(region, true);
          existingRegion.replaceWith(newRegion);
          // Other tables' pager/sort links were rendered before this
          // change; apply the URL param diff to them so their state
          // (e.g. another table's page) is not lost on the next click.
          const oldP = new URLSearchParams(location.search);
          const newP = target.searchParams;
          const changed = [...new Set([...oldP.keys(), ...newP.keys()])]
            .filter(k => oldP.get(k) !== newP.get(k));
          if(changed.length) main.querySelectorAll("a[href]").forEach(link => {
            if(newRegion.contains(link)) return;
            const u = new URL(link.getAttribute("href"), location.origin);
            if(u.origin !== location.origin || u.pathname !== target.pathname) return;
            changed.forEach(k => { const v = newP.get(k);
              if(v === null) u.searchParams.delete(k); else u.searchParams.set(k, v); });
            link.setAttribute("href", u.pathname + u.search);
          });
          spaUpdateRoute(path);
          if(push) history.pushState({ spa: true }, "", path);
          if(target.pathname === "/search")
            document.title = (lang === "bn" ? "খুঁজুন: " : "Search: ") + (target.searchParams.get("q") || "") + " — Bangladesh Geo";
          const canon = document.querySelector("link[rel=canonical]");
          if(canon) canon.setAttribute("href", location.origin + path);
          if(push) window.scrollTo(0, scrollY);
          return;
        }
      }
      // No fragment (e.g. no child table): fall through to full swap.
    }
    let html = spaCache.get(path);
    if(!html){
      const res = await fetch(path, { headers: { "Accept": "text/html" },
        signal: spaAbort ? spaAbort.signal : undefined });
      if(!res.ok && res.status !== 404) throw new Error("HTTP " + res.status);
      html = await res.text();
      if(spaCache.size >= 30) spaCache.delete(spaCache.keys().next().value);
      spaCache.set(path, html);
    }
    if(seq !== spaSeq) return; // a newer navigation won
    const doc = new DOMParser().parseFromString(html, "text/html");
    const section = doc.querySelector("main .seo-prerender") || doc.querySelector(".seo-prerender");
    if(!section || !main) throw new Error("no content section");
    const samePage = target.pathname === location.pathname;
    const scrollY = window.scrollY;
    const node = document.importNode(section, true);
    const existing = main.querySelector(".seo-prerender");
    if(existing) existing.replaceWith(node); else main.appendChild(node);
    prerenderEl = node.classList.contains("sources-page") ? null : node;
    unifiedMode = true;
    document.querySelectorAll(".tabpane").forEach(el => el.classList.add("hidden"));
    $("searchSection").classList.add("hidden");
    closeDrawerSilent();
    // Title + meta follow the fetched page (SEO tags stay correct)
    if(doc.title) document.title = doc.title;
    [["meta[name=description]","content"],["link[rel=canonical]","href"],
     ["meta[property='og:title']","content"],["meta[property='og:description']","content"],
     ["meta[property='og:url']","content"]].forEach(([sel, attr]) => {
      const from = doc.querySelector(sel), to = document.querySelector(sel);
      if(from && to) to.setAttribute(attr, from.getAttribute(attr));
    });
    // Tab selected state from the server page (route-based, JS-off parity)
    const activeSub = doc.querySelector(".tab-sub.active") || doc.querySelector("a.tab.active");
    if(activeSub) markTabs(activeSub.dataset.tab);
    document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
    spaUpdateRoute(path);
    if(push) history.pushState({ spa: true }, "", path);
    embedDetailMap();
    if(samePage && push) window.scrollTo(0, scrollY); // sort/pager/filter: stay put
    else if(push){
      const y = main.getBoundingClientRect().top + window.scrollY - 8;
      window.scrollTo(0, Math.max(0, y));
      const h = node.querySelector("h2");
      if(h){ h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
  }catch(e){
    if(e && e.name === "AbortError") return;
    location.href = path; // fallback: normal navigation
  }finally{
    if(seq === spaSeq){
      if(main) main.removeAttribute("aria-busy");
      document.body.style.cursor = "";
    }
  }
}
document.addEventListener("click", e => {
  if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest && e.target.closest("a[href]");
  if(!a || a.target === "_blank" || a.hasAttribute("download")) return;
  // Language toggle has its own handler (sets lang + reloads so shell and
  // content both switch). Intercepting it here (capture phase) stopped that
  // handler from ever running — JS-on language change silently did nothing.
  if(a.id === "langToggle") return;
  const url = new URL(a.getAttribute("href"), location.origin);
  if(url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname === "/api") return;
  if(url.pathname === location.pathname && url.search === location.search && url.hash) return;
  e.preventDefault(); e.stopPropagation();
  const regionEl = a.closest && a.closest(".table-region");
  spaNavigate(url.pathname + url.search, true, regionEl ? regionEl.dataset.region : null);
}, true);
document.addEventListener("submit", e => {
  const form = e.target;
  if(!form || (form.method || "get").toLowerCase() !== "get") return;
  const action = new URL(form.getAttribute("action") || location.pathname, location.origin);
  if(action.origin !== location.origin || action.pathname.startsWith("/api")) return;
  e.preventDefault();
  const p = new URLSearchParams();
  new FormData(form).forEach((v, k) => { if(String(v).trim() !== "") p.set(k, v); });
  spaNavigate(action.pathname + (p.toString() ? "?" + p : ""));
}, true);
history.replaceState({ spa: true }, "", location.pathname + location.search);

embedDetailMap();
applyURL();
