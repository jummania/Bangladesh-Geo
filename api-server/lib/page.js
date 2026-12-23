// Server-side meta injection + crawler prerender for UI routes.
// UI URL mirrors API: /villages/8191 here, /api/villages/8191 for JSON.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const SITE='https://geo.jummania.com';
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
 'mass-graves':{file:'mass_graves',bn:'গণকবর',en:'Mass Grave',pluralBn:'গণকবরসমূহ',pluralEn:'Mass Graves'},
 postcodes:{file:'postcodes',bn:'পোস্টকোড',en:'Postcode',pluralBn:'পোস্টকোডসমূহ',pluralEn:'Postcodes'},
 thanas:{file:'thanas',bn:'থানা',en:'Thana',pluralBn:'থানাসমূহ',pluralEn:'Thanas'},
};
const CHILDREN={ // table -> [childTable, foreignKey]
 divisions:['districts','division_id'],districts:['upazilas','district_id'],
 upazilas:['unions','upazila_id'],unions:['villages','union_id'],
 'city-corporations':['city-areas','city_corporation_id'],
 municipalities:['municipality-areas','municipality_id'],
};
const cache={};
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
 if(!template)template=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
 return template;
}
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const byId=(table,id)=>id==null?null:load(TABLES[table].file).find(r=>r.id===Number(id))||null;
const nm=r=>r?(r.name_bn||r.name_en||('#'+r.id)):null;
const nmEn=r=>r?(r.name_en||r.name_bn||('#'+r.id)):null;

// Full parent chain, nearest first: [{table,row}]
function parents(table,row){
 const out=[];const seen=new Set();
 const add=(t,r)=>{if(r&&!seen.has(t+':'+r.id)){seen.add(t+':'+r.id);out.push({table:t,row:r});}};
 let cur={table,row};
 for(let i=0;i<8;i++){
   const r=cur.row;let next=null;
   if(r.village_id&&cur.table!=='villages')next=['villages',byId('villages',r.village_id)];
   else if(r.union_id&&cur.table!=='unions')next=['unions',byId('unions',r.union_id)];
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

const bnNum=n=>Number(n).toLocaleString('bn-BD');
const SOURCES={
 postcodes:'তথ্যসূত্র: ifahimreza/bangladesh-geojson পোস্টকোড তালিকা।',
 thanas:'তথ্যসূত্র: বাংলা উইকিপিডিয়ার বাংলাদেশের থানার তালিকা।',
 'mass-graves':'তথ্যসূত্র: সংগ্রামের নোটবুক ও মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের গণকবর/বধ্যভূমির তালিকা।',
};
const sourceLine=t=>SOURCES[t]||'তথ্যসূত্র: জনশুমারি ও গৃহগণনা ২০২২, বাংলাদেশ পরিসংখ্যান ব্যুরো (BBS); বাংলা নাম BBS জিওকোড তালিকা থেকে।';
const locative=name=>{name=String(name||'');return /[া]$/.test(name)?name+'য়':/[নরলগ]$/.test(name)?name+'ে':name+'তে';};
const parentLoc=p=>{const n=nm(p.row),t=TABLES[p.table].bn;const norm=x=>x.replace(/\u09df/g,'\u09af\u09bc');return locative(norm(n).includes(norm(t))?n:n+' '+t);};
// Human sentence: "চতুল ইউনিয়নে এখন পর্যন্ত তালিকাভুক্ত ২৪টি গ্রাম:"
function listSentence(table,total,parentRow){
 const cfg=TABLES[table];
 const where=parentRow?locative(nm(parentRow)):'বাংলাদেশে';
 return `${where} এখন পর্যন্ত তালিকাভুক্ত ${bnNum(total)}টি ${cfg.bn}:`;
}

function describe(table,row,chain){
 const cfg=TABLES[table];
 const chainBn=chain.map(p=>nm(p.row)).filter(Boolean).join(', ');
 const chainEn=chain.map(p=>nmEn(p.row)).filter(Boolean).join(', ');
 let extra='';
 if(row.population!=null)extra+=` জনসংখ্যা ${Number(row.population).toLocaleString('en-IN')}`;
 if(row.households!=null)extra+=`, খানা ${Number(row.households).toLocaleString('en-IN')}`;
 if(row.postcode)extra+=` পোস্টকোড ${row.postcode}`;
 if(row.latitude!=null&&row.longitude!=null)extra+=`, অবস্থান ${row.latitude}, ${row.longitude}`;
 return `${nm(row)} (${nmEn(row)}) — বাংলাদেশের ${cfg.bn}${chainBn?' · '+chainBn:''}।${extra?extra+'।':''} `
  +`${nmEn(row)} ${cfg.en} of Bangladesh${chainEn?', '+chainEn:''}. BBS Census 2022 based bilingual open data with free API.`;
}
function render(meta,prerender,status){
 let html=getTemplate();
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
 if(prerender)html=html.replace('</main>',prerender+'\n</main>');
 return {html,status:status||200};
}
function linkList(table,rows){
 if(!rows.length)return '';
 return '<ol>'+rows.slice(0,60).map(r=>
  `<li><a href="/${table}/${r.id}">${esc(nm(r))}${r.name_en&&r.name_bn?' ('+esc(r.name_en)+')':''}</a></li>`).join('')+'</ol>'
  +(rows.length>60?`<p>মোট ${bnNum(rows.length)}টির মধ্যে প্রথম ${bnNum(60)}টি দেখানো হলো। সম্পূর্ণ তালিকা API-তে পাওয়া যাবে।</p>`:'');
}
function itemListLd(table,rows,total,name){
 return {'@type':'ItemList',name,numberOfItems:total,
  itemListElement:rows.slice(0,60).map((r,i)=>({'@type':'ListItem',position:i+1,
   name:nm(r),url:`${SITE}/${table}/${r.id}`}))};
}
module.exports=async(req,res)=>{
 const url=new URL(req.url,'http://x');
 let parts=(url.searchParams.get('path')||url.pathname.replace(/^\//,'')).split('/').filter(Boolean);
 const q=Object.fromEntries(url.searchParams);delete q.path;
 let out;
 try{
  if(parts[0]==='search'){
    const term=q.q||'';
    out=render({title:`খুঁজুন: ${term} — Bangladesh Geo`,
      description:`বাংলাদেশের গ্রাম, ইউনিয়ন, উপজেলা, জেলা, থানা ও পোস্টকোড খুঁজুন। Search Bangladesh villages, unions, upazilas, districts, thanas and postcodes.`,
      canonical:SITE+'/search',noindex:true},
      `<section class="seo-prerender"><h2>খুঁজুন / Search${term?': '+esc(term):''}</h2><p><a href="/api/search?q=${encodeURIComponent(term)}">JSON API</a></p></section>`);
  }else if(TABLES[parts[0]]&&parts.length===1){
    const table=parts[0],cfg=TABLES[table];
    let rows=load(cfg.file);
    for(const f of ['division_id','district_id','upazila_id','union_id','city_corporation_id','municipality_id','postcode'])
      if(q[f]!==undefined)rows=rows.filter(r=>String(r[f])===String(q[f]));
    const total=rows.length;
    const parentHint=['division_id','district_id','upazila_id','union_id'].filter(f=>q[f])
      .map(f=>{const t={division_id:'divisions',district_id:'districts',upazila_id:'upazilas',union_id:'unions'}[f];
        const r=byId(t,q[f]);return r?nm(r):null;}).filter(Boolean).join(', ');
    const parentRow=['union_id','upazila_id','district_id','division_id','city_corporation_id','municipality_id']
      .filter(f=>q[f]).map(f=>byId({union_id:'unions',upazila_id:'upazilas',district_id:'districts',division_id:'divisions',city_corporation_id:'city-corporations',municipality_id:'municipalities'}[f],q[f]))[0]||null;
    const sentence=listSentence(table,total,parentRow);
    const title=`${cfg.pluralBn} (${cfg.pluralEn})${parentHint?' — '+parentHint:''} — Bangladesh Geo`;
    const desc=`${sentence.replace(/:$/,'')}। বাংলা ও English নামসহ সম্পূর্ণ তালিকা। ${total.toLocaleString('en-IN')} ${cfg.pluralEn} of Bangladesh, bilingual open data, BBS Census 2022, free API at /api/${table}.`;
    const jsonld={'@context':'https://schema.org','@graph':[
      {'@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:'বাংলাদেশ জিও',item:SITE+'/'},
        {'@type':'ListItem',position:2,name:cfg.pluralBn,item:SITE+'/'+table}]},
      itemListLd(table,rows,total,sentence.replace(/:$/,''))]};
    out=render({title,description:desc,canonical:SITE+'/'+table,jsonld},
      `<section class="seo-prerender"><h2>${esc(cfg.pluralBn)} (${esc(cfg.pluralEn)})</h2><p>${esc(sentence)}</p>${linkList(table,rows)}<p>${esc(sourceLine(table))}</p><p><a href="/api/${table}">JSON API</a></p></section>`);
  }else if(TABLES[parts[0]]&&parts.length===2){
    const table=parts[0],cfg=TABLES[table],row=byId(table,parts[1]);
    if(!row){
      out=render({title:'পাওয়া যায়নি — Bangladesh Geo',description:'এই তথ্যটি পাওয়া যায়নি। Not found.',
        canonical:SITE+'/'+table,noindex:true},
        `<section class="seo-prerender"><h2>পাওয়া যায়নি / Not found</h2><p><a href="/${table}">${esc(cfg.pluralBn)}</a></p></section>`,404);
    }else{
      const chain=parents(table,row);
      const chainBn=chain.map(p=>nm(p.row)).filter(Boolean).join(', ');
      const title=`${nm(row)}${row.name_en&&row.name_bn?' ('+row.name_en+')':''} — ${cfg.bn}${chainBn?', '+chainBn:''} | Bangladesh Geo`;
      const desc=describe(table,row,chain);
      const crumbs=[{table:null,row:null,label:'বাংলাদেশ জিও',href:'/'}]
        .concat(chain.slice().reverse().map(p=>({label:nm(p.row),href:`/${p.table}/${p.row.id}`})))
        .concat([{label:nm(row),href:`/${table}/${row.id}`}]);
      const jsonld={'@context':'https://schema.org','@graph':[
        {'@type':'BreadcrumbList',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.label,item:SITE+c.href}))},
        {'@type':'Place',name:nmEn(row),alternateName:nm(row),description:desc,url:`${SITE}/${table}/${row.id}`,
         ...(chain.length?{containedInPlace:chain.map(p=>({'@type':'Place',name:nm(p.row),url:`${SITE}/${p.table}/${p.row.id}`}))}:{}),
         ...(row.latitude!=null&&row.longitude!=null?{geo:{'@type':'GeoCoordinates',latitude:row.latitude,longitude:row.longitude}}:{})},
      ]};
      let childHtml='';
      const ch=CHILDREN[table];
      if(ch){const kids=load(TABLES[ch[0]].file).filter(r=>r[ch[1]]===row.id);
        if(kids.length){const cs=listSentence(ch[0],kids.length,row);
          childHtml=`<h3>${esc(TABLES[ch[0]].pluralBn)}</h3><p>${esc(cs)}</p>`+linkList(ch[0],kids);
          jsonld['@graph'].push(itemListLd(ch[0],kids,kids.length,cs.replace(/:$/,'')));}}
      const facts=[];
      if(row.population!=null)facts.push(`জনসংখ্যা ${bnNum(row.population)} জন (Population: ${Number(row.population).toLocaleString('en-IN')})`);
      if(row.households!=null)facts.push(`খানা ${bnNum(row.households)}টি (Households: ${Number(row.households).toLocaleString('en-IN')})`);
      if(row.postcode)facts.push(`পোস্টকোড / Postcode: ${esc(row.postcode)}`);
      if(row.formed_year)facts.push(`গঠিত / Formed: ${esc(row.formed_year)}`);
      if(row.latitude!=null&&row.longitude!=null)facts.push(`অবস্থান / Coordinates: ${row.latitude}, ${row.longitude}`);
      const prerender=`<section class="seo-prerender"><nav aria-label="breadcrumb">`
        +crumbs.map(c=>`<a href="${c.href}">${esc(c.label)}</a>`).join(' › ')
        +`</nav><h2>${esc(nm(row))}${row.name_en&&row.name_bn?' ('+esc(row.name_en)+')':''}</h2>`
        +`<p>${esc(nm(row))} একটি ${esc(cfg.bn)}${chain.length?', যা '+esc(chain.map(p=>parentLoc(p)).join(', '))+' অবস্থিত':''}।</p><p>${esc(desc)}</p>`
        +(facts.length?'<ul>'+facts.map(f=>`<li>${f}</li>`).join('')+'</ul>':'')
        +childHtml
        +`<p>${esc(sourceLine(table))}</p>`
        +`<p><a href="/api/${table}/${row.id}">JSON API</a> · <a href="/${table}">${esc(cfg.pluralBn)}</a></p></section>`;
      out=render({title,description:desc,canonical:`${SITE}/${table}/${row.id}`,jsonld},prerender);
    }
  }else{
    out=render({title:'বাংলাদেশ জিও — Bangladesh Geo | ৯০,০৪৯ গ্রাম, বিভাগ, জেলা, উপজেলা, ইউনিয়ন',
      description:'Bangladesh Geo — বাংলাদেশের ৮ বিভাগ, ৬৪ জেলা, ৫০৩ উপজেলা, ৪,৫৮২ ইউনিয়ন ও ৯০,০৪৯ গ্রামের উন্মুক্ত তথ্য।',
      canonical:SITE+'/'},'');
  }
 }catch(e){
   // Never break the UI for SEO: fall back to plain shell.
   out={html:getTemplate(),status:200};
 }
 const etag='"'+crypto.createHash('sha1').update(out.html).digest('base64url')+'"';
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
 res.setHeader('ETag',etag);
 if(req.headers['if-none-match']===etag){res.statusCode=304;return res.end();}
 res.statusCode=out.status;res.end(out.html);
};
