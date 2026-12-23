/* Bangladesh Geo UI — API base (change here if the API domain changes) */
const API_BASE = "/api";
const REPO_URL = "https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information";
const PAGE = 60;

const I18N = {
  bn: { title:"বাংলাদেশ জিও", browse:"ব্রাউজ", city:"সিটি কর্পোরেশন", municipality:"পৌরসভা", massgraves:"গণকবর", postcodes:"পোস্টকোড", thanas:"থানা", thanasTitle:"থানা (পুলিশ স্টেশন)", postcodesTitle:"পোস্ট অফিস ও পোস্টকোড", postcodePh:"পোস্ট অফিস, উপজেলা বা কোড খুঁজুন… যেমন: 1000",
    eyebrow:"উন্মুক্ত তথ্য · Open Data", heroTitle:"বাংলাদেশের প্রতিটি গ্রাম, এক জায়গায়",
    heroSub:"বিভাগ থেকে গ্রাম পর্যন্ত — জনসংখ্যা, খানা, অবস্থানসহ সম্পূর্ণ প্রশাসনিক তথ্য।",
    searchPh:"গ্রাম, ইউনিয়ন, উপজেলা খুঁজুন… যেমন: তালশহর", search:"খুঁজুন", try:"চেষ্টা করুন:",
    filterPh:"এই তালিকায় খুঁজুন…", loadMore:"আরো দেখুন", massgravesTitle:"গণকবর ও বধ্যভূমি",
    footer:"তথ্যসূত্র: BBS জনশুমারি ২০২২, জিওকোড ও GIS · পোস্টকোড: ifahimreza/bangladesh-geojson · থানা: বাংলা উইকিপিডিয়া",
    divisions:"বিভাগ", districts:"জেলা", upazilas:"উপজেলা", unions:"ইউনিয়ন", villages:"গ্রাম",
    "city-corporations":"সিটি কর্পোরেশন", "city-areas":"সিটি এলাকা", municipalities:"পৌরসভা",
    "municipality-areas":"পৌর এলাকা", "special-units":"বিশেষ ইউনিট", "mass-graves":"গণকবর", postcodes:"পোস্টকোড", thanas:"থানা",
    population:"জনসংখ্যা", households:"খানা", male:"পুরুষ", female:"নারী", hijra:"হিজড়া",
    formed:"গঠিত", bbs:"BBS কোড", location:"অবস্থান", map:"মানচিত্রে দেখুন", osm:"OpenStreetMap",
    results:"ফলাফল", total:"মোট", showing:"দেখানো হচ্ছে", loading:"লোড হচ্ছে…",
    none:"কিছু পাওয়া যায়নি।", error:"তথ্য আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    open:"খুলুন →", detail:"বিস্তারিত →", ward:"ওয়ার্ড", thana:"থানা", mauza:"মৌজা",
    source:"উৎস", website:"ওয়েবসাইট", allDivisions:"সব বিভাগ", allCity:"সব সিটি কর্পোরেশন",
    allMuni:"সব পৌরসভা", areas:"এলাকা", searchFor:"খোঁজা হয়েছে" },
  en: { title:"Bangladesh Geo", browse:"Browse", city:"City Corporations", municipality:"Municipalities", massgraves:"Mass Graves", postcodes:"Postcodes", thanas:"Thanas", thanasTitle:"Thanas (Police Stations)", postcodesTitle:"Post Offices & Postcodes", postcodePh:"Search post office, upazila or code… e.g. 1000",
    eyebrow:"Open Data", heroTitle:"Every village of Bangladesh, in one place",
    heroSub:"Division to village — complete administrative data with population, households and location.",
    searchPh:"Search village, union, upazila… e.g. Talshahar", search:"Search", try:"Try:",
    filterPh:"Filter this list…", loadMore:"Load more", massgravesTitle:"Mass Graves & Killing Fields",
    footer:"Sources: BBS Census 2022, Geocode & GIS · Postcodes: ifahimreza/bangladesh-geojson · Thanas: Bengali Wikipedia",
    divisions:"Divisions", districts:"Districts", upazilas:"Upazilas", unions:"Unions", villages:"Villages",
    "city-corporations":"City Corporations", "city-areas":"City Areas", municipalities:"Municipalities",
    "municipality-areas":"Municipality Areas", "special-units":"Special Units", "mass-graves":"Mass Graves", postcodes:"Postcodes", thanas:"Thanas",
    population:"Population", households:"Households", male:"Male", female:"Female", hijra:"Hijra",
    formed:"Formed", bbs:"BBS code", location:"Location", map:"View on map", osm:"OpenStreetMap",
    results:"results", total:"Total", showing:"Showing", loading:"Loading…",
    none:"Nothing found.", error:"Could not load data. Please try again.",
    open:"Open →", detail:"Details →", ward:"Ward", thana:"Thana", mauza:"Mauza",
    source:"Source", website:"Website", allDivisions:"All divisions", allCity:"All city corporations",
    allMuni:"All municipalities", areas:"Areas", searchFor:"Results for" }
};
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem("geo-lang") || "bn";
let currentTab = "browse", currentSearch = "", detailState = null, applyingURL = false;
const shown = { browse: PAGE, city: PAGE, municipality: PAGE, massgraves: PAGE, postcodes: PAGE, thanas: PAGE };
function syncURL(push=true){
  if(applyingURL) return;
  const p=new URLSearchParams();
  if(lang!=="bn")p.set("lang",lang);
  if(currentSearch)p.set("q",currentSearch);
  if(currentTab!=="browse")p.set("tab",currentTab);
  browseStack.forEach((x,i)=>p.set(["division","district","upazila","union"][i],x.id));
  const bf=$("browseFilter").value.trim(); if(bf)p.set("filter",bf);
  if(cityList.parent)p.set("city",cityList.parent.id);
  if(muniList.parent)p.set("municipality",muniList.parent.id);
  [["city","cityFilter"],["municipality","muniFilter"],["massgraves","graveFilter"],["postcodes","postcodeFilter"],["thanas","thanaFilter"]].forEach(([k,id])=>{const v=$(id).value.trim();if(v)p.set(k+"_filter",v);});
  Object.entries(shown).forEach(([k,v])=>{if(v>PAGE)p.set(k+"_shown",v);});
  if(detailState)p.set("detail",detailState.table+":"+detailState.id);
  const url=location.pathname+(p.toString()?"?"+p:"");
  if(url!==location.pathname+location.search) history[push?"pushState":"replaceState"](null,"",url);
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

function factsHTML(r) {
  const f = [];
  if (r.population != null) f.push(`👥 ${t("population")} ${num(r.population)}`);
  if (r.households != null) f.push(`🏠 ${t("households")} ${num(r.households)}`);
  if (r.formed_year) f.push(`📅 ${t("formed")} ${num(r.formed_year)}`);
  if (r.ward) f.push(`${t("ward")}: ${esc(r.ward)}`);
  if (r.location_text) f.push(`📍 ${esc(r.location_text)}`);
  if (r.postcode) f.push(`✉️ <span class="postcode">${esc(r.postcode)}</span>`);
  const upName = r.upazila_id ? parentName("upazilas", r.upazila_id) : (r.upazila_en || "");
  const distName = r.district_id ? parentName("districts", r.district_id) : "";
  if (upName || distName) f.push(`📍 ${esc([upName, distName].filter(Boolean).join(", "))}`);
  if (r.type_bn) f.push(esc(r.type_bn));
  return f.length ? `<div class="facts">${f.map(x => `<span>${x}</span>`).join("")}</div>` : "";
}
function cardHTML(table, r, clickableLabel) {
  return `<button class="card" type="button" data-table="${table}" data-id="${r.id}">
    <span class="badge">${esc(t(table))}</span>
    <h3>${esc(nameOf(r))}</h3>
    ${subName(r) ? `<p class="en">${esc(subName(r))}</p>` : ""}
    ${factsHTML(r)}
    <div class="go">${clickableLabel || t("detail")}</div>
  </button>`;
}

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
      if (reset) grid.innerHTML = html || `<div class="empty">${t("none")}</div>`;
      else grid.insertAdjacentHTML("beforeend", html);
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
  const level = LEVELS[depth];
  // breadcrumb
  let bc = `<button type="button" data-depth="-1" class="${depth === 0 ? "current" : ""}">${t("allDivisions")}</button>`;
  browseStack.forEach((s, i) => {
    bc += `<span class="sep">›</span><button type="button" data-depth="${i}" class="${i === depth - 1 ? "current" : ""}">${esc(s.name)}</button>`;
  });
  $("breadcrumb").innerHTML = bc;
  $("breadcrumb").querySelectorAll("button").forEach(b => b.onclick = () => {
    browseStack = browseStack.slice(0, +b.dataset.depth + 1); shown.browse=PAGE; syncURL(); browseRender();
  });
  $("browseTitle").textContent = depth === 0 ? t("divisions")
    : `${browseStack[depth - 1].name} — ${t(level.table)}`;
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
  let offset = 0, total = 0;
  async function page(reset) {
    const p = new URLSearchParams({ perPage: PAGE, offset, ...browseList.state.params });
    const q = $("browseFilter").value.trim(); if (q) p.set("q", q);
    try {
      const d = await api(`/${level.table}?${p}`);
      total = d.pagination.total;
      const html = d.data.map(r => cardHTML(level.table, r, level.child ? t("open") : t("detail"))).join("");
      if (reset) grid.innerHTML = html || `<div class="empty">${t("none")}</div>`;
      else grid.insertAdjacentHTML("beforeend", html);
      offset += d.data.length;
      meta.textContent = `${t("total")} ${num(total)} · ${t("showing")} ${num(offset)}`;
      more.classList.toggle("hidden", offset >= total);
      grid.querySelectorAll(".card").forEach(c => c.onclick = () => browseOpen(c.dataset.table, +c.dataset.id));
    } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
  }
  more.onclick = () => { shown.browse += PAGE; syncURL(); page(false); };
  // restore shown count
  while(offset < shown.browse && offset < total) await page(false);
}
async function browseOpen(table, id) {
  const level = LEVELS.find(l => l.table === table);
  if (!level || !level.child) return showDetail(table, id);
  try {
    const d = await api(`/${table}/${id}`);
    browseStack.push({ level: table, id, name: nameOf(d.data) });
    $("browseFilter").value = ""; shown.browse=PAGE; syncURL(); browseRender();
    $("tab-browse").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) { toast(t("error")); }
}
$("browseFilter").addEventListener("input", debounce(() => { shown.browse=PAGE; syncURL(false); browseRender(); }));

/* ---------- city / municipality / mass graves ---------- */
function drillList(prefix, parentTable, childTable, filterKey, allLabelKey) {
  const grid = $(prefix + "Grid"), more = $(prefix + "More"), meta = $(prefix + "Meta");
  const filter = $(prefix + "Filter"), title = $(prefix + "Title"), crumb = $(prefix + "Crumb");
  let parent = null, offset = 0, total = 0;
  async function page(reset) {
    if (reset) { offset = 0; grid.innerHTML = loadingHTML(); }
    const table = parent ? childTable : parentTable;
    const p = new URLSearchParams({ perPage: PAGE, offset });
    if (parent) p.set(filterKey, parent.id);
    const q = filter.value.trim(); if (q) p.set("q", q);
    try {
      const d = await api(`/${table}?${p}`);
      total = d.pagination.total;
      const html = d.data.map(r => cardHTML(table, r, parent ? t("detail") : t("open"))).join("");
      if (reset) grid.innerHTML = html || `<div class="empty">${t("none")}</div>`;
      else grid.insertAdjacentHTML("beforeend", html);
      offset += d.data.length;
      meta.textContent = `${t("total")} ${num(total)} · ${t("showing")} ${num(offset)}`;
      more.classList.toggle("hidden", offset >= total);
      grid.querySelectorAll(".card").forEach(c => c.onclick = async () => {
        if (!parent) {
          const dd = await api(`/${parentTable}/${c.dataset.id}`);
          parent = { id: +c.dataset.id, name: nameOf(dd.data) };
          filter.value = ""; syncURL(); render();
        } else showDetail(childTable, +c.dataset.id);
      });
    } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
  }
  function render() {
    title.textContent = parent ? `${parent.name} — ${t(childTable)}` : t(parentTable);
    crumb.innerHTML = `<button type="button" class="${parent ? "" : "current"}">${t(allLabelKey)}</button>` +
      (parent ? `<span class="sep">›</span><button type="button" class="current">${esc(parent.name)}</button>` : "");
    crumb.querySelector("button").onclick = () => { parent = null; filter.value = ""; syncURL(); render(); };
    page(true);
  }
  more.onclick = () => { shown[prefix==="city"?"city":"municipality"] += PAGE; syncURL(); page(false); };
  filter.addEventListener("input", debounce(() => { syncURL(false); page(true); }));
  return { render, get parent(){return parent;}, setParent:(v)=>{parent=v;}, reset: () => { parent = null; render(); } };
}
const cityList = drillList("city", "city-corporations", "city-areas", "city_corporation_id", "allCity");
const muniList = drillList("muni", "municipalities", "municipality-areas", "municipality_id", "allMuni");

let graveOffset = 0, graveTotal = 0;
async function gravePage(reset) {
  const grid = $("graveGrid");
  if (reset) { graveOffset = 0; grid.innerHTML = loadingHTML(); }
  const p = new URLSearchParams({ perPage: PAGE, offset: graveOffset });
  const q = $("graveFilter").value.trim(); if (q) p.set("q", q);
  try {
    const d = await api(`/mass-graves?${p}`);
    graveTotal = d.pagination.total;
    const html = d.data.map(r => cardHTML("mass-graves", r)).join("");
    if (reset) grid.innerHTML = html || `<div class="empty">${t("none")}</div>`;
    else grid.insertAdjacentHTML("beforeend", html);
    graveOffset += d.data.length;
    $("graveMeta").textContent = `${t("total")} ${num(graveTotal)} · ${t("showing")} ${num(graveOffset)}`;
    $("graveMore").classList.toggle("hidden", graveOffset >= graveTotal);
    grid.querySelectorAll(".card").forEach(c => c.onclick = () => showDetail("mass-graves", +c.dataset.id));
  } catch (e) { grid.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
$("graveMore").onclick = () => { shown.massgraves += PAGE; syncURL(); gravePage(false); };
$("graveFilter").addEventListener("input", debounce(() => { syncURL(false); gravePage(true); }));

let postcodeOffset=0, postcodeTotal=0;
async function postcodePage(reset){
  const grid=$("postcodeGrid");
  if(reset){postcodeOffset=0;grid.innerHTML=loadingHTML();}
  const p=new URLSearchParams({perPage:PAGE,offset:postcodeOffset});
  const q=$("postcodeFilter").value.trim(); if(q)p.set("q",q);
  try{
    const d=await api(`/postcodes?${p}`); postcodeTotal=d.pagination.total;
    const html=d.data.map(r=>cardHTML("postcodes",r)).join("");
    if(reset)grid.innerHTML=html||`<div class="empty">${t("none")}</div>`; else grid.insertAdjacentHTML("beforeend",html);
    postcodeOffset+=d.data.length;
    $("postcodeMeta").textContent=`${t("total")} ${num(postcodeTotal)} · ${t("showing")} ${num(postcodeOffset)}`;
    $("postcodeMore").classList.toggle("hidden",postcodeOffset>=postcodeTotal);
    grid.querySelectorAll(".card").forEach(c=>c.onclick=()=>showDetail("postcodes",+c.dataset.id));
  }catch(e){grid.innerHTML=`<div class="empty">${t("error")}</div>`;}
}
$("postcodeMore").onclick=()=>{shown.postcodes+=PAGE;syncURL();postcodePage(false);};
$("postcodeFilter").addEventListener("input",debounce(()=>{syncURL(false);postcodePage(true);}));

let thanaOffset=0, thanaTotal=0;
async function thanaPage(reset){
  const grid=$("thanaGrid");
  if(reset){thanaOffset=0;grid.innerHTML=loadingHTML();}
  const p=new URLSearchParams({perPage:PAGE,offset:thanaOffset});
  const q=$("thanaFilter").value.trim(); if(q)p.set("q",q);
  try{
    const d=await api(`/thanas?${p}`); thanaTotal=d.pagination.total;
    const html=d.data.map(r=>cardHTML("thanas",r)).join("");
    if(reset)grid.innerHTML=html||`<div class="empty">${t("none")}</div>`; else grid.insertAdjacentHTML("beforeend",html);
    thanaOffset+=d.data.length;
    $("thanaMeta").textContent=`${t("total")} ${num(thanaTotal)} · ${t("showing")} ${num(thanaOffset)}`;
    $("thanaMore").classList.toggle("hidden",thanaOffset>=thanaTotal);
    grid.querySelectorAll(".card").forEach(c=>c.onclick=()=>showDetail("thanas",+c.dataset.id));
  }catch(e){grid.innerHTML=`<div class="empty">${t("error")}</div>`;}
}
$("thanaMore").onclick=()=>{shown.thanas+=PAGE;syncURL();thanaPage(false);};
$("thanaFilter").addEventListener("input",debounce(()=>{syncURL(false);thanaPage(true);}));

/* ---------- detail drawer ---------- */
async function showDetail(table, id) { detailState={table,id}; syncURL();
  const drawer = $("drawer"), body = $("drawerBody");
  drawer.classList.remove("hidden");
  body.innerHTML = loadingHTML();
  try {
    const d = await api(`/${table}/${id}`);
    const r = d.data;
    let html = `<span class="badge">${esc(t(table))}</span><h2>${esc(nameOf(r))}</h2>
      ${subName(r) ? `<p class="en">${esc(subName(r))}</p>` : ""}`;
    const kv = [];
    if (r.population != null) kv.push([t("population"), num(r.population)]);
    if (r.households != null) kv.push([t("households"), num(r.households)]);
    if (r.formed_year) kv.push([t("formed"), num(r.formed_year)]);
    if (r.bbs_code != null) kv.push([t("bbs"), esc(r.bbs_code)]);
    if (r.ward) kv.push([t("ward"), esc(r.ward)]);
    if (r.thana_en) kv.push([t("thana"), esc(r.thana_en)]);
    if (r.mauza_en) kv.push([t("mauza"), esc(r.mauza_en)]);
    if (r.location_text) kv.push([t("location"), esc(r.location_text)]);
    if (r.postcode) kv.push([t("postcodes"), esc(r.postcode)]);
    const upName = r.upazila_id ? parentName("upazilas", r.upazila_id) : (r.upazila_en || "");
    const distName = r.district_id ? parentName("districts", r.district_id) : "";
    if (upName) kv.push([t("upazilas"), esc(upName)]);
    if (distName) kv.push([t("districts"), esc(distName)]);
    if (kv.length) html += `<div class="kv">${kv.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join("")}</div>`;
    if (r.population_male != null && r.population) {
      const m = r.population_male / r.population * 100, f = (r.population_female || 0) / r.population * 100,
            h = (r.population_hijra || 0) / r.population * 100;
      html += `<div class="popbar"><div class="m" style="width:${m}%"></div><div class="f" style="width:${f}%"></div><div class="h" style="width:${h}%"></div></div>
        <div class="legend"><span>🟢 ${t("male")} ${num(r.population_male)}</span>
        <span>🔴 ${t("female")} ${num(r.population_female)}</span>
        ${r.population_hijra ? `<span>🟡 ${t("hijra")} ${num(r.population_hijra)}</span>` : ""}</div>`;
    }
    if (r.description) html += `<p class="desc">${esc(r.description)}</p>`;
    if (r.latitude != null && r.longitude != null) {
      html += `<p style="color:var(--muted)">📍 ${r.latitude}, ${r.longitude}</p>
        <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${r.latitude},${r.longitude}">${t("map")} ↗</a>
        <a class="btn alt" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${r.latitude}&mlon=${r.longitude}#map=14/${r.latitude}/${r.longitude}">${t("osm")} ↗</a>`;
    }
    if (r.subdomain) html += `<a class="btn alt" target="_blank" rel="noopener" href="https://${esc(r.subdomain)}">${t("website")} ↗</a>`;
    if (r.source_url) html += `<a class="btn alt" target="_blank" rel="noopener" href="${esc(r.source_url)}">${t("source")} ↗</a>`;
    // drill-down shortcuts
    const childMap = { divisions:["districts","division_id"], districts:["upazilas","district_id"],
      upazilas:["unions","upazila_id"], unions:["villages","union_id"],
      "city-corporations":["city-areas","city_corporation_id"], municipalities:["municipality-areas","municipality_id"] };
    if (childMap[table]) html += `<div><button class="btn" id="drawerDrill" type="button">${t(childMap[table][0])} ${t("open")}</button></div>`;
    body.innerHTML = html;
    const drill = $("drawerDrill");
    if (drill) drill.onclick = () => {
      closeDrawer();
      if (["divisions","districts","upazilas","unions"].includes(table)) {
        const depth = LEVELS.findIndex(l => l.table === table);
        browseStack = browseStack.slice(0, depth);
        browseStack.push({ level: table, id: r.id, name: nameOf(r) });
        switchTab("browse"); browseRender();
      } else if (table === "city-corporations") { switchTab("city"); }
      else if (table === "municipalities") { switchTab("municipality"); }
    };
  } catch (e) { body.innerHTML = `<div class="empty">${t("error")}</div>`; }
}
function closeDrawer() { $("drawer").classList.add("hidden"); if(detailState){detailState=null; syncURL();} }
$("drawerClose").onclick = closeDrawer;
$("drawerBackdrop").onclick = closeDrawer;
document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });

/* ---------- search ---------- */
async function doSearch(q) {
  q = q.trim(); if (!q) return; currentSearch=q; $("searchInput").value=q; syncURL();
  const sec = $("searchSection");
  sec.classList.remove("hidden");
  $("searchTitle").textContent = `${t("searchFor")} “${q}”`;
  $("searchResults").innerHTML = loadingHTML();
  sec.scrollIntoView({ behavior: "smooth" });
  try {
    const d = await api(`/search?q=${encodeURIComponent(q)}&perPage=500`);
    if (!d.data.length) { $("searchResults").innerHTML = `<div class="empty">${t("none")}</div>`; return; }
    const groups = {};
    d.data.forEach(r => (groups[r.table] ||= []).push(r));
    $("searchResults").innerHTML =
      `<p class="meta">${num(d.pagination.total)} ${t("results")}</p>` +
      Object.entries(groups).map(([table, rows]) =>
        `<h3>${esc(t(table))} (${num(rows.length)})</h3><div class="grid">${rows.map(r => cardHTML(table, r)).join("")}</div>`
      ).join("");
    $("searchResults").querySelectorAll(".card").forEach(c => c.onclick = () => {
      const table = c.dataset.table, id = +c.dataset.id;
      if (LEVELS.some(l => l.table === table && l.child)) {
        const depth = LEVELS.findIndex(l => l.table === table);
        browseStack = browseStack.slice(0, depth);
        api(`/${table}/${id}`).then(dd => {
          browseStack.push({ level: table, id, name: nameOf(dd.data) });
          switchTab("browse"); browseRender();
          $("tab-browse").scrollIntoView({ behavior: "smooth" });
        });
      } else showDetail(table, id);
    });
  } catch (e) { $("searchResults").innerHTML = `<div class="empty">${t("error")}</div>`; }
}
$("searchForm").addEventListener("submit", e => { e.preventDefault(); doSearch($("searchInput").value); });
document.querySelectorAll(".chip").forEach(c => c.onclick = () => { $("searchInput").value = c.dataset.q; doSearch(c.dataset.q); });
$("closeSearch").onclick = () => { $("searchSection").classList.add("hidden"); currentSearch=""; syncURL(); };

/* ---------- tabs / language / stats ---------- */
function switchTab(name) { currentTab=name; syncURL();
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  ["browse", "city", "municipality", "massgraves", "postcodes", "thanas"].forEach(n =>
    $("tab-" + n).classList.toggle("hidden", n !== name));
}
document.querySelectorAll(".tab").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
document.querySelectorAll(".topnav a[href^='#']").forEach(a => a.onclick = e => {
  e.preventDefault(); switchTab(a.getAttribute("href").slice(1));
  document.querySelector(".tabs").scrollIntoView({ behavior: "smooth" });
});
$("brandHome").onclick = e => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); };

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
    await gravePage(true); while(graveOffset<shown.massgraves && graveOffset<graveTotal) await gravePage(false);
    await postcodePage(true); while(postcodeOffset<shown.postcodes && postcodeOffset<postcodeTotal) await postcodePage(false);
    await thanaPage(true); while(thanaOffset<shown.thanas && thanaOffset<thanaTotal) await thanaPage(false); });
}
$("langToggle").onclick = () => {
  lang = lang === "bn" ? "en" : "bn";
  localStorage.setItem("geo-lang", lang); syncURL();
  applyLang();
};
async function applyURL(){
  applyingURL=true;
  const p=new URLSearchParams(location.search);
  if(p.get("lang")) lang=p.get("lang");
  currentSearch=p.get("q")||""; currentTab=p.get("tab")||"browse";
  $("browseFilter").value=p.get("filter")||"";
  $("cityFilter").value=p.get("city_filter")||""; $("muniFilter").value=p.get("municipality_filter")||"";
  $("graveFilter").value=p.get("massgraves_filter")||""; $("postcodeFilter").value=p.get("postcodes_filter")||""; $("thanaFilter").value=p.get("thanas_filter")||"";
  Object.keys(shown).forEach(k=>shown[k]=Math.max(PAGE,+p.get(k+"_shown")||PAGE));
  browseStack=[];
  const ids=[p.get("division"),p.get("district"),p.get("upazila"),p.get("union")];
  for(let i=0;i<ids.length;i++){ if(!ids[i])break; try{const d=await api(`/${LEVELS[i].table}/${ids[i]}`); browseStack.push({level:LEVELS[i].table,id:+ids[i],name:nameOf(d.data)});}catch(e){break;} }
  async function setDrill(list,table,id){ if(!id){list.setParent(null);return;} try{const d=await api(`/${table}/${id}`); list.setParent({id:+id,name:nameOf(d.data)});}catch(e){list.setParent(null);} }
  await setDrill(cityList,"city-corporations",p.get("city"));
  await setDrill(muniList,"municipalities",p.get("municipality"));
  switchTab(currentTab);
  applyingURL=false;
  applyLang();
  if(currentSearch) doSearch(currentSearch);
  const det=p.get("detail");
  if(det){ const [tb,id]=det.split(":"); if(tb&&id) showDetail(tb,+id); }
}
window.addEventListener("popstate",()=>{ closeDrawerSilent(); applyURL(); });
function closeDrawerSilent(){ $("drawer").classList.add("hidden"); detailState=null; }
applyURL();
