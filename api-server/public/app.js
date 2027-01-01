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

// Only the strings JS itself injects (map section, error toast). Shell
// labels are server-rendered in the page language (BN and EN), so the
// old 78-key-per-language table here only duplicated the shell, and
// applyLang rewrote ~76 labels on every load (lightweight, 2026-12-28).
const I18N = {
 "bn": {
  "approxMap": "নিজস্ব স্থানাঙ্ক নেই — প্যারেন্ট এলাকার আনুমানিক অবস্থান",
  "coordinates": "স্থানাঙ্ক",
  "error": "তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
  "loadMap": "মানচিত্র লোড করুন",
  "map": "মানচিত্রে দেখুন",
  "mapTitle": "মানচিত্র",
  "noLocation": "স্থানাঙ্ক পাওয়া যায়নি",
  "osm": "OpenStreetMap"
 },
 "en": {
  "approxMap": "No own coordinates — approximate parent-area location",
  "coordinates": "Coordinates",
  "error": "Could not load data. Please try again.",
  "loadMap": "Load map",
  "map": "View on map",
  "mapTitle": "Map",
  "noLocation": "Coordinates not available",
  "osm": "OpenStreetMap"
 }
};
let lang = new URLSearchParams(location.search).get("lang") || storeGet("geo-lang") || "bn";
let currentTab = "browse", currentSearch = "", applyingURL = false;
const TABLES = ["divisions","districts","upazilas","unions","villages","city-corporations","city-areas","municipalities","municipality-areas","special-units","mass-graves","postcodes","thanas","post-offices","tourist-places","rivers","haors","bils","islands","chars","railway-stations","airports","ports","health-facilities","education-institutions","gas-fields","gi-products","export-processing-zones","weather-stations","bank-branches","cantonments","power-plants","hatbazars","fire-stations","bus-terminals","mouzas"];
const TAB_TABLE = { browse:"divisions", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages", city:"city-corporations", "city-areas":"city-areas", municipality:"municipalities", "municipality-areas":"municipality-areas", massgraves:"mass-graves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", tourist:"tourist-places", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", hills:"tourist-places", waterfalls:"tourist-places", "railway-stations":"railway-stations", airports:"airports", ports:"ports", universities:"education-institutions", "health-facilities":"health-facilities", "education-institutions":"education-institutions", "medical-colleges":"health-facilities", "gas-fields":"gas-fields", "bank-branches":"bank-branches", cantonments:"cantonments",mouzas:"mouzas",hatbazars:"hatbazars","fire-stations":"fire-stations","bus-terminals":"bus-terminals", "power-plants":"power-plants", "gi-products":"gi-products", "export-processing-zones":"export-processing-zones", "weather-stations":"weather-stations", "primary-schools":"education-institutions", special:"special-units" };
const TAB_QUERY = { hills:"tag=hills",
  waterfalls:"tag=waterfalls", universities:"category=university",
  "primary-schools":"category=primary_school",
  "medical-colleges":"category=medical_college" };
// Merged list tab (hills/waterfalls/edu/health) from its tag/category filter; detail
// kind is server-known only, so detail keeps the server-marked tab.
function tabForRoute(table, params, isDetail){
  if(table==="tourist-places"){
    const tag=params.get("tag");
    if(["hills","waterfalls"].includes(tag)) return tag;
    return isDetail ? null : "tourist";
  }
  if(table==="education-institutions"){
    const c=params.get("category");
    if(c==="university") return "universities";
    if(c==="primary_school") return "primary-schools";
    return isDetail ? null : "education-institutions";
  }
  if(table==="health-facilities"){
    if(params.get("category")==="medical_college") return "medical-colleges";
    return isDetail ? null : "health-facilities";
  }
  return TABLE_TAB[table] || null;
}
const TABLE_TAB = { divisions:"browse", districts:"districts", upazilas:"upazilas", unions:"unions", villages:"villages",
  "city-corporations":"city", "city-areas":"city-areas", municipalities:"municipality", "municipality-areas":"municipality-areas",
  "special-units":"special", "mass-graves":"massgraves", postcodes:"postcodes", thanas:"thanas", "post-offices":"post-offices", "tourist-places":"tourist", rivers:"rivers", haors:"haors", bils:"bils", islands:"islands", chars:"chars", "railway-stations":"railway-stations", airports:"airports", ports:"ports", "health-facilities":"health-facilities" , "education-institutions":"education-institutions", "bank-branches":"bank-branches", cantonments:"cantonments", "power-plants":"power-plants", hatbazars:"hatbazars","fire-stations":"fire-stations","bus-terminals":"bus-terminals",
  "gas-fields":"gas-fields", "gi-products":"gi-products",
  "export-processing-zones":"export-processing-zones",
  "weather-stations":"weather-stations", mouzas:"mouzas" };
let routeTable = null, routeId = null, routeParams = {}, routePage = 1, routePerPage = PAGE;
function clampPerPage(v){const n=parseInt(v,10);return Number.isNaN(n)?PAGE:Math.max(5,Math.min(n,100));} // perPage=0 -> 5, same as API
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
  el.scrollIntoView({ behavior: "instant" });
  return true;
}
const t = k => (I18N[lang] && I18N[lang][k]) || I18N.en[k] || k;
const bnDigits = s => String(s).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const numFmtIn=new Intl.NumberFormat("en-IN"),numFmtUs=new Intl.NumberFormat("en-US");
const num = n => n == null ? "—" : (lang === "bn" ? bnDigits(numFmtIn.format(Number(n))) : numFmtUs.format(Number(n)));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $ = id => document.getElementById(id);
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
function toast(msg) {
  const el = $("toast"); if (!el) return; el.textContent = msg; el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 4200);
}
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
/* ---------- tabs / language / stats ---------- */
const TAB_GROUP={browse:"admin",districts:"admin",upazilas:"admin",unions:"admin",villages:"admin",city:"admin","city-areas":"admin",municipality:"admin","municipality-areas":"admin",thanas:"admin",special:"admin",rivers:"nature",haors:"nature",bils:"nature",islands:"nature",chars:"nature",hills:"nature",waterfalls:"nature","weather-stations":"nature","railway-stations":"transport",airports:"transport",ports:"transport",universities:"eduhealth","education-institutions":"eduhealth","primary-schools":"eduhealth","medical-colleges":"eduhealth","health-facilities":"eduhealth",tourist:"places",postcodes:"places","post-offices":"places",massgraves:"places",cantonments:"places",mouzas:"admin","gi-products":"economy","export-processing-zones":"economy","gas-fields":"economy","bank-branches":"economy","power-plants":"economy",hatbazars:"economy","fire-stations":"places","bus-terminals":"transport"};
function markTabs(name){
  document.querySelectorAll(".tab-sub").forEach(b=>{const on=b.dataset.tab===name||(name==="post-offices"&&b.dataset.tab==="postcodes");b.classList.toggle("active",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  document.querySelectorAll("summary.tab").forEach(b=>b.classList.toggle("active",b.dataset.group===TAB_GROUP[name]));
  document.querySelectorAll("a.tab").forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle("active",on);b.setAttribute("aria-selected",on?"true":"false");});
}
function switchTab(name) { currentTab=name; markTabs(name); }
document.querySelectorAll("a.tab,.tab-sub").forEach(b => b.onclick = () => {
  document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
  // capture handler SPA-navigates to the tab route (JS-off: plain link)
});
document.querySelectorAll("details.tab-group").forEach(d=>d.addEventListener("toggle",()=>{
  if(d.open)document.querySelectorAll("details.tab-group[open]").forEach(o=>{if(o!==d)o.removeAttribute("open");});
}));
document.addEventListener("click",e=>{
  if(!e.target.closest||!e.target.closest("details.tab-group"))
    document.querySelectorAll("details.tab-group[open]").forEach(d=>d.removeAttribute("open"));
});


function applyLang() {
  // Shell labels/placeholders are already server-rendered in this
  // language; only the toggle target and API links need JS upkeep.
  document.documentElement.lang = lang;
  const lt=$("langToggle"); lt.textContent = lang === "bn" ? "EN" : "বাংলা";
  const lp=new URLSearchParams(location.search);
  if(lang==="bn") lp.set("lang","en"); else lp.delete("lang");
  lt.href=location.pathname+(lp.toString()?"?"+lp:"");
  $("apiLink").href = API_BASE; $("apiLink2").href = API_BASE;
  // Content is server-rendered; only shell labels follow the language.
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
    if(["hills","waterfalls",
        "universities","primary-schools","medical-colleges"].includes(tb) && id){
      location.replace("/"+tb+"/"+id); return true; // server 301 to keeper
    }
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
    if(TAB_QUERY[tab]) for(const [k,v] of new URLSearchParams(TAB_QUERY[tab])) out.set(k,v);
  } else if(q){ path="/search"; }
  if(q) out.set("q",q);
  history.replaceState({ spa: true, scrollY: window.scrollY },"",path+(out.toString()?"?"+out:"")+location.hash);
  spaRenderedPath = path+(out.toString()?"?"+out:"");
  return true;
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
  if(segs[0]==="sources"){
    currentTab="sources";
  } else if(segs[0]==="search"){
    currentSearch=q; currentTab="browse";
  } else if(segs.length && TABLES.includes(segs[0])){
    routeTable=segs[0]; routeId=segs[1]?+segs[1]:null;
    currentTab=tabForRoute(routeTable,p,!!segs[1])
      || (document.querySelector(".tab-sub.active")||{}).dataset?.tab
      || TABLE_TAB[routeTable];
    p.forEach((v,k)=>{ if(!["q","page","perPage","lang","limit","offset"].includes(k)) routeParams[k]=v; });
    if(p.has("limit") && !p.has("perPage")) routePerPage=clampPerPage(p.get("limit"));
  } else {
    currentTab="browse"; // home "/"
  }
  switchTab(currentTab);
  applyingURL=false;
  applyLang();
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


/* ---------- lazy related sections (lightweight, 2026-12-28) ----------
   Detail pages render only the first related table inline; the rest
   are placeholders (heading + count + list link, which is also the
   JS-off path). As a placeholder nears the viewport its real section
   is fetched (?fragment=table&region=…) and swapped in, so a
   division detail no longer downloads/parses 35 tables up front. */
function initLazyRegions(){
  const els=document.querySelectorAll(".table-region[data-lazy]");
  if(!els.length)return;
  const load=async el=>{
    if(el.dataset.lazyLoading||!el.isConnected)return;
    el.dataset.lazyLoading="1";
    const u=new URL(location.href);
    u.searchParams.set("fragment","table");
    u.searchParams.set("region",el.dataset.region);
    try{
      const res=await fetchT(u.pathname+u.search,{headers:{"Accept":"text/html"}});
      if(!res.ok)throw new Error("HTTP "+res.status);
      const doc=new DOMParser().parseFromString(await res.text(),"text/html");
      const region=doc.querySelector(".table-region");
      if(region&&el.isConnected)el.replaceWith(document.importNode(region,true));
      else delete el.dataset.lazyLoading;
    }catch(e){delete el.dataset.lazyLoading;}
  };
  if(!("IntersectionObserver" in window)){els.forEach(load);return;}
  const io=new IntersectionObserver(es=>{es.forEach(e=>{
    if(e.isIntersecting){io.unobserve(e.target);load(e.target);}
  });},{rootMargin:"800px"});
  els.forEach(el=>io.observe(el));
  if(location.hash){
    const t=document.getElementById(location.hash.slice(1));
    if(t&&t.dataset&&t.dataset.lazy)load(t);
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
    currentTab = tabForRoute(routeTable,p,!!segs[1]) || currentTab;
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
        // No cache:"no-cache" (Vercel CPU, 2026-12-28): it forced
        // end-to-end revalidation on every SPA navigation. Redirects
        // are browser max-age=0 now, so the cached-301 loop it guarded
        // against cannot recur; fragment/page responses carry
        // max-age=300 + long CDN s-maxage.
        const res = await fetchT(fragPath, { headers: { "Accept": "text/html" },
          signal: spaAbort ? spaAbort.signal : undefined });
        if(res.ok){
          frag = await res.text();
          if(spaCache.size >= 12) spaCache.delete(spaCache.keys().next().value);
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
          markTabs(currentTab);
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
             "type","station_code","river_ids","union_ids","thana_ids","municipality_ids",
             "tag","category","nature_kind","university_type","primary_type",
             "medical_type","char_type","forest_type","status","mouza_id"]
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
      const res = await fetchT(path, { headers: { "Accept": "text/html" },
        signal: spaAbort ? spaAbort.signal : undefined });
      if(!res.ok && res.status !== 404){
        const err = new Error("HTTP " + res.status); err.network = true; throw err;
      }
      html = await res.text();
      if(spaCache.size >= 12) spaCache.delete(spaCache.keys().next().value);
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
    initLazyRegions();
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
initLazyRegions();
applyURL().catch(()=>{}); // server-rendered page stands even if init fails
