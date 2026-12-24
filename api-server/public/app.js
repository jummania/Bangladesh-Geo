/* Bangladesh Geo UI — API base (change here if the API domain changes) */
const API_BASE = "/api";
// JS is running: remove crawler prerender so lists are not shown twice
// (keep .sources-page — that prerender IS the sources page content)
document.querySelectorAll(".seo-prerender:not(.sources-page)").forEach(el => el.remove());
const REPO_URL = "https://github.com/jummania/Bangladesh-Geo";
const PAGE = 100; // matches API default perPage

const I18N = {
  bn: { title:"বাংলাদেশ জিও", browse:"ব্রাউজ", city:"সিটি কর্পোরেশন", municipality:"পৌরসভা", massgraves:"গণকবর", postcodes:"পোস্টকোড", thanas:"থানা", thanasTitle:"থানা (পুলিশ স্টেশন)", postcodesTitle:"পোস্ট অফিস ও পোস্টকোড", postcodePh:"পোস্ট অফিস, উপজেলা বা কোড খুঁজুন… যেমন: 1000",
    eyebrow:"উন্মুক্ত তথ্য · Open Data", heroTitle:"বাংলাদেশের প্রতিটি গ্রাম, এক জায়গায়",
    heroSub:"বিভাগ থেকে গ্রাম পর্যন্ত — জনসংখ্যা, খানা, অবস্থানসহ সম্পূর্ণ প্রশাসনিক তথ্য।",
    searchPh:"গ্রাম, ইউনিয়ন, উপজেলা খুঁজুন… যেমন: তালশহর", search:"খুঁজুন", try:"চেষ্টা করুন:",
    filterPh:"এই তালিকায় খুঁজুন…", loadMore:"আরো দেখুন", prev:"← আগের", next:"পরের →", page:"পৃষ্ঠা", massgravesTitle:"গণকবর ও বধ্যভূমি",
    footer:"তথ্যসূত্র",
    divisions:"বিভাগ", districts:"জেলা", upazilas:"উপজেলা", unions:"ইউনিয়ন", villages:"গ্রাম",
    "city-corporations":"সিটি কর্পোরেশন", "city-areas":"সিটি এলাকা", municipalities:"পৌরসভা",
    "municipality-areas":"পৌর এলাকা", "special-units":"বিশেষ ইউনিট", "mass-graves":"গণকবর", postcodes:"পোস্টকোড", thanas:"থানা",
    population:"জনসংখ্যা", households:"খানা", male:"পুরুষ", female:"নারী", hijra:"হিজড়া",
    formed:"গঠিত", bbs:"BBS কোড", location:"অবস্থান", map:"মানচিত্রে দেখুন", osm:"OpenStreetMap",
    results:"ফলাফল", total:"মোট", showing:"দেখানো হচ্ছে", loading:"লোড হচ্ছে…",
    none:"কিছু পাওয়া যায়নি।", error:"তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    open:"খুলুন →", detail:"বিস্তারিত →", ward:"ওয়ার্ড", thana:"থানা", mauza:"মৌজা",
    source:"উৎস", website:"ওয়েবসাইট", govSite:"এই ইউনিয়নের গভার্নমেন্ট সাইট", allDivisions:"সব বিভাগ", allCity:"সব সিটি কর্পোরেশন",
    allMuni:"সব পৌরসভা", areas:"এলাকা", searchFor:"খোঁজা হয়েছে", parentChain:"প্যারেন্ট চেইন", details:"তথ্য", mapTitle:"মানচিত্র", approxMap:"নিজস্ব স্থানাঙ্ক নেই — প্যারেন্ট এলাকার আনুমানিক অবস্থান", noLocation:"স্থানাঙ্ক পাওয়া যায়নি", division:"বিভাগ", district:"জেলা", upazila:"উপজেলা", union:"ইউনিয়ন", village:"গ্রাম", cityCorporation:"সিটি কর্পোরেশন", cityArea:"সিটি এলাকা", municipality:"পৌরসভা", municipalityArea:"পৌর এলাকা", specialUnit:"বিশেষ ইউনিট", massGrave:"গণকবর", postcode:"পোস্টকোড", id:"আইডি", type:"ধরন", date:"তারিখ", dag:"দাগ নং", khatian:"খতিয়ান নং", coordinates:"স্থানাঙ্ক", name:"নাম", info:"তথ্য" },
  en: { title:"Bangladesh Geo", browse:"Browse", city:"City Corporations", municipality:"Municipalities", massgraves:"Mass Graves", postcodes:"Postcodes", thanas:"Thanas", thanasTitle:"Thanas (Police Stations)", postcodesTitle:"Post Offices & Postcodes", postcodePh:"Search post office, upazila or code… e.g. 1000",
    eyebrow:"Open Data", heroTitle:"Every village of Bangladesh, in one place",
    heroSub:"Division to village — complete administrative data with population, households and location.",
    searchPh:"Search village, union, upazila… e.g. Talshahar", search:"Search", try:"Try:",
    filterPh:"Filter this list…", loadMore:"Load more", prev:"← Prev", next:"Next →", page:"Page", massgravesTitle:"Mass Graves & Killing Fields",
    footer:"Sources",
    divisions:"Divisions", districts:"Districts", upazilas:"Upazilas", unions:"Unions", villages:"Villages",
    "city-corporations":"City Corporations", "city-areas":"City Areas", municipalities:"Municipalities",
    "municipality-areas":"Municipality Areas", "special-units":"Special Units", "mass-graves":"Mass Graves", postcodes:"Postcodes", thanas:"Thanas",
    population:"Population", households:"Households", male:"Male", female:"Female", hijra:"Hijra",
    formed:"Formed", bbs:"BBS code", location:"Location", map:"View on map", osm:"OpenStreetMap",
    results:"results", total:"Total", showing:"Showing", loading:"Loading…",
    none:"Nothing found.", error:"Could not load data. Please try again.",
    open:"Open →", detail:"Details →", ward:"Ward", thana:"Thana", mauza:"Mauza",
    source:"Source", website:"Website", govSite:"Government website of this union", allDivisions:"All divisions", allCity:"All city corporations",
    allMuni:"All municipalities", areas:"Areas", searchFor:"Results for", parentChain:"Parent chain", details:"Details", mapTitle:"Map", approxMap:"No own coordinates — approximate parent-area location", noLocation:"Coordinates not available", division:"Division", district:"District", upazila:"Upazila", union:"Union", village:"Village", cityCorporation:"City Corporation", cityArea:"City Area", municipality:"Municipality", municipalityArea:"Municipality Area", specialUnit:"Special Unit", massGrave:"Mass Grave", postcode:"Postcode", id:"ID", type:"Type", date:"Date", dag:"Dag no.", khatian:"Khatian no.", coordinates:"Coordinates", name:"Name", info:"Info" }
};
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem("geo-lang") || "bn";
let currentTab = "browse", currentSearch = "", detailState = null, applyingURL = false;
const TABLES = ["divisions","districts","upazilas","unions","villages","city-corporations","city-areas","municipalities","municipality-areas","special-units","mass-graves","postcodes","thanas"];
const TAB_TABLE = { browse:"divisions", city:"city-corporations", municipality:"municipalities", massgraves:"mass-graves", postcodes:"postcodes", thanas:"thanas", special:"special-units" };
const TABLE_TAB = { divisions:"browse", districts:"browse", upazilas:"browse", unions:"browse", villages:"browse",
  "city-corporations":"city", "city-areas":"city", municipalities:"municipality", "municipality-areas":"municipality",
  "special-units":"special", "mass-graves":"massgraves", postcodes:"postcodes", thanas:"thanas" };
let routeTable = null, routeId = null, routeParams = {}, routePage = 1, routePerPage = PAGE;
const shown = { browse: PAGE, city: PAGE, municipality: PAGE, massgraves: PAGE, postcodes: PAGE, thanas: PAGE, special: PAGE };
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
const num = n => n == null ? "—" : (lang === "bn" ? bnDigits(Number(n).toLocaleString("en-IN")) : Number(n).toLocaleString("en-US"));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nameOf = r => lang === "bn" ? (r.name_bn || r.name_en || "—") : (r.name_en || r.name_bn || "—");
const subName = r => lang === "bn" ? (r.name_en || "") : (r.name_bn || "");
const $ = id => document.getElementById(id);
const parentMaps = { districts: {}, upazilas: {} };
async function loadParentMaps() {
  try {
    const [d, u] = await Promise.all([api("/districts?perPage=100"), api("/upazilas?perPage=1000")]);
    d.data.forEach(r => parentMaps.districts[r.id] = r);
    u.data.forEach(r => parentMaps.upazilas[r.id] = r);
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
function infoHTML(r) {
  const f = [];
  if (r.population != null) f.push(esc(`${t("population")} ${num(r.population)}`));
  if (r.households != null) f.push(esc(`${t("households")} ${num(r.households)}`));
  if (r.formed_year) f.push(esc(`${t("formed")} ${lang === "bn" ? bnDigits(r.formed_year) : r.formed_year}`));
  if (r.ward) f.push(esc(`${t("ward")}: ${r.ward}`));
  if (r.postcode) f.push(esc(`${t("postcode")} ${r.postcode}`));
  if (r.location_text) f.push(esc(r.location_text));
  const upName = r.upazila_id ? parentName("upazilas", r.upazila_id) : (r.upazila_en || "");
  const distName = r.district_id ? parentName("districts", r.district_id) : "";
  const places = [
    upName ? placeLink("upazilas", r.upazila_id, upName) : "",
    distName ? placeLink("districts", r.district_id, distName) : "",
  ].filter(Boolean).join(", ");
  if (places) f.push(places);
  if (r.type_bn) f.push(esc(r.type_bn));
  return f.join(" · ");
}
function cardHTML(table, r, clickableLabel) {
  const bn = r.name_bn || "—", en = r.name_en || "—";
  const main = lang === "bn" ? bn : en, sub = lang === "bn" ? en : bn;
  const info = infoHTML(r);
  return `<li class="card" tabindex="0" data-table="${table}" data-id="${r.id}"><a href="/${table}/${r.id}" onclick="return false">${esc(main)}${sub && sub!=="—" ? ` (${esc(sub)})` : ""}</a>${info ? ` <span class="c-info">— ${info}</span>` : ""}</li>`;
}
// Place names mentioned inside info (card parent, titles, map note) open
// that place's detail; capture phase so the card's own click does not fire.
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest(".place-link");
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  showDetail(a.dataset.placeTable, +a.dataset.placeId);
}, true);
const sourceLine = () => `<p class="source-line">তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বিস্তারিত <a href="/sources">তথ্যসূত্র</a> পাতায়।</p>`;
function tableWrap(rows, withSource=true, start=1) {
  return `<ol class="plain-list" start="${start}">${rows}</ol>${withSource ? sourceLine() : ""}`;
}
function setRows(grid, html, start=1) {
  grid.innerHTML = html ? tableWrap(html, true, start) : `<div class="empty">${t("none")}</div>`;
}
function appendRows(grid, html) {
  const ol = grid.querySelector("ol.plain-list");
  if (ol) ol.insertAdjacentHTML("beforeend", html);
  else setRows(grid, html);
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
  meta.textContent = `${t("total")} ${num(pg.total)} · ${t("page")} ${num(pg.currentPage)}/${num(pg.totalPages || 1)} · ${t("showing")} ${num(from)}–${num(to)}`;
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
      if (reset) setRows(grid, html);
      else appendRows(grid, html);
      state.offset += d.data.length;
      meta.textContent = `${t("total")} ${num(state.total)} · ${t("showing")} ${num(state.offset)}`;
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
    const d=+b.dataset.depth; browseStack = browseStack.slice(0, d + 1); shown.browse=PAGE;
    if(d<0) setRoute("divisions"); else setRoute(LEVELS[d+1].table, null, { [LEVELS[d].filter]: browseStack[d].id });
    browseRender();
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
    setRows(grid, html, listStart(d.pagination));
    pageMeta(meta, d.pagination);
    renderPager(more, d.pagination, np => goPage(level.table, { ...browseList.state.params }, np, () => loadBrowse(level)));
    grid.querySelectorAll(".card").forEach(c => c.onclick = () => browseOpen(c.dataset.table, +c.dataset.id));
  } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
async function browseOpen(table, id) {
  const level = LEVELS.find(l => l.table === table);
  if (!level || !level.child) return showDetail(table, id);
  try {
    $("browseFilter").value = ""; shown.browse=PAGE;
    await buildBrowseStack(level.child, { [level.filter]: id });
    setRoute(level.child, null, { [level.filter]: id }); browseRender();
    $("tab-browse").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) { toast(t("error")); }
}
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
      setRows(grid, html, listStart(d.pagination));
      pageMeta(meta, d.pagination);
      renderPager(more, d.pagination, np => goPage(table, parent ? { [filterKey]: parent.id } : {}, np, () => page(true)));
      grid.querySelectorAll(".card").forEach(c => c.onclick = async () => {
        if (!parent) {
          const dd = await api(`/${parentTable}/${c.dataset.id}`);
          parent = { id: +c.dataset.id, name: nameOf(dd.data) };
          filter.value = ""; setRoute(childTable, null, { [filterKey]: parent.id }); render();
        } else showDetail(childTable, +c.dataset.id);
      });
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
    setRows(grid, html, listStart(d.pagination));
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
    setRows(grid,html,listStart(d.pagination));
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
    setRows(grid,html,listStart(d.pagination));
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
    setRows(grid,html,listStart(d.pagination));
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
  "special-units":"specialUnit", "mass-graves":"massGrave", postcodes:"postcode", thanas:"thana" };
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
async function showDetail(table, id) { detailState={table,id}; const keep = routeTable===table ? routeParams : {}; routeTable=table; routeId=id; routeParams=keep; currentTab=TABLE_TAB[table]||currentTab; syncURL();
  const drawer = $("drawer"), body = $("drawerBody");
  drawer.classList.remove("hidden");
  body.innerHTML = loadingHTML();
  try {
    const r = await fetchOne(table, id);
    if (!r) throw new Error("not found");
    if (!detailState || detailState.table !== table || detailState.id !== id) return;
    const nodes = await parentChain(table, r);
    if (!detailState || detailState.table !== table || detailState.id !== id) return;
    let html = `<span class="badge">${esc(t(table))}</span><h2>${esc(nameOf(r))}</h2>
      ${subName(r) ? `<p class="en">${esc(subName(r))}</p>` : ""}`;
    html += chainHTML(nodes);
    const kv = [];
    kv.push([t("id"), num(r.id)]);
    if (r.population != null) kv.push([t("population"), num(r.population)]);
    if (r.households != null) kv.push([t("households"), num(r.households)]);
    if (r.formed_year) kv.push([t("formed"), num(r.formed_year)]);
    if (r.postcode) kv.push([t("postcode"), `<span class="postcode">${esc(r.postcode)}</span>`]);
    if (r.bbs_code != null) kv.push([t("bbs"), esc(r.bbs_code)]);
    if (r.ward) kv.push([t("ward"), esc(r.ward)]);
    if (r.mauza_en || r.mouza) kv.push([t("mauza"), esc(r.mauza_en || r.mouza)]);
    if (r.location_text) kv.push([t("location"), esc(r.location_text)]);
    if (r.type_bn) kv.push([t("type"), esc(r.type_bn)]);
    else if (r.type) kv.push([t("type"), esc(Array.isArray(r.type) ? r.type.join(", ") : r.type)]);
    if (r.date) kv.push([t("date"), esc(r.date)]);
    if (r.dag_no) kv.push([t("dag"), esc(r.dag_no)]);
    if (r.khatian_no) kv.push([t("khatian"), esc(r.khatian_no)]);
    if (r.subdomain) kv.push([t("website"), `<a href="https://${esc(r.subdomain)}" target="_blank" rel="noopener">${esc(t(table==="unions"?"govSite":"website"))}</a>`]);
    if (kv.length) html += `<section class="detail-section"><h3>${t("details")}</h3><div class="kv">${kv.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("")}</div></section>`;
    if (r.population_male != null && r.population) {
      const m = r.population_male / r.population * 100, f = (r.population_female || 0) / r.population * 100,
            h = (r.population_hijra || 0) / r.population * 100;
      html += `<div class="popbar"><div class="m" style="width:${m}%"></div><div class="f" style="width:${f}%"></div><div class="h" style="width:${h}%"></div></div>
        <div class="legend"><span>🟢 ${t("male")} ${num(r.population_male)}</span>
        <span>🔴 ${t("female")} ${num(r.population_female)}</span>
        ${r.population_hijra ? `<span>🟡 ${t("hijra")} ${num(r.population_hijra)}</span>` : ""}</div>`;
    }
    if (r.description) html += `<p class="desc">${esc(r.description)}</p>`;
    if (r.subdomain) html += `<a class="btn alt" target="_blank" rel="noopener" href="https://${esc(r.subdomain)}">${esc(t(table==="unions"?"govSite":"website"))} ↗</a>`;
    if (r.source_url) html += `<a class="btn alt" target="_blank" rel="noopener" href="${esc(r.source_url)}">${t("source")} ↗</a>`;
    const childMap = { divisions:["districts","division_id"], districts:["upazilas","district_id"],
      upazilas:["unions","upazila_id"], unions:["villages","union_id"],
      "city-corporations":["city-areas","city_corporation_id"], municipalities:["municipality-areas","municipality_id"] };
    if (childMap[table]) html += `<div><button class="btn" id="drawerDrill" type="button">${t(childMap[table][0])} ${t("open")}</button></div>`;
    html += mapHTML(nodes);
    body.innerHTML = html;
    body.scrollTop = 0;
    body.querySelectorAll("[data-chain-table]").forEach(b => b.onclick = () =>
      showDetail(b.dataset.chainTable, +b.dataset.chainId));
    const drill = $("drawerDrill");
    if (drill) drill.onclick = () => {
      closeDrawer();
      if (["divisions","districts","upazilas","unions"].includes(table)) {
        const depth = LEVELS.findIndex(l => l.table === table);
        const lv=LEVELS[depth];
        buildBrowseStack(lv.child, { [lv.filter]: r.id }).then(() => {
          setRoute(lv.child, null, { [lv.filter]: r.id }); switchTab("browse", false); browseRender();
        });
      } else if (table === "city-corporations") { cityList.setParent({id:r.id,name:nameOf(r)}); setRoute("city-areas", null, {city_corporation_id:r.id}); switchTab("city", false); cityList.render(); }
      else if (table === "municipalities") { muniList.setParent({id:r.id,name:nameOf(r)}); setRoute("municipality-areas", null, {municipality_id:r.id}); switchTab("municipality", false); muniList.render(); }
    };
  } catch (e) { body.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
function closeDrawer() { $("drawer").classList.add("hidden"); if(detailState){detailState=null; routeId=null; syncURL();} }
$("drawerClose").onclick = closeDrawer;
$("drawerBackdrop").onclick = closeDrawer;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });

/* ---------- search ---------- */
async function doSearch(q, preservePage=false) {
  q = q.trim(); if (!q) return; currentSearch=q; $("searchInput").value=q; routeTable=null; routeId=null; routeParams={}; if(!preservePage){routePage=1;routePerPage=PAGE;} syncURL();
  const sec = $("searchSection");
  sec.classList.remove("hidden");
  $("searchTitle").textContent = `${t("searchFor")} “${q}”`;
  $("searchResults").innerHTML = loadingHTML();
  sec.scrollIntoView({ behavior: "smooth" });
  try {
    const d = await api(`/search?q=${encodeURIComponent(q)}&page=${routePage}&perPage=${routePerPage}`);
    if (!d.data.length) { $("searchResults").innerHTML = `<div class="empty">${t("none")}</div>`; return; }
    const groups = {};
    d.data.forEach(r => (groups[r.table] ||= []).push(r));
    $("searchResults").innerHTML =
      `<p class="meta">${num(d.pagination.total)} ${t("results")}</p>` +
      Object.entries(groups).map(([table, rows]) =>
        `<h3>${esc(t(table))} (${num(rows.length)})</h3>${tableWrap(rows.map(r => cardHTML(table, r)).join(""), false)}`
      ).join("") + pagerHTML(d.pagination) + sourceLine();
    const sp = $("searchResults").querySelector(".pager");
    if (sp) {
      const pv = sp.querySelector('[data-pager="prev"]'), nx = sp.querySelector('[data-pager="next"]');
      if (pv) pv.onclick = () => { if (d.pagination.previousPage) { routePage = d.pagination.previousPage; syncURL(); doSearch(q, true); } };
      if (nx) nx.onclick = () => { if (d.pagination.nextPage) { routePage = d.pagination.nextPage; syncURL(); doSearch(q, true); } };
    }
    $("searchResults").querySelectorAll(".card").forEach(c => c.onclick = () => {
      const table = c.dataset.table, id = +c.dataset.id;
      if (LEVELS.some(l => l.table === table && l.child)) {
        const depth = LEVELS.findIndex(l => l.table === table);
        browseStack = browseStack.slice(0, depth);
        const lv=LEVELS[depth]; currentSearch=""; $("searchSection").classList.add("hidden");
        buildBrowseStack(lv.child, { [lv.filter]: id }).then(() => {
          setRoute(lv.child, null, { [lv.filter]: id }); switchTab("browse", false); browseRender();
          $("tab-browse").scrollIntoView({ behavior: "smooth" });
        });
      } else showDetail(table, id);
    });
  } catch (e) { $("searchResults").innerHTML = `<div class="empty">${t("error")}</div>`; }
}
$("searchForm").addEventListener("submit", e => { e.preventDefault(); doSearch($("searchInput").value); });
document.querySelectorAll(".chip").forEach(c => c.onclick = () => { $("searchInput").value = c.dataset.q; doSearch(c.dataset.q); });
$("closeSearch").onclick = () => { $("searchSection").classList.add("hidden"); currentSearch=""; setRoute(TAB_TABLE[currentTab]||"divisions"); };

/* ---------- tabs / language / stats ---------- */
function switchTab(name, navigate=true) { currentTab=name;
  if(navigate && !applyingURL){ currentSearch=""; $("searchSection").classList.add("hidden"); setRoute(TAB_TABLE[name]); }
  document.querySelectorAll(".tab").forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  ["browse", "city", "municipality", "massgraves", "postcodes", "thanas", "special"].forEach(n => {
    const el=$("tab-" + n); if(el) el.classList.toggle("hidden", n !== name);
  });
}
document.querySelectorAll(".tab").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
$("brandHome").onclick = e => { e.preventDefault(); currentSearch=""; $("searchSection").classList.add("hidden"); routeTable=null; routeId=null; routeParams={}; routePage=1; currentTab="browse"; browseStack=[]; syncURL(); switchTab("browse", false); browseRender(); window.scrollTo({ top: 0, behavior: "smooth" }); };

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
  $("langToggle").textContent = lang === "bn" ? "EN" : "বাংলা";
  $("apiLink").href = API_BASE; $("apiLink2").href = API_BASE;
  loadParentMaps().then(async () => { loadStats(); browseRender(); cityList.render(); muniList.render();
    gravePage(true); postcodePage(true); thanaPage(true); specialPage(true); });
}
$("langToggle").onclick = () => {
  lang = lang === "bn" ? "en" : "bn";
  localStorage.setItem("geo-lang", lang); syncURL();
  applyLang();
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
  routePerPage=Math.max(1,Math.min(+p.get("perPage")||PAGE,1000));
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
    if(p.has("limit") && !p.has("perPage")) routePerPage=Math.max(1,Math.min(+p.get("limit")||PAGE,1000));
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
  if(currentSearch) doSearch(currentSearch, true);
  if(routeTable && routeId) showDetail(routeTable, routeId);
}
window.addEventListener("popstate",()=>{ closeDrawerSilent(); applyURL(); });
function closeDrawerSilent(){ $("drawer").classList.add("hidden"); detailState=null; }
applyURL();
