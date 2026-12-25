#!/usr/bin/env python3
"""Generate simplified SVG boundary maps from HDX COD-AB GeoJSON.

Source: Bangladesh - Subnational Administrative Boundaries (BBS via UN OCHA
HDX, CC BY-IGO). The original GeoJSON is NOT stored in the repo; only these
simplified SVG maps are. Regenerate: download bgd_admin_boundaries.geojson.zip
from https://data.humdata.org/dataset/cod-ab-bgd , unzip admin1/2/3 next to
this script's working dir, point DATA_DIR at the api-server data folder.
"""
import json, math, os, re, sys, gzip, base64, difflib
from collections import defaultdict

SRC = os.environ.get('HDX_DIR', '.')
DATA = os.environ.get('DATA_DIR', '/home/hatch/workspace/tourist_recheck/work/data')
OUT = os.environ.get('OUT_DIR', '/home/hatch/workspace/tourist_recheck/work/data/maps')

def load_table(t):
    return json.loads(gzip.decompress(base64.b64decode(open(f'{DATA}/{t}.json.gz.b64').read())))

totals_raw = json.loads(gzip.decompress(base64.b64decode(open(f'{DATA}/totals.json.gz.b64').read())))
def population(table, row_id):
    v = totals_raw.get(f'{table}:{row_id}')
    return v[0] if v else 0

ALIASES = [('barishal','barisal'),('chattogram','chittagong'),('cumilla','comilla'),
 ('jashore','jessore'),('bogura','bogra'),('jhalakathi','jhalokati'),
 ('khagrachari','khagrachhari'),('netrokona','netrakona'),
 ('chapainawabganj','chapainababganj'),('north','uttar'),('south','dakkhin'),
 ('ishurdi','ishwardi'),('mohongonj','mohanganj'),('zianagar','indurkani'),('kotwali',''),('swarupkathi','')]
def norm(s):
    s = (s or '').lower()
    for a,b in ALIASES: s = s.replace(a,b)
    for w in ['upazila','district','division','city corporation','corporation','paurashava']:
        s = s.replace(w,'')
    s = re.sub(r'[^a-z]','',s)
    for a,b in [('ph','f'),('bh','v'),('chh','ch'),('jh','j'),('kh','k'),('gh','g'),
                ('th','t'),('dh','d'),('sh','s'),('ee','i'),('oo','u'),('aa','a'),
                ('y','i'),('z','j'),('c','k')]:
        s = s.replace(a,b)
    return s

def match(features, name_key, candidates, parent=''):
    def cnorm(r):
        n = norm(r['name_en']); pn = norm(parent)
        return n.replace(pn,'') if pn and len(n) > len(pn) else n
    """candidates: list of rows. Returns {feature_index: row}, unmatched rows."""
    by_norm = {}
    for r in candidates: by_norm.setdefault(cnorm(r), []).append(r)
    out, used = {}, set()
    for i,f in enumerate(features):
        n = norm(f['properties'][name_key]); pn = norm(parent)
        if pn and len(n) > len(pn): n = n.replace(pn,'')
        for r in by_norm.get(n, []):
            if r['id'] not in used:
                out[i] = r; used.add(r['id']); break
    # fuzzy pass within the same candidate pool
    for i,f in enumerate(features):
        if i in out: continue
        n = norm(f['properties'][name_key]); pn = norm(parent)
        if pn and len(n) > len(pn): n = n.replace(pn,'')
        best, score = None, 0
        for r in candidates:
            if r['id'] in used: continue
            s = difflib.SequenceMatcher(None, n, cnorm(r)).ratio()
            if s > score: best, score = r, s
        if best is not None and score >= 0.78:
            out[i] = best; used.add(best['id'])
    return out, [r for r in candidates if r['id'] not in used]

def dp(pts, tol):
    if len(pts) <= 2: return pts
    (x1,y1),(x2,y2) = pts[0], pts[-1]
    dx, dy = x2-x1, y2-y1; L = math.hypot(dx,dy)
    if L < 1e-12:
        idx = max(range(1,len(pts)-1), key=lambda i:(pts[i][0]-x1)**2+(pts[i][1]-y1)**2)
        return dp(pts[:idx+1],tol)[:-1] + dp(pts[idx:],tol)
    dmax, idx = 0, 0
    for i,(x,y) in enumerate(pts[1:-1],1):
        d = abs(dy*x - dx*y + x2*y1 - y2*x1)/L
        if d > dmax: dmax, idx = d, i
    return dp(pts[:idx+1],tol)[:-1] + dp(pts[idx:],tol) if dmax > tol else [pts[0],pts[-1]]

def rings(geom):
    return geom['coordinates'] if geom['type']=='Polygon' else [r for p in geom['coordinates'] for r in p]

SHADES = ['#d9ead3','#a9d6a5','#6fbf73','#2e9e5b','#006a4e']
def shade(pop, pops):
    if not pops or pop <= 0: return '#e8e8e8'
    s = sorted(pops); rank = sum(1 for p in s if p < pop)/max(1,len(s)-1)
    return SHADES[min(4,int(rank*5))]

def svg_map(items, tol):
    """items: [(feature, href, label, pop)] -> svg string"""
    allpts = []
    paths = []
    for feat, href, label, pop in items:
        d = ''; best = None
        for r in rings(feat['geometry']):
            pts = dp([(x,y) for x,y in r], tol)
            if len(pts) < 3: continue
            allpts += pts
            d += 'M' + 'L'.join(f'{x:.3f},{-y:.3f}' for x,y in pts) + 'Z'
            if best is None or len(pts) > len(best): best = pts
        # label point: centroid of the largest ring
        cx = sum(p[0] for p in best)/len(best); cy = -sum(p[1] for p in best)/len(best)
        bw = max(p[0] for p in best) - min(p[0] for p in best)
        short = label
        for w in [' জেলা',' উপজেলা',' বিভাগ',' সিটি কর্পোরেশন']:
            short = short.replace(w,'')
        paths.append((d, href, label, pop, cx, cy, bw, short))
    xs = [p[0] for p in allpts]; ys = [-p[1] for p in allpts]
    pad = 0.05
    vb = f'{min(xs)-pad:.3f} {min(ys)-pad:.3f} {max(xs)-min(xs)+2*pad:.3f} {max(ys)-min(ys)+2*pad:.3f}'
    pops = [p[3] for p in paths]
    width = max(xs)-min(xs)
    def text(p):
        d,href,label,pop,cx,cy,bw,short = p
        fs = min(width/24, bw/max(2,len(short))*1.7)
        if fs < width/90: return ''
        return (f'<text x="{cx:.3f}" y="{cy:.3f}" font-size="{fs:.3f}" '
                f'text-anchor="middle" dominant-baseline="middle">{short}</text>')
    body = ''.join(
        f'<a href="{p[1]}"><path d="{p[0]}" fill="{shade(p[3],pops)}"><title>{p[2]}</title></path>{text(p)}</a>'
        for p in paths)
    return (f'<svg viewBox="{vb}" xmlns="http://www.w3.org/2000/svg" role="img">'
            f'<style>path{{stroke:#fff;stroke-width:.012}}a:hover path{{opacity:.75}}</style>{body}</svg>')

def main():
    sys.setrecursionlimit(100000)
    divisions, districts = load_table('divisions'), load_table('districts')
    upazilas, citycorps = load_table('upazilas'), load_table('city_corporations')
    adm1 = json.load(open(f'{SRC}/bgd_admin1.geojson'))['features']
    adm2 = json.load(open(f'{SRC}/bgd_admin2.geojson'))['features']
    adm3 = json.load(open(f'{SRC}/bgd_admin3.geojson'))['features']
    os.makedirs(OUT, exist_ok=True)
    report = []

    div_match, div_un = match(adm1, 'adm1_name', divisions)
    report.append(f'divisions matched {len(div_match)}/8 unmatched {[r["name_en"] for r in div_un]}')
    items = [(adm1[i], f"/divisions/{r['id']}", r['name_bn'], population('divisions',r['id']))
             for i,r in div_match.items()]
    open(f'{OUT}/home-divisions.svg','w').write(svg_map(items, 0.003))

    # districts, matched within their division
    dist_match = {}
    for i,r in div_match.items():
        feats = [(j,f) for j,f in enumerate(adm2) if f['properties']['adm1_name']==adm1[i]['properties']['adm1_name']]
        m, un = match([f for _,f in feats], 'adm2_name', [d for d in districts if d['division_id']==r['id']])
        for k,row in m.items(): dist_match[feats[k][0]] = row
        if un: report.append(f"districts unmatched in {r['name_en']}: {[x['name_en'] for x in un]}")
        items = [(feats[k][1], f"/districts/{row['id']}", row['name_bn'], population('districts',row['id']))
                 for k,row in m.items()]
        if items: open(f"{OUT}/division-{r['id']}-districts.svg",'w').write(svg_map(items, 0.002))
    report.append(f'districts matched {len(dist_match)}/64')

    # upazilas + city corporations within district
    upa_matched, cc_matched = 0, 0
    for j,dist in dist_match.items():
        feats = [(k,f) for k,f in enumerate(adm3) if f['properties']['adm2_name']==adm2[j]['properties']['adm2_name']]
        cand_upa = [u for u in upazilas if u['district_id']==dist['id']]
        cand_cc = [c for c in citycorps if c.get('district_id')==dist['id']]
        m, un = match([f for _,f in feats], 'adm3_name', cand_upa + cand_cc, parent=dist['name_en'])
        items = []
        for k,row in m.items():
            table = 'upazilas' if row in cand_upa else 'city-corporations'
            if table=='upazilas': upa_matched += 1
            else: cc_matched += 1
            items.append((feats[k][1], f"/{table}/{row['id']}", row['name_bn'],
                          population(table.replace('-','_'), row['id'])))
        if un: report.append(f"unmatched in {dist['name_en']}: {[x['name_en'] for x in un]}")
        if items: open(f"{OUT}/district-{dist['id']}-upazilas.svg",'w').write(svg_map(items, 0.0015))
    report.append(f'upazilas matched {upa_matched}/503 city corporations matched {cc_matched}/12')
    print('\n'.join(report))

if __name__ == '__main__':
    main()
