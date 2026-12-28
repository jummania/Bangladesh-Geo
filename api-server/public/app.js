/* Bangladesh Geo UI — API base (change here if the API domain changes) */
const API_BASE = "/api";
// Unified display, both languages: the server-rendered detail/list/search/
// home section is the main content with JS on too — exactly what JS-off
// shows, same layout and text structure, only the language differs.
const safeDecode = s => { try { return decodeURIComponent(s); } catch (e) { return s; } };
const storeGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const storeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: language just won't persist */ } };
let unifiedMode = !!document.querySelector(".seo-prerender");
// Stored English preference on a Bengali URL: reload once with ?lang=en so
// shell and server content are the same language (never a mixed UI).
if (unifiedMode && !new URLSearchParams(location.search).get("lang")
    && storeGet("geo-lang") === "en") {
  const u = new URL(location.href); u.searchParams.set("lang", "en");
  location.replace(u.pathname + u.search + u.hash);
}
const PAGE = 10; // matches API default perPage (min 5, max 100)

const I18N = {
  bn: { title:"বাংলাদেশ জিও", browse:"বিভাগ",adminGroup:"প্রশাসন",natureGroup:"প্রকৃতি ও জল",placesGroup:"জায়গা ও সেবা",transportGroup:"যাতায়াত",eduHealthGroup:"শিক্ষা ও স্বাস্থ্য",economyGroup:"অর্থনীতি ও সম্পদ",analysisTab:"বিশ্লেষণ",specialTab:"বিশেষ ইউনিট", city:"সিটি কর্পোরেশন", municipality:"পৌরসভা", massgraves:"বধ্যভূমি ও গণকবর", postcodesTab:"পোস্ট অফিস ও পোস্টকোড", thanasTab:"থানা", touristTab:"ভ্রমণের জায়গা", riversTab:"নদী", haorsTab:"হাওর", bilsTab:"বিল", islandsTab:"দ্বীপ", charsTab:"চর", hillsTab:"পাহাড়", waterfallsTab:"ঝরনা", forestsTab:"বন ও জাতীয় উদ্যান", railwayStationsTab:"রেলস্টেশন", airportsTab:"বিমানবন্দর", portsTab:"নদী-বন্দর", universitiesTab:"বিশ্ববিদ্যালয়", healthFacilitiesTab:"স্বাস্থ্য প্রতিষ্ঠান", educationInstitutionsTab:"শিক্ষা প্রতিষ্ঠান", primarySchoolsTab:"সরকারি প্রাথমিক বিদ্যালয়",medicalCollegesTab:"মেডিকেল কলেজ", gasFieldsTab:"গ্যাসক্ষেত্র",bankBranchesTab:"ব্যাংক শাখা", cantonmentsTab:"সেনানিবাস", powerPlantsTab:"বিদ্যুৎকেন্দ্র", giProductsTab:"ভৌগোলিক নির্দেশক পণ্য", epzTab:"রপ্তানি প্রক্রিয়াকরণ অঞ্চল", weatherStationsTab:"আবহাওয়া কেন্দ্র", thanasTitle:"থানা (পুলিশ স্টেশন)", postcodesTitle:"পোস্টকোড", postcodePh:"পোস্ট অফিস, উপজেলা বা কোড খুঁজুন… যেমন: ১০০০",
    eyebrow:"উন্মুক্ত তথ্য · Open Data", heroTitle:"বাংলাদেশের প্রতিটি গ্রাম, এক জায়গায়",
    heroSub:"বিভাগ থেকে গ্রাম পর্যন্ত — জনসংখ্যা, খানা, অবস্থানসহ সম্পূর্ণ প্রশাসনিক তথ্য। আরও আছে প্রকৃতি ও ভ্রমণ।",
    searchPh:"গ্রাম, ইউনিয়ন, উপজেলা খুঁজুন… যেমন: তালশহর", search:"খুঁজুন", try:"চেষ্টা করুন:", skipMain:"মূল বিষয়ে যান", close:"বন্ধ করুন",
    filterPh:"এই তালিকায় খুঁজুন…", loadMore:"আরও দেখুন", prev:"পূর্ববর্তী", next:"পরবর্তী", page:"পৃষ্ঠা", massgravesTitle:"বধ্যভূমি ও গণকবর",
    footer:"তথ্যসূত্র", lastUpdated:"সর্বশেষ হালনাগাদ: ২৮ ডিসেম্বর ২০২৬",
    cityAreas:"সিটি এলাকা", muniAreas:"পৌর এলাকা",
    footMission:"বিভাগ থেকে গ্রাম পর্যন্ত বাংলাদেশের প্রশাসনিক কাঠামো, সঙ্গে নদী, হাওর, ভ্রমণের জায়গা, পোস্ট অফিস, রেলস্টেশন ও বিশ্ববিদ্যালয় — relational কাঠামোতে, প্রতিটি জায়গা তার parent জায়গার সঙ্গে যুক্ত। যা আমাদের কাছে তালিকাভুক্ত আছে তাই দেখানো হয়েছে; অনিশ্চিত কোনো তথ্য অনুমান করে বসানো হয়নি।",
    footQuick:"দ্রুত লিংক", footHome:"হোম", footSitemap:"সাইটম্যাপ", footLists:"তালিকা",
    footTrust:"বিশ্বাস ও আইনি তথ্য", footPrivacy:"গোপনীয়তা নীতি", footTerms:"ব্যবহারের শর্তাবলি",
    footDisclaimer:"দাবিত্যাগ", footEditorial:"সম্পাদকীয় ও যাচাই নীতি",
    footContact:"যোগাযোগ", footIssues:"ভুল জানান (GitHub Issues)",
    footCopyright:"© ২০২৬ Bangladesh Geo — Sharif Uddin Jumman (Jummania)। সর্বস্বত্ব সংরক্ষিত।",
    footLicence:"তথ্য CC BY 4.0 (credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/) · code Apache 2.0",
    divisions:"বিভাগ", districts:"জেলা", upazilas:"উপজেলা", unions:"ইউনিয়ন", villages:"গ্রাম",
    "city-corporations":"সিটি কর্পোরেশন", "city-areas":"সিটি এলাকা", municipalities:"পৌরসভা",
    "municipality-areas":"পৌর এলাকা", "special-units":"বিশেষ ইউনিট", "mass-graves":"বধ্যভূমি ও গণকবর", postcodes:"পোস্টকোড", thanas:"থানা", "post-offices":"পোস্ট অফিস", "tourist-places":"ভ্রমণের জায়গা", rivers:"নদী", haors:"হাওর", bils:"বিল", islands:"দ্বীপ", chars:"চর", hills:"পাহাড়", waterfalls:"ঝরনা", forests:"বন ও জাতীয় উদ্যান", "railway-stations":"রেলস্টেশন", airports:"বিমানবন্দর", ports:"নদী-বন্দর", universities:"বিশ্ববিদ্যালয়", "health-facilities":"স্বাস্থ্য প্রতিষ্ঠান", "education-institutions":"শিক্ষা প্রতিষ্ঠান", "primary-schools":"সরকারি প্রাথমিক বিদ্যালয়", "medical-colleges":"মেডিকেল কলেজ", "gas-fields":"গ্যাসক্ষেত্র", "bank-branches":"ব্যাংক শাখা", cantonments:"সেনানিবাস", "power-plants":"বিদ্যুৎকেন্দ্র", "gi-products":"ভৌগোলিক নির্দেশক পণ্য", "export-processing-zones":"রপ্তানি প্রক্রিয়াকরণ অঞ্চল", "weather-stations":"আবহাওয়া কেন্দ্র",
    level:"স্তর", teachers:"শিক্ষক", students:"শিক্ষার্থী", bank:"ব্যাংক", population:"জনসংখ্যা", households:"খানা", formedYear:"গঠিত বছর", map:"মানচিত্রে দেখুন", osm:"OpenStreetMap",
    results:"ফলাফল", total:"মোট", showing:"দেখানো হচ্ছে", loading:"লোড হচ্ছে…",
    none:"কিছু পাওয়া যায়নি।", error:"তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    open:"খুলুন →", detail:"বিস্তারিত →", ward:"ওয়ার্ড", thana:"থানা", mauza:"মৌজা",
    allDivisions:"সব বিভাগ", allCity:"সব সিটি কর্পোরেশন",
    allMuni:"সব পৌরসভা", searchFor:"খোঁজা হয়েছে", mapTitle:"মানচিত্র", loadMap:"মানচিত্র লোড করুন", approxMap:"নিজস্ব স্থানাঙ্ক নেই — প্যারেন্ট এলাকার আনুমানিক অবস্থান", noLocation:"স্থানাঙ্ক পাওয়া যায়নি", division:"বিভাগ", district:"জেলা", upazila:"উপজেলা", union:"ইউনিয়ন", cityCorporation:"সিটি কর্পোরেশন", municipality:"পৌরসভা", river:"নদী", establishedYear:"প্রতিষ্ঠিত", postcode:"পোস্টকোড", status:"অবস্থা", type:"ধরন", coordinates:"স্থানাঙ্ক", lengthKm:"দৈর্ঘ্য (কিমি)", parentRiver:"মূল নদী", flowingUpazilas:"প্রবাহিত উপজেলা", areaHa:"আয়তন (হেক্টর)", heightM:"উচ্চতা (মিটার)", sourceMouth:"উৎস মুখ", outfallMouth:"পতিত মুখ", stationCode:"স্টেশন কোড", iata:"IATA", seats:"আসন", discoveryYear:"আবিষ্কার", fuel:"জ্বালানি", owner:"মালিক/পরিচালক", ownership:"মালিকানা", capacityMw:"ক্ষমতা (মেগাওয়াট)", registrationNo:"নিবন্ধন নং", applicationYear:"আবেদন", areaAcres:"আয়তন (একর)", beds:"শয্যা", government:"সরকারি" },
  en: { title:"Bangladesh Geo", browse:"Divisions",adminGroup:"Administration",natureGroup:"Nature & Water",placesGroup:"Places & Services",transportGroup:"Transport",eduHealthGroup:"Education & Health",economyGroup:"Economy & Resources",analysisTab:"Analysis",specialTab:"Special Units", city:"City Corporations", municipality:"Municipalities", massgraves:"Killing Fields & Mass Graves", postcodesTab:"Post Offices & Postcodes", thanasTab:"Thanas", touristTab:"Tourist Places", riversTab:"Rivers", haorsTab:"Haors", bilsTab:"Bils", islandsTab:"Islands", charsTab:"Chars", hillsTab:"Hills", waterfallsTab:"Waterfalls", forestsTab:"Forests & National Parks", railwayStationsTab:"Railway Stations", airportsTab:"Airports", portsTab:"River Ports", universitiesTab:"Universities", healthFacilitiesTab:"Health Facilities", educationInstitutionsTab:"Education Institutions", primarySchoolsTab:"Govt. Primary Schools",medicalCollegesTab:"Medical Colleges", gasFieldsTab:"Gas Fields",bankBranchesTab:"Bank Branches", cantonmentsTab:"Cantonments", powerPlantsTab:"Power Plants", giProductsTab:"GI Products", epzTab:"Export Processing Zones", weatherStationsTab:"Weather Stations", thanasTitle:"Thanas (Police Stations)", postcodesTitle:"Postcodes", postcodePh:"Search post office, upazila or code… e.g. 1000",
    eyebrow:"Open Data · উন্মুক্ত তথ্য", heroTitle:"Every village of Bangladesh, in one place",
    heroSub:"From division to village — complete administrative information with population, households and location. Plus nature and travel.",
    searchPh:"Search village, union, upazila… e.g. Talshahar", search:"Search", try:"Try:", skipMain:"Skip to main content", close:"Close",
    filterPh:"Search this list…", loadMore:"Load more", prev:"Previous", next:"Next", page:"Page", massgravesTitle:"Killing Fields & Mass Graves",
    footer:"Sources", lastUpdated:"Last updated: 28 December 2026",
    cityAreas:"City Areas", muniAreas:"Municipality Areas",
    footMission:"The administrative structure of Bangladesh from division to village, plus rivers, haors, tourist places, post offices, railway stations and universities — relational, every place linked to its parent place. What is listed with us is what is shown; no uncertain information has been filled in by guessing.",
    footQuick:"Quick Links", footHome:"Home", footSitemap:"Sitemap", footLists:"Lists",
    footTrust:"Trust & Legal", footPrivacy:"Privacy Policy", footTerms:"Terms of Service",
    footDisclaimer:"Disclaimer", footEditorial:"Editorial & Fact-Checking Policy",
    footContact:"Contact", footIssues:"Report an error (GitHub Issues)",
    footCopyright:"© 2026 Bangladesh Geo — Sharif Uddin Jumman (Jummania). All rights reserved.",
    footLicence:"Data CC BY 4.0 (credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/) · Code Apache 2.0",
    divisions:"Divisions", districts:"Districts", upazilas:"Upazilas", unions:"Unions", villages:"Villages",
    "city-corporations":"City Corporations", "city-areas":"City Areas", municipalities:"Municipalities",
    "municipality-areas":"Municipality Areas", "special-units":"Special Units", "mass-graves":"Killing Fields & Mass Graves", postcodes:"Postcodes", thanas:"Thanas", "post-offices":"Post Offices", "tourist-places":"Tourist Places", rivers:"Rivers", haors:"Haors", bils:"Bils", islands:"Islands", chars:"Chars", hills:"Hills", waterfalls:"Waterfalls", forests:"Forests & National Parks", "railway-stations":"Railway Stations", airports:"Airports", ports:"River Ports", universities:"Universities", "health-facilities":"Health Facilities", "education-institutions":"Education Institutions", "primary-schools":"Govt. Primary Schools", "medical-colleges":"Medical Colleges", "gas-fields":"Gas Fields", "bank-branches":"Bank Branches", cantonments:"Cantonments", "power-plants":"Power Plants", "gi-products":"GI Products", "export-processing-zones":"Export Processing Zones", "weather-stations":"Weather Stations",
    level:"Level", teachers:"Teachers", students:"Students", bank:"Bank", population:"Population", households:"Households", formedYear:"Formed year", map:"View on map", osm:"OpenStreetMap",
    results:"results", total:"Total", showing:"Showing", loading:"Loading…",
    none:"Nothing found.", error:"Could not load data. Please try again.",
    open:"Open →", detail:"Details →", ward:"Ward", thana:"Thana", mauza:"Mauza",
    allDivisions:"All divisions", allCity:"All city corporations",
    allMuni:"All municipalities", searchFor:"Results for", mapTitle:"Map", loadMap:"Load map", approxMap:"No own coordinates — approximate parent-area location", noLocation:"Coordinates not available", division:"Division", district:"District", upazila:"Upazila", union:"Union", cityCorporation:"City Corporation", river:"River", establishedYear:"Established", postcode:"Postcode", status:"Status", type:"Type", coordinates:"Coordinates", lengthKm:"Length (km)", parentRiver:"Parent River", flowingUpazilas:"Flowing Upazilas", areaHa:"Area (hectares)", heightM:"Height (m)", sourceMouth:"Source mouth", outfallMouth:"Outfall mouth", stationCode:"Station code", iata:"IATA", seats:"Seats", discoveryYear:"Discovered", fuel:"Fuel", owner:"Owner/Operator", ownership:"Ownership", capacityMw:"Capacity (MW)", registrationNo:"Registration no.", applicationYear:"Application", areaAcres:"Area (acres)", beds:"Beds", government:"Government" }
};
let lang = new URLSearchParams(location.search).get("lang") || storeGet("geo-lang") || "bn";
let currentTab = "browse", currentSearch = "", applyingURL = false;
const TABLES = ["divisions","districts","upazilas","unions","villages","city-corporations","city-areas","municipalities","municipality-areas","special-units","mass-graves","postcodes","thanas","post-offices","tourist-places","rivers","haors","bils","islands","chars","hills","waterfalls","forests","railway-stations","airports","ports","universities","health-facilities","education-institutions","primary-schools","medical-colleges","gas-fields","gi-products","export-processing-zones","weather-stations","education-institutions","bank-branches","cantonments","power-plants"];
const TAB_TABLE = { browse:"divisions", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages", city:"city-corporations", "city-areas":"city-areas", municipality:"municipalities", "municipality-areas":"municipality-areas", massgraves:"mass-graves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", tourist:"tourist-places", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", hills:"hills", waterfalls:"waterfalls", forests:"forests", "railway-stations":"railway-stations", airports:"airports", ports:"ports", universities:"universities", "health-facilities":"health-facilities", "education-institutions":"education-institutions", "medical-colleges":"medical-colleges", "gas-fields":"gas-fields", "bank-branches":"bank-branches", cantonments:"cantonments", "power-plants":"power-plants", "gi-products":"gi-products", "export-processing-zones":"export-processing-zones", "weather-stations":"weather-stations", "medical-colleges":"medical-colleges", "gas-fields":"gas-fields", "gi-products":"gi-products", "export-processing-zones":"export-processing-zones", "weather-stations":"weather-stations", "primary-schools":"primary-schools", special:"special-units" };
const TABLE_TAB = { divisions:"browse", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages",
  "city-corporations":"city", "city-areas":"city-areas", municipalities:"municipality", "municipality-areas":"municipality-areas",
  "special-units":"special", "mass-graves":"massgraves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", "tourist-places":"tourist", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", hills:"hills", waterfalls:"waterfalls", forests:"forests", "railway-stations":"railway-stations", airports:"airports", ports:"ports", universities:"universities", "health-facilities":"health-facilities" , "education-institutions":"education-institutions", "primary-schools":"primary-schools" , "bank-branches":"bank-branches", cantonments:"cantonments", "power-plants":"power-plants" };
let routeTable = null, routeId = null, routeParams = {}, routePage = 1, routePerPage = PAGE;
function clampPerPage(v){const n=parseInt(v,10);return Number.isNaN(n)?PAGE:Math.max(5,Math.min(n,100));} // perPage=0 -> 5, same as API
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
/* History/scroll: SPA swaps are async, so the browser's automatic scroll
   restoration fires on the OLD content before the swap and the restored
   offset is then clamped/lost. Manual mode + scrollY saved in each
   history entry, restored after the swap completes. */
if("scrollRestoration" in history) history.scrollRestoration = "manual";
let spaRenderedPath = location.pathname + location.search;
function saveScroll(y = window.scrollY){
  try{ history.replaceState({ spa: true, scrollY: y }, "",
    location.pathname + location.search + location.hash); }catch(e){}
}
// Lightweight (2026-12-28): replaceState on every animation frame
// while scrolling churned the main thread on low-end phone/PC.
// Save once scrolling settles; navigation saves explicitly anyway.
let scrollSaveTimer = null;
window.addEventListener("scroll", () => {
  if(scrollSaveTimer) return;
  scrollSaveTimer = setTimeout(() => { scrollSaveTimer = null; saveScroll(); }, 250);
}, { passive: true });
// CSS scroll-behavior:smooth would animate history scroll restoration
// (a long glide on Back); programmatic jumps must be instant.
function scrollYTo(y){ window.scrollTo({ top: y, behavior: "instant" }); }
function scrollToHash(hash){
  if(!hash) return false;
  let id = hash.slice(1);
  try{ id = decodeURIComponent(id); }catch(e){}
  const el = id && document.getElementById(id);
  if(!el) return false;
  el.scrollIntoView();
  return true;
}
function syncURL(push=true){
  if(applyingURL) return;
  const url = routeURL();
  if(url !== location.pathname + location.search){
    if(push) saveScroll();
    history[push?"pushState":"replaceState"]({ spa: true, scrollY: push ? 0 : window.scrollY },"",url);
    spaRenderedPath = url;
  }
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
const bnNum = num; // TABLE_COLS numeric cells call bnNum (was undefined: JS-on river/haor tables crashed)
const totalCount = total => `${t("total")} <strong>${num(total)}${lang === "bn" ? "টি" : ""}</strong>`;
const resultsCount = total => lang === "bn"
  ? `${t("total")} <strong>${num(total)}টি</strong> ${t("results")}`
  : `${t("total")} <strong>${num(total)}</strong> ${t("results")}`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nameOf = r => lang === "bn" ? (r.name_bn || r.name_en || "—") : (r.name_en || r.name_bn || "—");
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

// fetch with a deadline: on a stalled connection the promise rejects
// (name "TimeoutError") instead of hanging the UI forever. Network-level
// failures are marked err.network so navigation can stay on the current
// page with a toast instead of destroying it via full navigation.
async function fetchT(url, opts = {}, ms = 15000) {
  const ctl = ("AbortController" in window) ? new AbortController() : null;
  let timer = null, timedOut = false;
  if (ctl) {
    if (opts.signal) {
      if (opts.signal.aborted) ctl.abort();
      else opts.signal.addEventListener("abort", () => ctl.abort(), { once: true });
    }
    timer = setTimeout(() => { timedOut = true; ctl.abort(); }, ms);
  }
  try {
    return await fetch(url, ctl ? { ...opts, signal: ctl.signal } : opts);
  } catch (e) {
    if (timedOut) { const err = new Error("timeout"); err.name = "TimeoutError"; err.network = true; throw err; }
    if (e && e.name === "AbortError") throw e; // superseded navigation
    if (e) e.network = true; // TypeError: offline / DNS / connection reset
    throw e;
  } finally { if (timer) clearTimeout(timer); }
}
async function api(path) {
  const res = await fetchT(API_BASE + path);
  if (!res.ok) throw new Error("API " + res.status);
  return res.json();
}
function toast(msg) {
  const el = $("toast"); if (!el) return; el.textContent = msg; el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 4200);
}
const loadingHTML = () => `<div class="loading"><div class="spinner"></div>${t("loading")}</div>`;

// Detail URL slug mirrors lib/page.js: /<table>/<id>/<name-en-slug>;
// no name_en -> plain /<table>/<id> (never transliterated).
const slugOf = nameEn => {
  if (!nameEn) return null;
  const slug = String(nameEn).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/&/g, " and ").replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || null;
};
const detailPath = (table, id, nameEn) =>
  "/" + table + "/" + id + (slugOf(nameEn) ? "/" + slugOf(nameEn) : "");
const placeLink = (table, id, label, nameEn) => id != null && label
  ? `<a class="place-link" href="${detailPath(table, id, nameEn)}" data-place-table="${table}" data-place-id="${id}">${esc(label)}</a>`
  : esc(label || "");
// Dynamic table columns: no generic "তথ্য" column — each table shows the
// fields it actually has, under their own names (মৌজা, গঠিত বছর, ওয়ার্ড…),
// matching the server-rendered table.
const TYPE_BN = { government:"সরকারি প্রাথমিক বিদ্যালয়", nationalized:"সদ্য জাতীয়করণকৃত বিদ্যালয়", experimental:"পরীক্ষণ বিদ্যালয়", mass_grave:"গণকবর", killing_field:"বধ্যভূমি", boddhobhumi:"বধ্যভূমি",
  torture_centre:"নির্যাতন কেন্দ্র", genocide_site:"গণহত্যার স্থান",
  forest_range:"বন রেঞ্জ", cantonment:"সেনানিবাস", forest:"বন", national_park:"জাতীয় উদ্যান",
  wildlife_sanctuary:"বন্যপ্রাণী অভয়ারণ্য", ecopark:"ইকোপার্ক", safari_park:"সাফারি পার্ক",
  other:"অন্যান্য", detached_char:"বিচ্ছিন্ন চর", attached_char:"সংলগ্ন চর", sea:"সমুদ্রবন্দর",
  river:"নদীবন্দর", land:"স্থলবন্দর", international:"আন্তর্জাতিক", domestic:"অভ্যন্তরীণ",
  domestic_prior_approval:"অভ্যন্তরীণ (পূর্বানুমতি)", domestic_no_service:"অভ্যন্তরীণ (সেবা নেই)",
  under_construction:"নির্মাণাধীন", railway_station:"রেলস্টেশন", public:"সরকারি",
  private:"বেসরকারি", cbhe:"সিবিএইচই", planned:"প্রস্তাবিত", epz:"রপ্তানি প্রক্রিয়াকরণ অঞ্চল", school:"স্কুল", college:"কলেজ", school_college:"স্কুল ও কলেজ", madrasa:"মাদ্রাসা", technical:"কারিগরি", professional:"প্রফেশনাল", public_university:"সরকারি বিশ্ববিদ্যালয়", private_university:"বেসরকারি বিশ্ববিদ্যালয়", economic_zone:"অর্থনৈতিক অঞ্চল" };
const TYPE_EN = { government:"Govt. Primary School", nationalized:"Newly Nationalized School", experimental:"Experimental School", international:"International", domestic:"Domestic", public:"Public",
  private:"Private", cantonment:"Cantonment", ecopark:"Ecopark", other:"Other", planned:"Planned", cbhe:"CBHE", domestic_prior_approval:"Domestic (prior approval)",
  domestic_no_service:"Domestic (no service)", under_construction:"Under construction",
  sea:"Sea port", river:"River port", land:"Land port", railway_station:"Railway station",
  national_park:"National park", wildlife_sanctuary:"Wildlife sanctuary",
  safari_park:"Safari park", forest_range:"Forest range", detached_char:"Detached char",
  attached_char:"Attached char", mass_grave:"Mass grave", killing_field:"Killing field",
  torture_centre:"Torture centre", genocide_site:"Genocide site",
  boddhobhumi:"Killing field", forest:"Forest", epz:"Export processing zone", school:"School", college:"College", school_college:"School & College", madrasa:"Madrasa", technical:"Technical", professional:"Professional", public_university:"Public University", private_university:"Private University", economic_zone:"Economic zone" };
const LEVEL_BN={secondary:'মাধ্যমিক',dakhil:'দাখিল',higher_secondary:'উচ্চ মাধ্যমিক',junior_secondary:'নিম্ন মাধ্যমিক',alim:'আলিম',fazil:'ফাজিল',degree_pass:'ডিগ্রি (পাস)',h_s_c_b_m_t:'HSC (বিএমটি)',degree_honors:'ডিগ্রি (অনার্স)',govt_primary_pre_to_eight:'সরকারি প্রাথমিক (প্রাক-অষ্টম)',diploma:'ডিপ্লোমা',s_s_c_vocational:'SSC (ভোকেশনাল)',masters:'মাস্টার্স',kamil:'কামিল',national_skillfull_basic_360:'জাতীয় দক্ষতামান বেসিক ৩৬০',national_skilful_basic_trade:'জাতীয় দক্ষতামান বেসিক ট্রেড',h_s_c_vocational_independent:'HSC (ভোকেশনাল, স্বতন্ত্র)',h_s_c_b_m_independent:'HSC (বিএম, স্বতন্ত্র)',s_s_c_vocational_independent:'SSC (ভোকেশনাল, স্বতন্ত্র)',polytechnic_institute:'পলিটেকনিক ইনস্টিটিউট',technical_school_and_college:'টেকনিক্যাল স্কুল ও কলেজ',one_year_certificate:'এক বছর মেয়াদি সার্টিফিকেট',nurshing_college:'নার্সিং কলেজ',nursing_training_institute:'নার্সিং প্রশিক্ষণ ইনস্টিটিউট',textile_institute:'টেক্সটাইল ইনস্টিটিউট',textile_technology_college:'টেক্সটাইল প্রযুক্তি কলেজ',institute_of_technology:'প্রযুক্তি ইনস্টিটিউট',institute_of_health_technology:'স্বাস্থ্য প্রযুক্তি ইনস্টিটিউট',agriculture_diploma:'কৃষি ডিপ্লোমা',agriculture_training_institute:'কৃষি প্রশিক্ষণ ইনস্টিটিউট',fazil_pass:'ফাজিল (পাস)',law_college:'আইন কলেজ',unani_and_auvedic_college:'ইউনানী ও আয়ুর্বেদিক কলেজ',homeopathic_college:'হোমিওপ্যাথিক কলেজ',diploma_in_commerce:'ডিপ্লোমা ইন কমার্স',art_college:'চারুকলা কলেজ',vtti:'ভোকেশনাল টিচার্স ট্রেনিং ইনস্টিটিউট',technical_training_center:'কারিগরি প্রশিক্ষণ কেন্দ্র',library_and_information_science:'গ্রন্থাগার ও তথ্য বিজ্ঞান',other:'অন্যান্য'};
const typeLabel = r => (lang === "bn"
  ? (r.type_bn || (Array.isArray(r.type) ? r.type.map(x => TYPE_BN[x] || x).join(", ")
     : (TYPE_BN[r.type] || r.type)))
  : (Array.isArray(r.type) ? r.type.map(x => TYPE_EN[x] || x.replace(/_/g, " ")).join(", ")
     : r.type ? (TYPE_EN[r.type] || r.type.replace(/_/g, " "))
     : ({"মেট্রোপলিটন থানা":"Metropolitan thana","নন-মেট্রোপলিটন থানা":"Non-metropolitan thana"}[r.type_bn] || null))) || null;
// River mouth text links to search for that name (server links the
// exact-unique river detail directly; JS rows carry no river index).
const mouthCell = v => v && v !== "—"
  ? `<a href="/search?q=${encodeURIComponent(v)}#results">${esc(v)}</a>` : "—";
const FILTERABLE = {"special-units":["type"],"mass-graves":["type"],thanas:["type_bn"],
  "post-offices":["type"],chars:["type","area_ha"],forests:["type","area_ha","established_year"],"railway-stations":["type"],
  airports:["type"],ports:["type","status"],islands:["status","area_ha"],"health-facilities":["type","is_private","beds"],
  "education-institutions":["type","level","management","is_mpo","post_office_en"],
  "primary-schools":["type","teachers","students","capacity_mw"],"bank-branches":["bank_en"],"medical-colleges":["type"],
  "gas-fields":["status","discovery_year"],"power-plants":["fuel","owner_en","ownership","status","capacity_mw"],"gi-products":["application_year","certificate_year"],
  "export-processing-zones":["type","status","established_year","area_acres"],
  "weather-stations":["established_year","altitude_m"],
  divisions:["formed_year"],districts:["formed_year"],upazilas:["formed_year"],
  "city-corporations":["formed_year"],"city-areas":["ward"],"municipality-areas":["ward"],
  rivers:["length_km","source_mouth","outfall_mouth"],haors:["area_ha"],bils:["area_ha"],
  hills:["height_m"],universities:["type","established_year"]};
const filterCell = (table, field, value, label) => {
  if (value == null || label == null) return null;
  if (!(FILTERABLE[table] || []).includes(field)) return esc(label);
  return `<a href="/${table}?${field}=${encodeURIComponent(value)}${lang === "en" ? "&lang=en" : ""}#table-main">${esc(label)}</a>`;
};
const textCell = v => { if (Array.isArray(v)) v = v.join(", ");
  if (typeof v === "boolean") v = v ? (lang === "bn" ? "হ্যাঁ" : "Yes") : (lang === "bn" ? "না" : "No");
  if (v && typeof v === "object") v = Object.values(v).filter(x => x != null && typeof x !== "object").join(" · ");
  return v ? esc(v) : null; };
const parentCell = (map, table, id) => id != null && parentName(map, id)
  ? placeLink(table, id, parentName(map, id), parentMaps[map][id] && parentMaps[map][id].name_en) : null;
const namedCell = (table, id, bn, en) => {
  const label = lang === "bn" ? (bn || en) : (en || bn);
  return id != null && label ? placeLink(table, id, label, en) : null;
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
// Secondary-name column is standard on every table (name_bn + name_en,
// Jumman 2026-12-27) — dash where the name is missing, column kept.
const nearestParentCell = (r, table) => {
  const np = r.nearest_parent;
  // এলাকা=জেলা duplicate (round 52): district-level nearest parent is
  // already in the জেলা column beside it — dash marks no smaller parent.
  if (np && np.table === "districts") return null;
  if (np) {
    const label = lang === "bn" ? (np.name_bn || np.name_en) : (np.name_en || np.name_bn);
    if (np.id != null) return placeLink(np.table, np.id, label, np.name_en);
    if (Array.isArray(np.ids) && np.ids.length && parentMaps[np.table]) {
      const links = np.ids.map(id => parentCell(np.table, np.table, id)).filter(Boolean);
      if (links.length === np.ids.length) return links.join(", ");
    }
    return textCell(label);
  }
  return parentCell("unions", "unions", r.union_id)
    || parentCell("thanas", "thanas", r.thana_id)
    || parentCell("upazilas", "upazilas", r.upazila_id)
    || parentCell("divisions", "divisions", r.division_id);
};
const junctionUpazilaCol = key => [key, r => (r.upazila_ids || []).map(id => parentCell("upazilas", "upazilas", id)).filter(Boolean).join(", ") || null, "nearest_parent"];
const junctionDistrictCol = ["district", r => (r.district_ids || []).map(id => parentCell("districts", "districts", id)).filter(Boolean).join(", ") || null, "district"];
const formedCol = ["formedYear", r => r.formed_year ? esc(lang === "bn" ? bnDigits(r.formed_year) : r.formed_year) : null, "formed_year"];
const upazilaCol = ["upazila", r => parentCell("upazilas", "upazilas", r.upazila_id) || textCell(r.upazila_en), "upazila"];
const districtCol = ["district", r => parentCell("districts", "districts", r.district_id), "district"];
const divisionCol = ["division", r => parentCell("divisions", "divisions", r.division_id), "division"];
const mauzaCol = ["mauza", r => (r.mauza_en || r.mouza) ? `<a href="/search?q=${encodeURIComponent(String(r.mauza_en || r.mouza).replace(/\*$/, ""))}#results">${esc(r.mauza_en || r.mouza)}</a>` : null, "mauza"];
const wardCol = ["ward", r => textCell(r.ward), "ward"];
const typeCol = ["type", r => textCell(typeLabel(r)), "type"];
const STATUS_BN = {proposed:"প্রস্তাবিত", closed:"বন্ধ", suspended:"স্থগিত", vanished:"হারিয়ে গেছে (নিমজ্জিত)", existing:"বিদ্যমান", declared:"ঘোষিত", operational:"চালু", operational_bot:"চালু (BOT)", declared_not_operational:"ঘোষিত, চালু হয়নি", declared_awaiting_activation:"ঘোষিত, চালুর অপেক্ষায়", declared_reconstruction:"ঘোষিত (পুনর্গঠনাধীন)", declared_closed_awaiting_reopening:"ঘোষিত, বন্ধ — পুনরায় চালুর অপেক্ষায়", under_construction:"নির্মাণাধীন", producing:"উৎপাদন চলছে", postponed:"স্থগিত", not_started:"শুরু হয়নি", operating:"চালু", test_run:"পরীক্ষামূলক চালু", under_development:"উন্নয়নাধীন", planned:"প্রস্তাবিত"};
const FUEL_BN={gas:"গ্যাস",coal:"কয়লা",hfo:"ফার্নেস অয়েল (HFO)",hsd:"ডিজেল (HSD)",gas_hsd:"গ্যাস/ডিজেল",hydro:"জলবিদ্যুৎ",solar:"সৌর",wind:"বায়ু",nuclear:"পারমাণবিক"};
const FUEL_EN={gas:"Gas",coal:"Coal",hfo:"Furnace oil (HFO)",hsd:"Diesel (HSD)",gas_hsd:"Gas/Diesel",hydro:"Hydro",solar:"Solar",wind:"Wind",nuclear:"Nuclear"};
const OWN_BN={government:"সরকারি",private:"বেসরকারি",joint_venture:"যৌথ উদ্যোগ"};
const OWN_EN={government:"Government",private:"Private",joint_venture:"Joint venture"};
const STATUS_EN = {proposed:"Proposed", closed:"Closed", suspended:"Suspended", vanished:"Vanished (submerged)", existing:"Existing", declared:"Declared", operational:"Operational", operational_bot:"Operational (BOT)", declared_not_operational:"Declared, not operational", declared_awaiting_activation:"Declared, awaiting activation", declared_reconstruction:"Declared (under reconstruction)", declared_closed_awaiting_reopening:"Declared, closed — awaiting reopening", under_construction:"Under construction", producing:"Producing", postponed:"Postponed", not_started:"Not started", operating:"Operating", under_development:"Under development", planned:"Planned"};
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
  "special-units": [upazilaCol, districtCol, typeCol],
  "mass-graves": [districtCol, typeCol],
  postcodes: [["postcode", r => r.postcode ? `<a href="${detailPath("postcodes", r.id, r.name_en)}">${esc(r.postcode)}</a>` : null, "postcode"], upazilaCol, districtCol],
  thanas: [districtCol, typeCol],
  "post-offices": [["thana", r => namedCell("thanas", r.thana_id, r.thana_bn, r.thana_en), "thana"], upazilaCol, districtCol,
    ["postcode", r => r.postcode_id && r.postcode ? `<a href="${detailPath("postcodes", r.postcode_id, null)}">${esc(r.postcode)}</a>` : textCell(r.postcode), "postcode"], typeCol],
  "tourist-places": [districtCol],
  rivers: [["parentRiver", r => namedCell("rivers", r.parent_river_id, r.parent_river_bn, r.parent_river_en), "parent_river"],
    ["flowingUpazilas", r => (r.upazila_ids || []).map(id => parentCell("upazilas", "upazilas", id)).filter(Boolean).join(", ") || null, "nearest_parent"],
    ["lengthKm", r => textCell(r.length_km != null ? bnNum(r.length_km) : "—"), "length_km"], ["sourceMouth", r => mouthCell(r.source_mouth), "source_mouth"], ["outfallMouth", r => mouthCell(r.outfall_mouth), "outfall_mouth"]],
  haors: [junctionUpazilaCol("flowingUpazilas"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  bils: [junctionUpazilaCol("flowingUpazilas"), junctionDistrictCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  islands: [junctionUpazilaCol("upazila"), junctionDistrictCol, statusCol],
  chars: [junctionUpazilaCol("upazila"), junctionDistrictCol, typeCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  hills: [junctionUpazilaCol("upazila"), junctionDistrictCol, ["heightM", r => textCell(r.height_m != null ? bnNum(r.height_m) : "—"), "height_m"]],
  waterfalls: [junctionUpazilaCol("upazila"), junctionDistrictCol],
  forests: [junctionUpazilaCol("upazila"), junctionDistrictCol, typeCol, ["areaHa", r => textCell(r.area_ha != null ? bnNum(r.area_ha) : "—"), "area_ha"]],
  "railway-stations": [junctionDistrictCol, ["stationCode", r => textCell(r.station_code), "station_code"]],
  airports: [junctionDistrictCol, typeCol, ["iata", r => textCell(r.iata), "iata"]],
  ports: [junctionDistrictCol, typeCol, statusCol],
  "health-facilities": [districtCol, typeCol, ["government", r => textCell(r.is_private == null ? "—" : (r.is_private ? (lang === "bn" ? "না" : "No") : (lang === "bn" ? "হ্যাঁ" : "Yes"))), "is_government"], ["beds", r => textCell(r.beds != null ? (lang === "bn" ? bnDigits(r.beds) : String(r.beds)) : "—"), "beds"]],
  "education-institutions": [districtCol, typeCol, ["level", r => textCell(r.level ? (lang === "bn" ? (LEVEL_BN[r.level] || r.level) : r.level.replace(/_/g, " ")) : "—"), "level"]],
  "primary-schools": [districtCol, typeCol, ["teachers", r => textCell(r.teachers != null ? num(r.teachers) : "—"), "teachers"], ["students", r => textCell(r.students != null ? num(r.students) : "—"), "students"]],
  "power-plants": [districtCol, ["fuel", r => filterCell("power-plants","fuel",r.fuel, lang==="en"?FUEL_EN[r.fuel]:FUEL_BN[r.fuel]), "fuel"], ["owner", r => filterCell("power-plants","owner_en",r.owner_en,r.owner_en||"—"), "owner_en"], ["ownership", r => filterCell("power-plants","ownership",r.ownership, lang==="en"?OWN_EN[r.ownership]:OWN_BN[r.ownership]), "ownership"], statusCol, ["capacityMw", r => textCell(r.capacity_mw != null ? (lang === "bn" ? bnDigits(r.capacity_mw) : String(r.capacity_mw)) : "—"), "capacity_mw"]],
  cantonments: [districtCol],
  "bank-branches": [districtCol, ["bank", r => filterCell("bank-branches", "bank_en", r.bank_en, r.bank_en || "—"), "bank_en"]],
  "medical-colleges": [districtCol, typeCol, ["seats", r => textCell(r.seats != null ? (lang === "bn" ? bnDigits(r.seats) : String(r.seats)) : "—"), "seats"]],
  "gas-fields": [districtCol, statusCol, ["discoveryYear", r => textCell(r.discovery_year != null ? (lang === "bn" ? bnDigits(r.discovery_year) : String(r.discovery_year)) : "—"), "discovery_year"]],
  "gi-products": [districtCol, ["registrationNo", r => textCell(r.registration_no != null ? (lang === "bn" ? bnDigits(r.registration_no) : String(r.registration_no)) : "—"), "registration_no"], ["applicationYear", r => textCell(r.application_year != null ? (lang === "bn" ? bnDigits(r.application_year) : String(r.application_year)) : "—"), "application_year"]],
  "export-processing-zones": [districtCol, typeCol, statusCol, ["establishedYear", r => textCell(r.established_year != null ? (lang === "bn" ? bnDigits(r.established_year) : String(r.established_year)) : "—"), "established_year"], ["areaAcres", r => textCell(r.area_acres != null ? (lang === "bn" ? bnDigits(r.area_acres) : String(r.area_acres)) : "—"), "area_acres"]],
  "weather-stations": [districtCol, ["establishedYear", r => textCell(r.established_year != null ? (lang === "bn" ? bnDigits(r.established_year) : String(r.established_year)) : "—"), "established_year"]],
  universities: [junctionDistrictCol, typeCol, ["establishedYear", r => textCell(r.established_year != null ? (lang === "bn" ? bnDigits(r.established_year) : String(r.established_year)) : "—"), "established_year"]],
};
// Tables with no population/households of their own get no such columns.
const NUM_COLS = new Set(["formed_year","ward","postcode","length_km","area_ha","height_m","established_year","station_code","iata","beds","seats","discovery_year","registration_no","application_year","area_acres","teachers","students"]); // round 53 parity
const NO_POP = new Set(["mass-graves", "postcodes", "thanas", "post-offices", "tourist-places", "rivers", "haors", "bils", "islands", "chars", "hills", "waterfalls", "forests", "railway-stations", "airports", "ports", "universities", "health-facilities", "medical-colleges", "gas-fields", "gi-products", "export-processing-zones", "weather-stations", "education-institutions", "primary-schools","bank-branches","cantonments","power-plants"]);
function cardHTML(table, r, clickableLabel) {
  const pop = r.population != null ? r.population : r.population_total;
  const hh = r.households != null ? r.households : r.households_total;
  const cols = TABLE_COLS[table] || [];
  return `<tr class="card" data-table="${table}" data-id="${r.id}">`
    + `<td class="num rownum"></td>`
    + (lang === "bn"
      // Name columns never fall back to the other language: own name
      // only, dash if missing (Jumman, 2026-12-28).
      ? `<td>${r.name_bn ? `<a href="${detailPath(table, r.id, r.name_en)}">${esc(r.name_bn)}</a>` : "—"}</td>`
        + `<td>${r.name_en ? `<a href="${detailPath(table, r.id, r.name_en)}">${esc(r.name_en)}</a>` : "—"}</td>`
      : `<td>${r.name_en ? `<a href="${detailPath(table, r.id, r.name_en)}">${esc(r.name_en)}</a>` : "—"}</td>`
        + `<td>${r.name_bn ? `<a href="${detailPath(table, r.id, r.name_en)}">${esc(r.name_bn)}</a>` : "—"}</td>`)
    + (table === "ports" ? `<td>${(r.rivers || []).map(x => placeLink("rivers", x.id, lang === "bn" ? (x.name_bn || x.name_en) : (x.name_en || x.name_bn), x.name_en)).join(", ") || "—"}</td>` : "")
    + (showArea(table) ? `<td>${nearestParentCell(r, table) || "—"}</td>` : "")
    + (NO_POP.has(table) ? ""
      : `<td class="num">${pop != null ? num(pop) : "—"}</td>`
        + `<td class="num">${hh != null ? num(hh) : "—"}</td>`)
    + cols.map(([, fn, key]) => { let cell = fn(r);
        if (key === "type" && cell && cell !== "—" && !cell.includes("<a "))
          cell = Array.isArray(r.type) ? r.type.map(x => filterCell(table, "type", x, typeLabel({type: x}))).join(", ")
            : filterCell(table, r.type ? "type" : "type_bn", r.type || r.type_bn, cell);
        if (key === "status" && cell && cell !== "—" && !cell.includes("<a ") && r.status)
          cell = filterCell(table, "status", r.status, cell);
        // Repeated column values are clickable filters (Jumman, 2026-12-28).
        const REPEAT = {level:"level", ward:"ward", formed_year:"formed_year",
          established_year:"established_year", discovery_year:"discovery_year",
          application_year:"application_year", beds:"beds", seats:"seats",
          teachers:"teachers", students:"students", area_ha:"area_ha",
          area_acres:"area_acres", height_m:"height_m", length_km:"length_km"};
        if (REPEAT[key] && cell && cell !== "—" && !cell.includes("<a ") && r[REPEAT[key]] != null)
          cell = filterCell(table, REPEAT[key], r[REPEAT[key]], cell);
        if (key === "is_government" && cell && cell !== "—" && r.is_private != null)
          cell = filterCell(table, "is_private", r.is_private, cell);
        return `<td${NUM_COLS.has(key) ? ' class="num"' : ""}>${cell || "—"}</td>`; }).join("")
    + `</tr>`;
}
// Place names mentioned inside info (card parent, titles, map note) open
// that place's detail; capture phase so the card's own click does not fire.
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest(".place-link");
  if (!a) return;
  e.stopPropagation(); // let the link open that place's detail page
}, true);
// Copy-link button on every table section: JS-on copies the section's
// absolute anchor URL to the clipboard; JS-off the same element is a
// plain link to that URL. Capture phase so SPA navigation never sees it.
document.addEventListener("click", async e => {
  const a = e.target.closest && e.target.closest("a[data-copy-link]");
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const url = new URL(a.getAttribute("href"), location.href).href;
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; }
  catch (err) {
    const ta = document.createElement("textarea");
    ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
    ta.remove();
  }
  const original = a.textContent;
  a.textContent = ok ? (lang === "bn" ? "কপি হয়েছে" : "Copied")
                     : (lang === "bn" ? "কপি হয়নি" : "Copy failed");
  setTimeout(() => { a.textContent = original; }, 2000);
}, true);
// Per-list note/source line, same text as server lib/page.js SOURCES
// (round 48: JS-on showed the BBS census line under every list —
// rivers, haors, ports all claimed census as source).
const SOURCES_BN={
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
 "education-institutions":'তথ্যসূত্র: BANBEIS শিক্ষা প্রতিষ্ঠানের তালিকা ২০২৪ — স্কুল, কলেজ, মাদ্রাসা, কারিগরি, প্রফেশনাল ও বিশ্ববিদ্যালয়সহ মোট ৩৬,৫৩৪টি; নাম শুধু ইংরেজিতে, email প্রকাশ করা হয়নি। সরকারি প্রাথমিক বিদ্যালয়ের তালিকা সরকারি প্রাথমিক বিদ্যালয়সমূহে (৬৫,৫৬৯টি, IPEMIS)।',
 "primary-schools":'তথ্যসূত্র: প্রাথমিক শিক্ষা অধিদপ্তরের IPEMIS বিদ্যালয় তালিকা — সরকারি প্রাথমিক ৩৯,১৬০, সদ্য জাতীয়করণকৃত ২৬,৩৪৪, পরীক্ষণ ৬৫; মোট ৬৫,৫৬৯টি (২৮ ডিসেম্বর ২০২৬)। বেসরকারি ও কিন্ডারগার্টেন বিদ্যালয় এতে নেই।',
 "medical-colleges":'তথ্যসূত্র: স্বাস্থ্য শিক্ষা অধিদপ্তর (DGME) পোর্টাল — সরকারি ৪০, বেসরকারি ৬৮, সশস্ত্র বাহিনী ৭, মোট ১১৫টি মেডিকেল কলেজ; সর্বনিম্ন প্যারেন্ট যাচাই করা ঠিকানা থেকে।',
 "power-plants":'তথ্যসূত্র: BPDB দৈনিক বিদ্যুৎ উৎপাদন প্রতিবেদন, ২১ নভেম্বর ২০২৬ — আমাদের কাছে তালিকাভুক্ত ১৩৬টি বিদ্যুৎকেন্দ্র/ব্লক (চালু ১৩৫, রূপপুর পরীক্ষামূলক চালু), মোট ২৭,৬৪৫ মেগাওয়াট; আমদানি, ক্যাপটিভ, কমিশনিং ও মেয়াদোত্তীর্ণ কেন্দ্র ধরা হয়নি।',
 cantonments:'তথ্যসূত্র: বাংলাদেশ সেনাবাহিনীর Cantonment Locations তালিকা (২৭টি) + প্রতিরক্ষা মন্ত্রণালয়ের ২০২৫ নাম-পরিবর্তন প্রজ্ঞাপন, ISPR ও সহায়ক সূত্রে যাচাই করা আরও ৭টি — আমাদের কাছে তালিকাভুক্ত ৩৪টি; তালিকা সম্পূর্ণ বলে দাবি করা হচ্ছে না।',
 "bank-branches":'তথ্যসূত্র: বাংলাদেশ ব্যাংক — ৬১টি তফসিলি ব্যাংকের ১১,৫৩৩টি reporting branch (৩১ আগস্ট ২০২৬), প্রধান কার্যালয়সহ; নাম শুধু ইংরেজিতে, sub-branch/agent outlet নেই।',
 "gas-fields":'তথ্যসূত্র: বাংলাদেশ অর্থনৈতিক সমীক্ষা ২০২৪-ভিত্তিক NCTB তালিকার ২৯টি গ্যাসক্ষেত্র।',
 "gi-products":'তথ্যসূত্র: DPDT-এর মঞ্জুরকৃত ভৌগোলিক নির্দেশক (GI) পণ্যের তালিকা — ৬৭টি।',
 "export-processing-zones":'তথ্যসূত্র: BEPZA — চালু ৮টি EPZ ও ২টি অর্থনৈতিক অঞ্চল।',
 "weather-stations":'তথ্যসূত্র: BMD, Changing Climate of Bangladesh (২০২৪) — ৩৫টি আবহাওয়া কেন্দ্র।',
 "health-facilities":'তথ্যসূত্র: স্বাস্থ্য অধিদপ্তর (DGHS) Facility Registry — ৩৯,৪৫৮টি স্বাস্থ্য প্রতিষ্ঠান; email/mobile প্রকাশ করা হয়নি।',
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
 "education-institutions":'Source: BANBEIS list of educational institutions 2024 — schools, colleges, madrasas, technical, professional and universities, 36,534 total; English names only, email not published. For government primary schools see Govt. Primary Schools (65,569, IPEMIS).',
 "primary-schools":'Source: Directorate of Primary Education IPEMIS school directory — Govt. Primary 39,160, Newly Nationalized 26,344, Experimental 65; 65,569 total (28 December 2026). Private and kindergarten schools are not included.',
 "medical-colleges":'Source: DGME portal — 40 public, 68 private, 7 armed forces, 115 medical colleges; smallest parent from verified addresses.',
 "power-plants":'Source: BPDB Daily Electricity Generation Report, 21 November 2026 — 136 power plants/blocks listed with us (135 operating, Rooppur on test run), 27,645 MW total; imports, captive, commissioning and contract-expired plants excluded.',
 cantonments:'Source: Bangladesh Army Cantonment Locations list (27) plus 7 more verified from the Ministry of Defence 2025 renaming notification, ISPR and supporting sources — 34 listed with us; completeness is not claimed.',
 "bank-branches":'Source: Bangladesh Bank — 11,533 reporting branches of 61 scheduled banks (31 August 2026), including head offices; English names only, no sub-branches/agent outlets.',
 "gas-fields":'Source: 29 gas fields from the NCTB list based on Bangladesh Economic Survey 2024.',
 "gi-products":'Source: DPDT granted geographical indication (GI) list — 67 products.',
 "export-processing-zones":'Source: BEPZA — 8 operating EPZs and 2 economic zones.',
 "weather-stations":'Source: BMD, Changing Climate of Bangladesh (2024) — 35 weather stations.',
 "health-facilities":'Source: DGHS Facility Registry — 39,458 health facilities; email/mobile not published.',
 universities:'Note: per UGC list - 61 public, 116 private, 3 international, 1 CBHE - 181 in total; EIIN from BANBEIS list of educational institutions 2024 (155 of them; the other 26 are not in that list).',
 rivers:'Note: this list follows the official "List of Rivers of Bangladesh" (1 Boishakh 1432), jointly prepared by the Ministry of Water Resources, Ministry of Shipping, BWDB and the National River Conservation Commission — 1,415 rivers.',
};
const sourceLine = table => {
  const text = lang === "bn"
    ? (SOURCES_BN[table] || "তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।")
    : (SOURCES_EN[table] || "Source: Population and Housing Census 2022, Bangladesh Bureau of Statistics (BBS); Bengali names from the BBS geocode list.");
  return `<p class="source-line">${esc(text)}</p>`;
};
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
  const numCls = (key === "population" || key === "households" || NUM_COLS.has(key)) ? ' class="num"' : "";
  return `<th scope="col"${numCls}${aria}><a class="sort-link${active ? " active" : ""}" href="${esc(location.pathname + "?" + p + "#main")}" title="${title}">${esc(label)}<span aria-hidden="true">${arrow}</span></a></th>`;
}
function tableWrap(rows, withSource=true, start=1, table=null) {
  const cols = TABLE_COLS[table] || [];
  return `<div class="table-wrap" tabindex="0"><table class="data-table"><thead><tr>`
    + `<th scope="col" class="num">#</th>` + (lang === "bn"
      ? sortTh("নাম (বাংলা)", "name_bn") + sortTh("নাম (ইংরেজি)", "name_en")
      : sortTh("Name (English)", "name_en") + sortTh("Name (Bengali)", "name_bn"))
    + (table === "ports" ? sortTh(t("river"), "river") : "")
    + (showArea(table) ? sortTh(nearestParentLabel(table), "nearest_parent") : "")
    + (NO_POP.has(table) ? "" : sortTh(t("population"), "population") + sortTh(t("households"), "households"))
    + cols.map(([key, , sortKey]) => sortKey ? sortTh(t(key), sortKey) : `<th scope="col">${esc(t(key))}</th>`).join("")
    + `</tr></thead><tbody data-start="${start}">${rows}</tbody></table></div>${withSource ? sourceLine(table) : ""}`;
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
    : `${placeLink(LEVELS[depth - 1].table, browseStack[depth - 1].id, browseStack[depth - 1].name, browseStack[depth - 1].name_en)} — ${esc(t(level.table))}`;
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
$("browseFilter").addEventListener("input", debounce(() => { routePage=1; syncURL(false); browseRender(); }));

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
    title.innerHTML = parent ? `${placeLink(parentTable, parent.id, parent.name, parent.name_en)} — ${esc(t(childTable))}` : esc(t(parentTable));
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

/* ---------- detail ---------- */
const detailCache = new Map();
async function fetchOne(table, id) {
  if (!table || id == null) return null;
  const key = table + ":" + id;
  if (!detailCache.has(key)) {
    detailCache.set(key, api(`/${table}/${id}`).then(d => d.data)
      .catch(() => { detailCache.delete(key); return null; }));
  }
  return detailCache.get(key);
}
async function showDetail(table, id) {
  const rec = await fetchOne(table, id).catch(() => null);
  spaNavigate(detailPath(table, id, rec && rec.name_en));
}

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
    // Relevance first: API order is relevance-ranked, so a group's
    // first occurrence is its top score; then result count. Zero-result
    // tables never appear. Mirrors lib/page.js grouped search.
    const firstAt = {};
    d.data.forEach((r, i) => { if (firstAt[r.table] === undefined) firstAt[r.table] = i; });
    const groupEntries = Object.entries(groups).filter(([, rows]) => rows.length)
      .sort((a, b) => firstAt[a[0]] - firstAt[b[0]] || b[1].length - a[1].length);
    $("searchResults").innerHTML =
      `<p class="meta">${resultsCount(d.pagination.total)}</p>` +
      groupEntries.map(([table, rows]) =>
        `<h3>${esc(t(table))} (${num(rows.length)})</h3>${tableWrap(rows.map(r => cardHTML(table, r)).join(""), false, 1, table)}`
      ).join("") + pagerHTML(d.pagination) + `<p class="source-line">${lang === "bn" ? "তথ্যসূত্র: প্রতিটি তালিকার সূত্র তথ্যসূত্র পেজে দেওয়া আছে।" : "Source: each list\u2019s source is named on the Sources page."}</p>`;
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
const TAB_GROUP={browse:"admin",districts:"admin",upazilas:"admin",unions:"admin",villages:"admin",city:"admin","city-areas":"admin",municipality:"admin","municipality-areas":"admin",thanas:"admin",special:"admin",rivers:"nature",haors:"nature",bils:"nature",islands:"nature",chars:"nature",hills:"nature",waterfalls:"nature",forests:"nature","weather-stations":"nature","railway-stations":"transport",airports:"transport",ports:"transport",universities:"eduhealth","education-institutions":"eduhealth","primary-schools":"eduhealth","medical-colleges":"eduhealth","health-facilities":"eduhealth",tourist:"places",postcodes:"places","post-offices":"places",massgraves:"places",cantonments:"places","gi-products":"economy","export-processing-zones":"economy","gas-fields":"economy","bank-branches":"economy","power-plants":"economy"};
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
    const order = ["divisions","districts","upazilas","unions","villages","city-corporations","municipalities","mass-graves","postcodes","thanas","post-offices","tourist-places","rivers","haors","bils","islands","chars","hills","waterfalls","forests","railway-stations","airports","ports","universities","health-facilities","medical-colleges","gas-fields","gi-products","export-processing-zones","weather-stations"];
    $("stats").innerHTML = order.map(k =>
      `<div class="stat"><b>${num(d.counts[k])}</b><span>${esc(t(k))}</span></div>`).join("");
  } catch (e) { /* keep the shell fallback stats */ }
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  document.querySelectorAll(".brand-alt").forEach(el => el.textContent = lang === "bn" ? "Bangladesh Geo" : "বাংলাদেশ জিও");
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); el.setAttribute("aria-label", el.placeholder); });
  $("closeSearch").setAttribute("aria-label", t("close"));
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
  storeSet("geo-lang", lang);
  // Same page, other language — exactly the JS-off link target. (routeURL
  // has no route for sources/analysis/trust pages and sent users home.)
  const u = new URL(location.href);
  if (lang === "en") u.searchParams.set("lang", "en"); else u.searchParams.delete("lang");
  location.href = u.pathname + u.search + u.hash;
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
  history.replaceState({ spa: true, scrollY: window.scrollY },"",path+(out.toString()?"?"+out:"")+location.hash);
  spaRenderedPath = path+(out.toString()?"?"+out:"");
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
    const nodes=[{level:LEVELS[i].table,id:+id,name:nameOf(rec),name_en:rec.name_en}];
    let cur=rec, idx=i;
    while(idx>0){
      const parentKey=["division_id","district_id","upazila_id"][idx-1];
      const pid=cur[parentKey]; if(!pid) break;
      const prec=await fetchOne(LEVELS[idx-1].table,+pid); if(!prec) break;
      nodes.unshift({level:LEVELS[idx-1].table,id:+pid,name:nameOf(prec),name_en:prec.name_en});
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
  routePerPage=clampPerPage(p.get("perPage"));
  const segs=location.pathname.split("/").filter(Boolean).map(safeDecode);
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
    if(p.has("limit") && !p.has("perPage")) routePerPage=clampPerPage(p.get("limit"));
    const filterId={browse:"browseFilter",city:"cityFilter",municipality:"muniFilter",massgraves:"graveFilter",postcodes:"postcodeFilter",thanas:"thanaFilter",special:"specialFilter"}[currentTab];
    if(filterId && $(filterId)) $(filterId).value=q;
  } else {
    currentTab="browse"; // home "/"
  }
  if (!unifiedMode) { // legacy panes only; unified content is server-rendered
    await buildBrowseStack(routeTable, routeParams);
    async function setDrill(list,table,id){ if(!id){list.setParent(null);return;} const rec=await fetchOne(table,+id); list.setParent(rec?{id:+id,name:nameOf(rec),name_en:rec.name_en}:null); }
    await setDrill(cityList,"city-corporations",routeTable==="city-areas"?routeParams.city_corporation_id:null);
    await setDrill(muniList,"municipalities",routeTable==="municipality-areas"?routeParams.municipality_id:null);
  }
  switchTab(currentTab,false);
  applyingURL=false;
  applyLang();
  if (!unifiedMode && currentSearch) doSearch(currentSearch, true);
}
window.addEventListener("pageshow",e=>{
  // BFCache restore: content is intact, only scroll may need the saved value.
  if(e.persisted && history.state && typeof history.state.scrollY === "number")
    scrollYTo(history.state.scrollY);
});
window.addEventListener("popstate",e=>{
  const restoreY = e.state && typeof e.state.scrollY === "number" ? e.state.scrollY : null;
  const path = location.pathname + location.search;
  if(path === spaRenderedPath){
    // Hash-only entry (e.g. skip link #main): content is already correct;
    // a full SPA re-navigation would refetch, swap and lose scroll/focus.
    if(restoreY !== null) scrollYTo(restoreY);
    else if(!scrollToHash(location.hash)) scrollYTo(0);
    return;
  }
  if(document.querySelector("main .seo-prerender")) spaNavigate(path + location.hash,false,null,restoreY);
  else applyURL().then(()=>{ if(restoreY !== null) scrollYTo(restoreY); }).catch(()=>{});
});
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
  if(!isFinite(lat)||!isFinite(lon)){ el.innerHTML=""; return; }
  const d=approx?0.09:0.018;
  const bbox=`${lon-d},${lat-d},${lon+d},${lat+d}`;
  const src=`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${lat},${lon}`;
  const approxNote=approx?`<p class="map-note">${t("approxMap")}${el.dataset.approxName?` · <a class="place-link" href="${esc(el.dataset.approxHref||"#")}">${esc(el.dataset.approxName)}</a>`:""}</p>`:"";
  // Reduced data (Save-Data / prefers-reduced-data): OSM embed tiles are the
  // heaviest thing on a detail page — load only on tap.
  const reducedData=(navigator.connection&&navigator.connection.saveData)||
    (window.matchMedia&&matchMedia("(prefers-reduced-data: reduce)").matches);
  // Lightweight (2026-12-28): OSM iframe (tiles + its own JS) loads
  // only when scrolled near, not on every detail page open.
  const mapHtml=reducedData
    ?`<div class="map-wrap"><button type="button" class="btn map-load">${esc(t("loadMap"))}</button></div>`
    :`<div class="map-wrap"><iframe title="${esc(t("mapTitle"))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" data-src="${src}"></iframe></div>`;
  el.innerHTML=`<section class="detail-section"><h3>${t("mapTitle")}</h3>${approxNote}
    ${mapHtml}
    <p class="map-coords">📍 ${t("coordinates")}: ${lat}, ${lon}</p>
    <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${lat},${lon}">${t("map")} ↗</a>
    <a class="btn alt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${approx?11:14}/${lat}/${lon}">${t("osm")} ↗</a>
  </section>`;
  const loadBtn=el.querySelector(".map-load");
  if(loadBtn)loadBtn.addEventListener("click",()=>{
    loadBtn.parentElement.innerHTML=`<iframe title="${esc(t("mapTitle"))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${src}"></iframe>`;
  },{once:true});
  const frame=el.querySelector("iframe[data-src]");
  if(frame){
    const loadFrame=()=>{ if(frame.dataset.src){ frame.src=frame.dataset.src; delete frame.dataset.src; } };
    if("IntersectionObserver" in window){
      const io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); loadFrame(); } },{rootMargin:"300px"});
      io.observe(frame);
    }else loadFrame();
  }
}

/* ---------- SPA navigation (JS on): same-page sort/pager/filter fetches
   only the table fragment; other navigation fetches server HTML, swaps main
   content, pushState — no full page refresh. JS-off: normal links/forms.
   The swapped section is exactly the server-rendered .seo-prerender, so
   JS on/off show identical data. ---------- */
const spaCache = new Map();
let spaSeq = 0, spaAbort = null;
function spaUpdateRoute(url){
  const u = new URL(url, location.href);
  const urlLang = u.searchParams.get("lang") === "en" ? "en" : "bn";
  if (urlLang !== lang) { lang = urlLang; storeSet("geo-lang", lang); }
  const segs = u.pathname.split("/").filter(Boolean).map(safeDecode);
  const p = u.searchParams;
  routePage = Math.max(1, +p.get("page") || 1);
  routePerPage = clampPerPage(p.get("perPage"));
  routeTable = null; routeId = null; routeParams = {}; currentSearch = "";
  if(segs[0] === "search"){ currentSearch = p.get("q") || ""; currentTab = "browse"; }
  else if(segs.length && TABLES.includes(segs[0])){
    routeTable = segs[0]; routeId = segs[1] ? +segs[1] : null;
    currentTab = TABLE_TAB[routeTable] || currentTab;
    p.forEach((v,k)=>{ if(!["q","page","perPage","lang"].includes(k)) routeParams[k] = v; });
  } else if(segs[0] === "sources"){ currentTab = "sources"; }
  else currentTab = "browse";
  const si = $("searchInput");
  if(si) si.value = segs[0] === "search" ? currentSearch : "";
}
// JSON API link sits outside the swapped table region; refresh it from
// the target URL so it keeps mirroring filter/sort/page after SPA swaps.
function updateApiLinks(target){
  document.querySelectorAll("a[data-api-table]").forEach(a => {
    const table = a.dataset.apiTable, src = target.searchParams;
    const p = new URLSearchParams();
    if(table === "search"){
      if(src.get("q")) p.set("q", src.get("q"));
      if(src.get("perPage")) p.set("perPage", src.get("perPage"));
    } else {
      (a.dataset.apiFilters || "").split(",").filter(Boolean)
        .forEach(k => { if(src.has(k)) p.set(k, src.get(k)); });
      if(src.get("q")) p.set("q", src.get("q"));
      const suf = (target.pathname !== "/" && target.pathname.slice(1) !== table) ? "_" + table : "";
      const sort = src.get("sort" + suf), page = src.get("page" + suf);
      if(sort){ p.set("sort", sort); p.set("order", src.get("order" + suf) === "desc" ? "desc" : "asc"); }
      if(page && +page > 1) p.set("page", page);
      if(src.get("perPage") && +src.get("perPage") !== 10) p.set("perPage", src.get("perPage"));
    }
    a.setAttribute("href", "/api/" + table + (p.toString() ? "?" + p : ""));
  });
}
async function spaNavigate(url, push = true, regionName = null, restoreY = null){
  const target = new URL(url, location.href);
  const path = target.pathname + target.search;
  if(push && path === location.pathname + location.search && !target.hash) return;
  if((target.searchParams.get("lang") === "en" ? "en" : "bn") !== lang){
    location.href = path + target.hash; return;
  }
  if(push && path === location.pathname + location.search && target.hash){
    // Same page, new anchor: native hash entry, no refetch/swap.
    saveScroll();
    history.pushState({ spa: true, scrollY: window.scrollY }, "", path + target.hash);
    scrollToHash(target.hash);
    return;
  }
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
      : (target.pathname !== "/search"
          && main.querySelectorAll(".table-region").length === 1
          ? main.querySelector(".table-region") : null));
    if(target.pathname === location.pathname && existingRegion){
      const fragPath = path + (target.search ? "&" : "?") + "fragment=table"
        + (regionName ? "&region=" + encodeURIComponent(regionName) : "");
      let frag = spaCache.get("frag:" + (regionName || "") + ":" + path);
      if(!frag){
        // cache:"no-cache": revalidate instead of trusting a stored
        // response — a pre-fix self-redirect 301 (max-age=86400) cached
        // for this exact URL looped the fetch into the error toast
        // while a fresh direct /search worked (preview, 2026-12-28).
        const res = await fetchT(fragPath, { cache: "no-cache", headers: { "Accept": "text/html" },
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
          // Focus inside the swapped region (pager/sort link) would be
          // lost to <body> on replaceWith — keyboard users restart from
          // the top (round 55, grouped search pager). Remember which
          // control it was so the equivalent one can take focus after.
          const ae = document.activeElement;
          let focusKey = null;
          if(ae && existingRegion.contains(ae) && ae.tagName === "A"){
            if(ae.rel === "prev" || ae.rel === "next") focusKey = "pager:" + ae.rel;
            else if(ae.classList.contains("sort-link")){
              const sp = new URL(ae.href).searchParams;
              for(const [k, v] of sp) if(k === "sort" || k.startsWith("sort_"))
                focusKey = "sort:" + k + "=" + v;
            } else focusKey = "href:" + new URL(ae.href).pathname;
          }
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
            const u = new URL(link.getAttribute("href"), location.href);
            if(u.origin !== location.origin || u.pathname !== target.pathname) return;
            changed.forEach(k => { const v = newP.get(k);
              if(v === null) u.searchParams.delete(k); else u.searchParams.set(k, v); });
            link.setAttribute("href", u.pathname + u.search + u.hash);
          });
          spaUpdateRoute(path);
          updateApiLinks(target);
          if(push){ saveScroll(scrollY); history.pushState({ spa: true, scrollY }, "", path + target.hash); }
          spaRenderedPath = path;
          document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
          const segs = target.pathname.split("/").filter(Boolean);
          // Effective page after server clamping (page=3 of a 1-page list
          // canonicalises without page): read it from the fragment pager.
          let effPage = Math.max(1, +target.searchParams.get("page") || 1);
          const metaEl = newRegion.querySelector(".meta, .pager span");
          if(metaEl){
            const m = metaEl.textContent.replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d))
              .match(/(\d+)\s*\/\s*(\d+)/);
            if(m) effPage = Math.min(+m[1], +m[2]);
          }
          if(target.pathname === "/search")
            document.title = (lang === "bn" ? "খুঁজুন: " : "Search: ") + (target.searchParams.get("q") || "") + " — Bangladesh Geo";
          else if(segs.length === 1 && TABLES.includes(segs[0])){
            const pg = effPage;
            const base = document.title.replace(/ — (পৃষ্ঠা|Page) [^—]+$/, "");
            document.title = pg > 1
              ? base + (lang === "bn" ? " — পৃষ্ঠা " + num(pg) : " — Page " + pg)
              : base;
          }
          const canonP = new URLSearchParams();
          if(segs.length === 1 && TABLES.includes(segs[0])){
            ["division_id","district_id","upazila_id","union_id","thana_id",
             "postcode_id","city_corporation_id","municipality_id","postcode",
             "village_id","city_area_id","municipality_area_id","special_unit_id",
             "district_ids","division_ids","upazila_ids","parent_river_id",
             "type","station_code","river_ids","union_ids","thana_ids","municipality_ids"]
              .forEach(k => { if(target.searchParams.has(k)) canonP.set(k, target.searchParams.get(k)); });
            if(target.searchParams.get("sort")){
              canonP.set("sort", target.searchParams.get("sort"));
              canonP.set("order", target.searchParams.get("order") === "desc" ? "desc" : "asc");
            }
            if(effPage > 1) canonP.set("page", effPage);
            const pp = clampPerPage(target.searchParams.get("perPage"));
            if(pp !== PAGE) canonP.set("perPage", pp);
          }
          const canonBn = location.origin + target.pathname
            + (canonP.toString() ? "?" + canonP : "");
          const canonSelf = lang === "en"
            ? canonBn + (canonBn.includes("?") ? "&" : "?") + "lang=en" : canonBn;
          const canon = document.querySelector("link[rel=canonical]");
          if(canon) canon.setAttribute("href", canonSelf);
          const ogUrl = document.querySelector("meta[property='og:url']");
          if(ogUrl) ogUrl.setAttribute("content", canonSelf);
          document.querySelectorAll("link[rel=alternate][hreflang]").forEach(l => {
            const hl = l.getAttribute("hreflang");
            l.setAttribute("href", hl === "en"
              ? canonBn + (canonBn.includes("?") ? "&" : "?") + "lang=en" : canonBn);
          });
          // Language toggle sits in the header, outside main, so the
          // link rewrite above never reached it: after a grouped-search
          // pager/sort fragment its href still pointed at the pre-click
          // URL (page/sort/perPage lost on copy/middle-click; JS-off
          // preserves them). Rebuild it from the target URL exactly as
          // the server does (round 55).
          const lt = $("langToggle");
          if(lt){
            const lp = new URLSearchParams(target.searchParams);
            if(lang === "bn") lp.set("lang", "en"); else lp.delete("lang");
            lt.setAttribute("href", target.pathname + (lp.toString() ? "?" + lp : "") + target.hash);
          }
          if(focusKey){
            let fel = null;
            if(focusKey.startsWith("pager:"))
              fel = newRegion.querySelector(`.pager a[rel="${focusKey.slice(6)}"]`)
                || newRegion.querySelector(".pager");
            else if(focusKey.startsWith("sort:")){
              const [k, v] = focusKey.slice(5).split("=");
              fel = [...newRegion.querySelectorAll("a.sort-link")].find(a =>
                new URL(a.href).searchParams.get(k) === v);
            } else
              fel = [...newRegion.querySelectorAll("a[href]")].find(a =>
                new URL(a.href).pathname === focusKey.slice(5));
            if(fel){
              if(fel.tagName !== "A") fel.setAttribute("tabindex", "-1");
              fel.focus({ preventScroll: true });
            }
          }
          if(push){ if(!scrollToHash(target.hash)) scrollYTo(scrollY); }
          else if(restoreY !== null) scrollYTo(restoreY);
          else scrollToHash(target.hash);
          return;
        }
      }
      // No fragment (e.g. no child table): fall through to full swap.
    }
    let html = spaCache.get(path);
    if(!html){
      const res = await fetchT(path, { cache: "no-cache", headers: { "Accept": "text/html" },
        signal: spaAbort ? spaAbort.signal : undefined });
      if(!res.ok && res.status !== 404){
        const err = new Error("HTTP " + res.status); err.network = true; throw err;
      }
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
    unifiedMode = true;
    document.querySelectorAll(".tabpane").forEach(el => el.classList.add("hidden"));
    $("searchSection").classList.add("hidden");
      // Title + meta follow the fetched page (SEO tags stay correct)
    if(doc.title) document.title = doc.title;
    [["meta[name=description]","content"],["link[rel=canonical]","href"],
     ["meta[name=robots]","content"],
     ["meta[property='og:title']","content"],["meta[property='og:description']","content"],
     ["meta[property='og:url']","content"],["meta[property='og:locale']","content"],
     ["meta[property='og:locale:alternate']","content"],
     ["meta[name='twitter:title']","content"],
     ["meta[name='twitter:description']","content"]].forEach(([sel, attr]) => {
      const from = doc.querySelector(sel), to = document.querySelector(sel);
      if(from && to) to.setAttribute(attr, from.getAttribute(attr));
    });
    // hreflang alternates + JSON-LD follow the fetched page (search/404 have none)
    document.querySelectorAll("link[rel=alternate][hreflang]").forEach(l => l.remove());
    doc.querySelectorAll("link[rel=alternate][hreflang]").forEach(l =>
      document.head.appendChild(document.importNode(l, true)));
    document.querySelectorAll("script[type='application/ld+json']").forEach(l => l.remove());
    doc.querySelectorAll("script[type='application/ld+json']").forEach(l =>
      document.head.appendChild(document.importNode(l, true)));
    const ltFrom = doc.getElementById("langToggle"), ltTo = $("langToggle");
    if(ltFrom && ltTo){
      ltTo.setAttribute("href", ltFrom.getAttribute("href"));
      ltTo.setAttribute("hreflang", ltFrom.getAttribute("hreflang"));
      ltTo.textContent = ltFrom.textContent;
    }
    if(doc.documentElement.lang) document.documentElement.lang = doc.documentElement.lang;
    // Tab selected state from the server page (route-based, JS-off parity);
    // pages with no active tab (sources, trust, search) clear the old state.
    const activeSub = doc.querySelector(".tab-sub.active") || doc.querySelector("a.tab.active");
    markTabs(activeSub ? activeSub.dataset.tab : "");
    document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
    spaUpdateRoute(path);
    if(push){ saveScroll(scrollY); history.pushState({ spa: true, scrollY: 0 }, "", path + target.hash); }
    spaRenderedPath = path;
    embedDetailMap();
    if(push && scrollToHash(target.hash)){
      const h = node.querySelector("h2");
      if(h){ h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
    else if(samePage && push) scrollYTo(scrollY); // sort/pager/filter: stay put
    else if(push){
      const y = main.getBoundingClientRect().top + window.scrollY - 8;
      scrollYTo(Math.max(0, y));
      const h = node.querySelector("h2");
      if(h){ h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
    else if(restoreY !== null) scrollYTo(restoreY); // back/forward
    else if(!scrollToHash(target.hash)){
      const y = main.getBoundingClientRect().top + window.scrollY - 8;
      scrollYTo(Math.max(0, y));
    }
  }catch(e){
    if(e && e.name === "AbortError") return; // a newer navigation won
    if(e && e.network){ toast(t("error")); return; } // offline/timeout/5xx: stay put, retry possible
    location.href = path + target.hash; // fallback: normal navigation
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
  // Base is location.href, never location.origin: a hash-only href
  // (#table-child detail counts, #main skip link) resolved against
  // the origin becomes /#… and navigates home (Jumman, 2026-12-28).
  const url = new URL(a.getAttribute("href"), location.href);
  if(url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname === "/api" || /\.(?:xml|txt|svg|css|js)$/.test(url.pathname)) return;
  if(url.pathname === location.pathname && url.search === location.search && url.hash) return;
  e.preventDefault(); e.stopPropagation();
  const regionEl = a.closest && a.closest(".table-region");
  spaNavigate(url.pathname + url.search + url.hash, true, regionEl ? regionEl.dataset.region : null);
}, true);
document.addEventListener("submit", e => {
  const form = e.target;
  if(!form || (form.method || "get").toLowerCase() !== "get") return;
  const action = new URL(form.getAttribute("action") || location.pathname, location.href);
  if(action.origin !== location.origin || action.pathname.startsWith("/api")) return;
  e.preventDefault();
  const p = new URLSearchParams();
  new FormData(form).forEach((v, k) => { if(String(v).trim() !== "") p.set(k, v); });
  spaNavigate(action.pathname + (p.toString() ? "?" + p : "") + action.hash);
}, true);
history.replaceState({ spa: true, scrollY: window.scrollY }, "",
  location.pathname + location.search + location.hash); // keep #anchor

embedDetailMap();
applyURL().catch(()=>{}); // server-rendered page stands even if init fails
