# Bangladesh Geo

Open dataset, REST API and website for Bangladesh: 36 main tables (359,046 rows) + 31 junction tables (377,581 rows total) — administration, nature, transport, education, health, places, services and economy.

[![Live website](https://img.shields.io/badge/website-live-006a4e?style=flat-square)](https://geo.jummania.com/)
[![API](https://img.shields.io/badge/API-free%2C%20no%20key-1f6feb?style=flat-square)](https://geo.jummania.com/api)
[![Code license](https://img.shields.io/badge/code-Apache%202.0-555555?style=flat-square)](LICENSE)
[![Data license](https://img.shields.io/badge/data-CC%20BY%204.0-555555?style=flat-square)](LICENSE-DATA)
[![GitHub stars](https://img.shields.io/github/stars/jummania/Bangladesh-Geo?style=flat-square)](https://github.com/jummania/Bangladesh-Geo/stargazers)

**Website:** https://geo.jummania.com/ · **API:** `https://geo.jummania.com/api`

| 90,049 villages | BBS Census 2022 | Bilingual | Relational |
|---|---|---|---|
| Union-level census list | Population 165,158,616 | `name_bn` + `name_en` | Parent id on every row |

## Overview

Bangladesh as lists you can browse, search and build with:

- **Administration** — division → district → upazila → union → village and mouza, plus city corporations and their areas, municipalities and their areas, thanas and special units. Every place is linked to the bigger place it belongs to.
- **Rivers & waterbodies** — rivers, haors, bils, islands, chars, hills and waterfalls live in tourist places (`nature_kind`, filter `tag=rivers` / `tag=haors` / …; forests & national parks `tag=forests_national_parks`), plus weather stations.
- **Transport** — railway stations, airports, river, sea and land ports, and bus terminals.
- **Education & health** — education institutions (universities `category=university`, government primary schools `category=primary_school`, plus schools/colleges/madrasas) and health facilities (medical colleges `category=medical_college`).
- **Places & services** — tourist places, post offices and postcodes, 1971 mass graves (বধ্যভূমি / গণকবর), cantonments and fire stations.
- **Economy & resources** — GI products, EPZs, gas fields, bank branches, hatbazars and power plants.

Published as JSON/CSV/SQL in this repo, a free keyless REST API, and a Bengali/English website.

## Features

- **Relational** — every row parent-connected by id; imports as a real database.
- **Bilingual** — search `গুলশান` or `gulshan`.
- **Census 2022** — households/population (male/female/hijra) at village/area level.
- **Codes & coordinates** — BBS/geocode ids, lat/lon, `formed_year` where documented (tables sorted oldest first).
- **Free API** — no key, open CORS, pagination, ranked contains-search.
- **Honest gaps** — unverified name/parent/coordinate stays `null`, never guessed.

## Dataset structure

**Administration (প্রশাসন)**

| Table | বাংলা | Rows |
|---|---|---:|
| `divisions` | বিভাগ | 8 |
| `districts` | জেলা | 64 |
| `upazilas` | উপজেলা | 503 |
| `unions` | ইউনিয়ন | 4,582 |
| `villages` | গ্রাম | 90,049 |
| `mouzas` | মৌজা | 63,238 |
| `city_corporations` | সিটি কর্পোরেশন | 13 |
| `city_areas` | সিটি এলাকা | 4,517 |
| `municipalities` | পৌরসভা | 325 |
| `municipality_areas` | পৌর এলাকা | 10,636 |
| `thanas` | থানা | 639 |
| `special_units` | সেনানিবাস, সংরক্ষিত বন | 12 |

**Rivers & Waterbodies (নদী ও জলাশয়)**

| Table | বাংলা | Rows |
|---|---|---:|
| `rivers` | নদী | 1,415 |
| `haors` | হাওর | 313 |
| `bils` | বিল | 2,844 |
| `islands` | দ্বীপ | 108 |
| `chars` | চর | 81 |
| `tourist_places` (`tag=hills`) | পাহাড় | 35 |
| `tourist_places` (`tag=waterfalls`) | ঝরনা | 40 |
| `weather_stations` | আবহাওয়া কেন্দ্র | 51 |

**Transport (যাতায়াত)**

| Table | বাংলা | Rows |
|---|---|---:|
| `railway_stations` | রেলস্টেশন | 571 |
| `airports` | বিমানবন্দর | 15 |
| `ports` | নদী-বন্দর | 84 |
| `bus_terminals` | বাস টার্মিনাল | 86 |

**Education & Health (শিক্ষা ও স্বাস্থ্য)**

| Table | বাংলা | Rows |
|---|---|---:|
| `education_institutions` | শিক্ষা প্রতিষ্ঠান | 101,750 |
| `education_institutions` (`category=university`) | বিশ্ববিদ্যালয় | 181 |
| `education_institutions` (`category=primary_school`) | সরকারি প্রাথমিক বিদ্যালয় | 65,791 |
| `health_facilities` | স্বাস্থ্য প্রতিষ্ঠান | 39,479 |
| `health_facilities` (`category=medical_college`) | মেডিকেল কলেজ | 131 |

**Places & Services (জায়গা ও সেবা)**

| Table | বাংলা | Rows |
|---|---|---:|
| `tourist_places` | ভ্রমণের জায়গা | 2,558 |
| `post_offices` | পোস্ট অফিস | 9,788 |
| `postcodes` | পোস্টকোড | 1,404 |
| `mass_graves` | বধ্যভূমি ও গণকবর | 3,058 |
| `cantonments` | সেনানিবাস | 34 |
| `fire_stations` | ফায়ার স্টেশন | 543 |

**Economy & Resources (অর্থনীতি ও সম্পদ)**

| Table | বাংলা | Rows |
|---|---|---:|
| `gi_products` | ভৌগোলিক নির্দেশক পণ্য | 67 |
| `export_processing_zones` | রপ্তানি প্রক্রিয়াকরণ অঞ্চল | 14 |
| `gas_fields` | গ্যাসক্ষেত্র | 29 |
| `bank_branches` | ব্যাংক শাখা | 11,533 |
| `hatbazars` | হাটবাজার | 8,499 |
| `power_plants` | বিদ্যুৎকেন্দ্র | 136 |
| `categories` | ক্যাটাগরি (label lookup) | 419 |

Many-to-many relations: 31 junction tables (e.g. `tourist_place_districts`, `education_institution_districts`, `port_rivers`) in the same folders.

| Format | Location | Use |
|---|---|---|
| JSON | [`data/json/`](data/json/) | Apps, websites, APIs |
| CSV | [`data/csv/`](data/csv/) | Spreadsheets, analysis |
| SQL | [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql) | MySQL/MariaDB (68 tables, PKs, parent indexes) |
| API/website | [`api-server/`](api-server/) | Deployed API + UI source |

### Schema

Same table/field names in JSON, CSV and SQL. Main tables: `id`, `name_bn`, `name_en` + fields below. Junction tables: `id` + the two connected ids. Missing value: `null` (JSON/SQL), empty (CSV). No cross-language name fallback.

| Field | Present in | Meaning |
|---|---|---|
| `id` | all 68 tables | Primary key; stable, never reused |
| `mouza_id`, `village_id`, `city_area_id`, `municipality_area_id`, `union_id`, `thana_id`, `municipality_id`, `city_corporation_id`, `special_unit_id`, `upazila_id`, `district_id`, `division_id` | tables with a place parent | Smallest evidenced parent; unused alternatives `null` |
| `parent_river_id`, `postcode_id` | `rivers`, `post_offices` | Parent river; postcode |
| `name_bn`, `name_en` | all 36 main tables | Bengali / English name; may be `null` |
| `type`, `status`, `tags` | 12, 2 and 1 main tables | Category/status code; array if multi-category |
| `nature_kind`, `category` | `tourist_places`; `education_institutions`, `health_facilities` | Merged-list kind (`river`/`haor`/…; `university`/`primary_school`/`medical_college`) |
| `formed_year` | 8 administrative tables | Year formed, where documented |
| `bbs_code` | 10 administrative tables | Official BBS/geocode id |
| `code`, `eiin`, `station_code`, `bank_code`, `branch_code`, `iata`, `icao`, `wmo_id`, `registration_no`, `postcode` | various | Official code |
| `latitude`, `longitude` | 20 main tables | Decimal degrees; `null` if unverified |
| `coordinate_precision` | 9 main tables | Exact / approximate / centroid |
| `households`, `population`, `population_male`, `population_female`, `population_hijra` | `villages`, `city_areas`, `municipality_areas` | Census 2022 counts |
| `description_bn`, `description_en`, `description` | `tourist_places`, `mass_graves` | Source text |
| `address_bn`, `address_en`, `location_text` | various | Address / location text |

Table-specific examples: `ward`/`ward_code`, `mauza_en`/`mauza_code`/`village_code`, `length_km`/`source_mouth`/`outfall_mouth`/`local_name` (river rows), `area_ha`/`area_acres`, `height_m`, `segments` (haor/bil rows), `char_type` (char rows), `line_bn`/`line_en` (railway), `level`/`management`/`is_mpo`/`university_type`/`primary_type` (education), `agency`/`is_private`/`medical_type` (health), `cluster_bn`/`cluster_en` (primary rows), `fuel`/`ownership` (power), `registered_name_bn/en` (GI).

Field order: `id`, parent ids (smallest→largest), `name_bn`, `name_en`, rest. Junctions: `id`, entity id, parent id. Many-to-many is canonical in junctions, not id arrays (except `ports` `union_ids`/`thana_ids`).

API rows are a superset: derived ancestor ids/names, `*_ids` arrays, `nearest_parent`, `type_bn/en`/`tags_bn/en` labels, postcode, census totals/aggregates. Lists omit `description*`; detail includes it.

## API reference

Base: `https://geo.jummania.com/api` — no auth, open CORS.

```json
{ "data": [], "pagination": { "currentPage": 1, "perPage": 10, "total": 0, "totalPages": 1 } }
```

Pagination: `page`, `perPage` 5–100 (default 10; `per_page` alias; legacy `limit`/`offset` ok). Empty = page 1 of 1. Invalid/duplicate/conflicting numeric params → `400`. Bengali digits accepted. Ids never reused; non-canonical URL → `301` to canonical.

| Endpoint | Returns |
|---|---|
| `GET /api` | Endpoint index + row counts |
| `GET /api/divisions` | Divisions |
| `GET /api/districts?division_id=` | Districts |
| `GET /api/upazilas?district_id=` | Upazilas |
| `GET /api/unions?upazila_id=` | Unions |
| `GET /api/villages?union_id=` | Villages + census (also `upazila_id`/`district_id`/`division_id`) |
| `GET /api/city-corporations` · `/api/city-areas?city_corporation_id=` | City corporations / areas |
| `GET /api/municipalities?district_id=` · `/api/municipality-areas?municipality_id=` | Municipalities / areas |
| `GET /api/thanas?district_id=` | Police stations |
| `GET /api/postcodes?postcode=` · `/api/post-offices?district_id=` | Postcodes / post offices |
| `GET /api/mass-graves?district_id=` | 1971 mass graves |
| `GET /api/special-units` | Cantonments, reserved forests |
| `GET /api/tourist-places?district_id=&type=&tag=` | Tourist places incl. nature (e.g. `tag=rivers`, `tag=haors`, `type=museum`, `tag=historic_fort`; `nature_kind=`, `parent_river_id=`) |
| `GET /api/tourist-places?tag=bils&district_ids=` | Nature subsets by tag (rivers/haors/bils/islands/chars/hills/waterfalls) |
| `GET /api/railway-stations?district_ids=` | Railway stations (also `airports`, `ports`) |
| `GET /api/education-institutions?category=university` | Universities (also `category=primary_school`); `GET /api/health-facilities?category=medical_college` medical colleges |
| `GET /api/hatbazars?district_id=&type=` | Hatbazars (also `mouzas`, `bank-branches`, `cantonments`, `power-plants`, `gas-fields`, `gi-products`, `export-processing-zones`, `weather-stations`) |
| `GET /api/fire-stations?district_id=&type=` | Fire stations |
| `GET /api/bus-terminals?district_id=&type=` | Bus terminals (unverified source) |
| `GET /api/tourist-place-districts?tourist_place_id=` | Junctions: `<entity>-divisions/districts/upazilas` (tourist-place, education-institution, port, airport, railway-station), `port-rivers` |
| `GET /api/analysis` | Division/district comparison (UI: `/analysis`) |
| `GET /api/<table>/<id>` | One row |
| `GET /api/search?q=` | Place search only (admin incl. mouzas, nature, tourist places, mass graves, hatbazars, transport places; 195,573 rows), BN/EN, multiword place+parent, generic words (`নদী`, `waterfall`). Other lists (schools, hospitals, banks…) keep per-table `?q=` on their own endpoint |

Parent filters resolve through the chain (e.g. `/api/villages?district_id=`); same on UI URLs. `type`/`status` filters accept code, Bengali or English label, exact match only. Numeric ranges: `min_<field>`/`max_<field>` (e.g. `min_population`, `min_length_km`); inapplicable/inverted → `400`.

Rebuild everything from `data/json` (CSV, MySQL SQL dump, SQLite, search index, sitemap) with one command: `node api-server/scripts/build-all.js`.

## Examples

```bash
curl "https://geo.jummania.com/api/districts?division_id=1"
curl "https://geo.jummania.com/api/villages?union_id=2969&perPage=100"
curl "https://geo.jummania.com/api/search?q=গুলশান"
curl "https://geo.jummania.com/api/search?q=gulshan"
```

## Data quality

- 36 main + 31 junction tables; 377,581 rows. Old waterfall/hill/university/primary/medical URLs 301 to the merged tag/category lists and keeper rows.
- Census 2022: 90,049 villages, population 165,158,616.
- Smallest evidenced parent; unverified values stay `null`, never guessed.
- Partial sources labelled; completeness not claimed.

## Roadmap

- Fill `name_bn`, coordinates, thana list from verified sources.
- Versioned releases + changelog.
- Corrections with a source: [issue](https://github.com/jummania/Bangladesh-Geo/issues) or PR.

## Sources

| Data | Source |
|---|---|
| Villages, population | BBS Census 2022, district series |
| Bengali names, geocodes | BBS Geocode 2017 |
| Coordinates, boundary codes | gis.gov.bd / ArcGIS |
| Admin structure | gov.bd portals, BBS Census 2022 |
| Thanas | NICAR (new); [bn.wikipedia](https://bn.wikipedia.org/wiki/বাংলাদেশের_থানার_তালিকা) base — no official complete list found |
| Postcodes, post offices | Bangladesh Post, ekdak.com; GeoNames coordinates (CC BY 4.0) |
| Mass graves | Ministry of Liberation War Affairs; [Songramer Notebook](https://songramernotebook.com/killing-fields) |
| Fire stations | Fire Service (fireservice.gov.bd), division PDFs, 7 Oct 2026 |
| Bus terminals | AllOfBD (allofbd.com/bus) — private, 'Unverified', completeness not claimed |
| Hatbazars | gov.bd upazila portals; OpenStreetMap (ODbL 1.0, © contributors) 1,526 rows + 1,862 coordinates; SocialBangla 2,771 rows |
| Primary schools | DPE IPEMIS directory, 28 Dec 2026 |
| Universities | UGC list (181) |
| Medical colleges | DGME list (115 source rows; 131 categorized) |
| Education institutions | BANBEIS 2024 + UGC + DPE IPEMIS, merged by `category` |
| Health facilities | DGHS registry + DGME, merged by `category` |
| Tourist, nature, transport | Government first (Parjatan, official river list, Fisheries/DBHWD, WARPO, Forest Dept, Railway, CAAB, BLPA/BIWTA, UGC); supporting labelled — [docs/SOURCES.md](docs/SOURCES.md), https://geo.jummania.com/sources |

Government data remains its publishers'. Wikipedia/Wikivoyage text: CC BY-SA 4.0. GeoNames: CC BY 4.0. OSM hatbazar data: ODbL 1.0.

## License

Code: [Apache 2.0](LICENSE). Data: [CC BY 4.0](LICENSE-DATA), credit "Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/".

---

Bangladesh Geo by [Sharif Uddin Jumman](https://jummania.com/), [Jummania](https://github.com/jummania). Keywords: Bangladesh, divisions, districts, upazilas, unions, villages, thanas, postcodes, mass graves, BBS Census 2022, open dataset, JSON, CSV, SQL, REST API.
