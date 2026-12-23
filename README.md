# Bangladesh Geo Dataset, API & UI

Bangladesh administrative geography — from division down to village — as an
open dataset, a free public API, and a browsable website. Bengali and English
names, BBS codes, coordinates, formed year, and 2022 census population.
Every row is connected to its parent by id (relational).

- **🌐 Website (UI):** https://bangladesh-divisions-districts-and.vercel.app/
- **🔌 API:** https://bangladesh-divisions-districts-and.vercel.app/api
- **📦 Dataset:** JSON, CSV and SQL in this repository (`data/`)

## Contents

| Table | Rows | Parent |
|---|---:|---|
| divisions | 8 | — |
| districts | 64 | division |
| upazilas | 503 | district |
| unions | 4,582 | upazila |
| villages | 90,049 | union (21 under special_units) |
| city_corporations | 12 | district / division |
| city_areas | 4,307 | city corporation |
| municipalities | 327 | district / upazila |
| municipality_areas | 10,846 | municipality |
| special_units | 12 | district (cantonment / reserve forest etc.) |
| thanas | 638 | district / upazila where identifiable (police stations) |
| postcodes | 1,349 | division / district / upazila where identifiable |
| mass_graves | 2,768 | district / upazila / union / village where identifiable (1971 killing fields & mass graves) |

Tables are sorted by `formed_year` ascending (oldest first, id 1; null years
last), so ids are stable within this release but may change between releases.
Where a parent could not be identified reliably, the parent id is `null` —
never guessed.

## API

Base URL: `https://bangladesh-divisions-districts-and.vercel.app/api`
No key needed. CORS is open. Responses are JSON: `{ data, count, total, limit, offset }`.

| Endpoint | Description |
|---|---|
| `GET /api` | Index, endpoint list and row counts |
| `GET /api/divisions` | All divisions |
| `GET /api/districts?division_id=1` | Districts, optionally by division |
| `GET /api/upazilas?district_id=1` | Upazilas by district |
| `GET /api/unions?upazila_id=1` | Unions by upazila |
| `GET /api/villages?union_id=1` | Villages by union |
| `GET /api/city-corporations` | City corporations |
| `GET /api/city-areas?city_corporation_id=1` | City areas by corporation |
| `GET /api/municipalities?district_id=1` | Municipalities by district |
| `GET /api/municipality-areas?municipality_id=1` | Municipality areas |
| `GET /api/special-units` | Cantonments, reserve forests etc. |
| `GET /api/thanas?district_id=1` | Police stations (thanas) |
| `GET /api/postcodes?postcode=1000` | Postcodes |
| `GET /api/mass-graves?district_id=1` | 1971 mass graves / killing fields |
| `GET /api/<table>/<id>` | Single row by id |
| `GET /api/search?q=তালশহর` | Search Bengali/English names across all tables (contains match, ranked) |

Pagination on list endpoints: `?limit=100&offset=0`.

```bash
curl "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=গুলশান"
curl "https://bangladesh-divisions-districts-and.vercel.app/api/villages?union_id=2969"
curl "https://bangladesh-divisions-districts-and.vercel.app/api/postcodes?postcode=1000"
```

```js
const res = await fetch('https://bangladesh-divisions-districts-and.vercel.app/api/districts?division_id=1');
const { data } = await res.json();
```

The API and UI live in [`api-server/`](api-server/) and deploy as one Vercel
project (Root Directory: `api-server`, Framework: Other). Pushing to `main`
redeploys automatically.

## Dataset files

- `data/json/<table>.json` — one JSON array per table
- `data/csv/<table>.csv` — same data as CSV
- `data/jummania_bd_geo.sql` — MySQL/MariaDB dump (schema + data)
- `data/json/raw/` — original government portal raw/normalized data (kept as-is)

```js
const villages = require('./data/json/villages.json');
const inUnion = villages.filter(v => v.union_id === 2969);
```

```sql
mysql -u root -p your_database < data/jummania_bd_geo.sql
SELECT * FROM villages WHERE union_id = 2969;
```

## Fields

Common: `id`, parent id (`division_id`, `district_id`, `upazila_id`,
`union_id`, …), `name_en`, `name_bn`, `formed_year`, `bbs_code`,
`latitude`, `longitude`.

Villages and areas additionally carry census fields: `households`,
`population`, `population_male`, `population_female`, `population_hijra`,
plus `mauza_en`, `mauza_code`, `village_code` (villages) or ward/thana
information (city/municipality areas).

Notes:
- `name_bn` is null for 2,119 villages where no reliable Bengali spelling
  was found — never guessed.
- Village `bbs_code` is present where BBS assigned one (89,479 of 90,049);
  codes are created as needed, so absence is normal.
- Coordinates are polygon centroids from the BBS GIS layer where available.

## Sources

- BBS Population and Housing Census 2022, Community Series (district Excel)
  — village/area list, codes, households, population
- BBS Geocode list (June 2017, district PDFs) — Bengali names
- BBS GIS portal / ArcGIS village layer — English names, boundaries, centroids
- Thanas: [বাংলাদেশের থানার তালিকা](https://bn.wikipedia.org/wiki/বাংলাদেশের_থানার_তালিকা)
  (Bengali Wikipedia), parent-matched against this dataset
- Postcodes: [ifahimreza/bangladesh-geojson](https://github.com/ifahimreza/bangladesh-geojson)
  (`bd-postcodes.json`), parent-matched against this dataset
- Mass graves / killing fields: Sangramer Notebook (songramernotebook.com/killing-fields),
  Ministry of Liberation War Affairs DPP 2014 (monuments at slaughter places, 2nd phase),
  and the repository list (গণকবরের তালিকা). 44 rows have no identifiable
  district in the source title and are flagged `parent_matched: false`.
- Union Parishad government websites and Wikipedia — name verification,
  formed years

Total population in the dataset: 165,158,616 (census 2022), verified
against district totals.

## License

Apache License 2.0 — see [LICENSE](LICENSE).
