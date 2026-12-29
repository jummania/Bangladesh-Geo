# Bangladesh Geo

Open dataset, REST API and website for the administrative geography of Bangladesh: divisions, districts, upazilas, unions, villages, city corporations, municipalities, police stations (thanas), postcodes, 1971 mass graves, rivers and other nature lists, transport, universities, health and education institutions, mouzas, hatbazars, fire stations and bus terminals — 42 main tables (359,482 listed rows) plus 37 junction tables.

[![Live website](https://img.shields.io/badge/website-live-006a4e?style=flat-square)](https://geo.jummania.com/)
[![API](https://img.shields.io/badge/API-free%2C%20no%20key-1f6feb?style=flat-square)](https://geo.jummania.com/api)
[![Code license](https://img.shields.io/badge/code-Apache%202.0-555555?style=flat-square)](LICENSE)
[![Data license](https://img.shields.io/badge/data-CC%20BY%204.0-555555?style=flat-square)](LICENSE-DATA)
[![GitHub stars](https://img.shields.io/github/stars/jummania/Bangladesh-Geo?style=flat-square)](https://github.com/jummania/Bangladesh-Geo/stargazers)

**Website:** https://geo.jummania.com/  
**API base URL:** `https://geo.jummania.com/api`

| 90,049 villages | BBS Census 2022 | Bilingual dataset | Relational structure |
|---|---|---|---|
| Every union-level village in the census list | Households and population for 165,158,616 people | Bengali (`name_bn`) and English (`name_en`) names | Every row connected to its parent by id |

## Overview

Bangladesh Geo is a single, parent-connected dataset covering the full administrative hierarchy of Bangladesh, from division down to village, together with the urban and service geographies that sit alongside it: city corporations and their areas, municipalities and their areas, thanas, postcodes, documented 1971 mass graves (বধ্যভূমি / গণকবর), tourist places, rivers, haors, bils, islands, chars, hills, waterfalls, forests, railway stations, airports, ports, universities, health facilities, education institutions, government primary schools, bank branches, cantonments, power plants, mouzas, hatbazars, fire stations and bus terminals.

The same data is published in three forms: downloadable JSON, CSV and SQL files in this repository; a free REST API with no key required; and a browsable website for searching and exploring the hierarchy in Bengali or English.

## Features

1. **Relational by design** — villages belong to unions, unions to upazilas, upazilas to districts, districts to divisions; city areas, municipality areas, thanas, postcodes and mass graves are likewise connected to their parents, so the dataset imports as a real relational database rather than a set of flat lists.
2. **Bilingual names** — `name_bn` and `name_en` are carried side by side, and search works in either language: `গুলশান` and `gulshan` return comparable results.
3. **Census-backed population** — households and population, including male, female and hijra counts, from the BBS Population and Housing Census 2022, attached at village and area level.
4. **Official codes and coordinates** — BBS/geocode identifiers, latitude and longitude, and `formed_year` where a reliable source exists; tables are sorted by `formed_year`, oldest first.
5. **Free REST API** — no API key, open CORS, pagination on every list endpoint, and contains-search across all tables, ranked exact, then starts-with, then contains.
6. **Honest missing data** — a name, parent or coordinate that could not be verified is left `null` rather than guessed, so consumers can distinguish recorded fact from absence.

## Dataset structure

| Table | বাংলা | Rows | Parent |
|---|---|---:|---|
| `divisions` | বিভাগ | 8 | — |
| `districts` | জেলা | 64 | division |
| `upazilas` | উপজেলা | 503 | district |
| `unions` | ইউনিয়ন | 4,582 | upazila |
| `villages` | গ্রাম | 90,049 | union |
| `city_corporations` | সিটি কর্পোরেশন | 13 | district, division |
| `city_areas` | সিটি এলাকা | 4,517 | city corporation |
| `municipalities` | পৌরসভা | 325 | district, upazila |
| `municipality_areas` | পৌর এলাকা | 10,636 | municipality |
| `thanas` | থানা | 639 | district, upazila |
| `postcodes` | পোস্টকোড | 1,404 | division, district, upazila |
| `mass_graves` | বধ্যভূমি ও গণকবর | 3,058 | district, upazila, village |
| `special_units` | সেনানিবাস, সংরক্ষিত বন | 12 | district |
| `post_offices` | পোস্ট অফিস | 9,788 | thana, postcode |
| `tourist_places` | ভ্রমণের জায়গা | 2,248 | smallest evidenced parent |
| `rivers` | নদী | 1,415 | parent river, flowing districts/upazilas |
| `haors` | হাওর | 313 | flowing upazilas |
| `bils` | বিল | 2,844 | flowing upazilas |
| `islands` | দ্বীপ | 108 | district, upazila |
| `chars` | চর | 81 | district, upazila |
| `hills` | পাহাড় | 35 | district, upazila |
| `waterfalls` | ঝরনা | 40 | district, upazila |
| `forests` | বন ও জাতীয় উদ্যান | 53 | district, upazila |
| `railway_stations` | রেলস্টেশন | 571 | smallest evidenced parent |
| `airports` | বিমানবন্দর | 15 | smallest evidenced parent |
| `ports` | নদী-বন্দর | 84 | river, smallest evidenced parent |
| `universities` | বিশ্ববিদ্যালয় | 181 | smallest evidenced parent; EIIN (BANBEIS 2024) for 155 |
| `health_facilities` | স্বাস্থ্য প্রতিষ্ঠান | 39,458 | smallest matched parent (union/thana/municipality/upazila/district) |
| `education_institutions` | শিক্ষা প্রতিষ্ঠান | 36,534 | smallest matched parent (thana 33,621, upazila 2,795, district-only 118); BANBEIS 2024, English names only, EIIN |
| `primary_schools` | সরকারি প্রাথমিক বিদ্যালয় | 65,569 | smallest matched parent (union 55,125, municipality 3,521, thana 619, city corporation 836, upazila 5,274, district-only 194); IPEMIS/DPE government 39,160, nationalized 26,344, experimental 65; code, teachers, students, cluster; private/kindergarten not included |
| `power_plants` | বিদ্যুৎকেন্দ্র | 136 | BPDB Daily Electricity Generation Report 21 Nov 2026, Plants in operation register (one row per register entry/block, a/b sub-units merged); 135 operating + Rooppur Unit 1 test run, 27,645 MW total installed; imports, captive, commissioning and contract-expired plants excluded; smallest verified parent (upazila 116, thana 6, municipality 5, union 1, district 8); Bengali name only where verified (10) |
| `cantonments` | সেনানিবাস | 34 | smallest verified parent (union 12, thana 18, upazila 4); Bangladesh Army Cantonment Locations list (27) plus Jamuna, Mithamoin, Barishal, Padma (Ministry of Defence renaming notification, 12 Mar 2025, former names kept), Lalmonirhat and Sylhet (ISPR) and Guimara (supporting sources); Army list is old, completeness not claimed; Barishal mainly in Bakerganj Upazila (Lebukhali), part extending toward Dumki-Mirzaganj |
| `bank_branches` | ব্যাংক শাখা | 11,533 | smallest matched parent (thana 11,227, upazila 304, district-only 2); Bangladesh Bank reporting branches of 61 scheduled banks as on 31 Aug 2026, incl. 60 head offices; English names only, bank/branch codes; sub-branches/agent outlets not included |
| `hatbazars` | হাটবাজার | 8,489 | 4,230 from upazila gov.bd portal hatbazar lists (/pages/hatbazar) collected by script (structured lists for 500 of 503 upazilas, 149 declare 0; Adarsha Sadar 20 from its portal static list, 2014) plus 1,619 hatbazars matched from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) that were not in the government list, plus 2,788 from the SocialBangla hat-bazar list (socialbangla.com/hat-bazar; underlying data from upazila information portals and member submissions) matched with spelling-variant folding (120 variant duplicates matched instead of added, Bengali name filled for 95 rows; 16 probable variants and 82 same-name-different-upazila rows held back as suspects); latitude/longitude for 1,862 rows from OSM, including 326 government-list rows matched by name and area; government total about 10,265 (2022-23), so not a complete national list; smallest parent union 1,034 (only where address explicitly names the union), upazila 7,250, district 205 (city areas); address, lease value (year not stated on portals), area acres, chandina viti count where unambiguous; authority/info-officer personal details not published; OSM malls/plazas/complexes and unnamed marketplaces excluded; 148 duplicate rows merged away after pair-by-pair verification, final composition gov.bd 4,192 + OpenStreetMap 1,526 + SocialBangla 2,771 |
| `fire_stations` | ফায়ার স্টেশন | 543 | Fire Service and Civil Defence Directorate official contact list (fireservice.gov.bd, 8 division PDFs, last updated 7 Oct 2026); office rows excluded, stations only; smallest matched parent (thana 418, municipality 46, upazila 11, union 8, city area 6, district-only 54); official phone verbatim (3 incomplete/over-length in source left blank); Kalyanpur duplicate and Chattogram Zone-3 Kaptai repeat removed |
| `bus_terminals` | বাস টার্মিনাল | 86 | AllOfBD private bus directory (allofbd.com/bus) ‘Bus Terminals’ list — NOT a government list, every source detail page marked ‘Unverified’, some rows are highway hubs/counter areas, completeness not claimed; name BN/EN, address EN (BN only 8), approximate map-pin coordinates, type from name (central 60, inter-district 7, tourist 1, international 1, blank 17); smallest matched parent (thana 63, municipality 9, upazila 7, city area 2, district-only 5) |
| `medical_colleges` | মেডিকেল কলেজ | 115 | smallest evidenced parent (union 8, thana 50, municipality 15, upazila 30, city corporation 11, district-only 1) |
| `gas_fields` | গ্যাসক্ষেত্র | 29 | smallest evidenced parent (union/upazila/district) |
| `gi_products` | ভৌগোলিক নির্দেশক পণ্য | 67 | smallest evidenced parent (union 2, thana 1, upazila 13, district 42, division 4); nationwide products (5) have no parent; name is product only, full registered name in `registered_name_bn/en` |
| `export_processing_zones` | রপ্তানি প্রক্রিয়াকরণ অঞ্চল | 14 | smallest evidenced parent (union/thana/upazila/district) |
| `weather_stations` | আবহাওয়া কেন্দ্র | 51 | smallest evidenced parent (thana/upazila) |
| `mouzas` | মৌজা | 63,238 | BBS GIS/ArcGIS mauza boundary list; smallest matched parent (union 55,586, municipality 5,590, city corporation 1,280, upazila 782); (Part) rows where a mouza spans several unions/wards; Bengali name matched from same-named village/city area/municipality area or parent area for 54,178, dash for 9,060 (not guessed); villages/city areas/municipality areas carry `mouza_id` (89,848 / 4,514 / 10,620 linked by BBS geo code), so mouza population/households are the sum of its areas; detail pages of every parent also show numeric sums of listed children (primary teachers/students, health beds, medical seats, power capacity, EPZ/nature area, distributary length) in UI and API `aggregates` |

Many-to-many relations (for example a river flowing through several districts) are published as 37 junction tables in the same JSON/CSV folders, for example `river_districts` and `haor_upazilas`.

Files are organised as follows:

| Format | Location | Intended use |
|---|---|---|
| JSON | [`data/json/`](data/json/), one file per table | Applications, websites, APIs |
| CSV | [`data/csv/`](data/csv/), one file per table | Spreadsheets and data analysis |
| SQL | [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql) | MySQL / MariaDB import (79 tables: 42 main + 37 junction, primary keys and parent indexes; relations by id columns) |
| API and website | [`api-server/`](api-server/) | Source of the deployed API and UI |

### Schema

Field names are consistent across tables. Typical fields:

| Field | Meaning |
|---|---|
| `id` | Primary key, sequential within the table |
| `village_id`, `city_area_id`, `municipality_area_id`, `union_id`, `thana_id`, `municipality_id`, `upazila_id`, `city_corporation_id`, `district_id`, `division_id`, … | Parent reference, smallest parent first, `null` only where no parent could be verified |
| `name_bn`, `name_en` | Bengali and English names |
| `formed_year` | Year the unit was formed, where reliably documented (villages and unions carry no `formed_year`; municipalities: 12 government-verified so far, the rest `null`) |
| `bbs_code` | Official BBS / geocode identifier, where assigned |
| `latitude`, `longitude` | Coordinates in decimal degrees |
| `households`, `population` | Census 2022 counts |
| `population_male`, `population_female`, `population_hijra` | Census 2022 population breakdown |

Field order is the same everywhere (JSON, CSV, SQL and API): `id`
first, then parent ids smallest-to-largest (for example a village's
`union_id` before its derived `upazila_id`/`district_id`/`division_id`),
then `name_bn`, `name_en` and the remaining fields. Junction tables
are `id`, entity id, parent id.

Table-specific fields (for example `ward`, `thana_en`, `mauza_en`, `postcode`, `subdomain`) are documented by the data itself.

Parent-derivable values are not stored in the JSON/CSV/SQL files: a row
keeps its smallest evidenced parent (and many-to-many relations live in
the junction tables), so `division_id` is derived from `district_id`,
`district_id` of municipalities/thanas from their upazila or city
corporation, the `division_ids`/`district_ids`/`upazila_ids` arrays
from the junction tables, a post office's `postcode` from its
`postcode_id`, and a port's `type_bn`/`type_en` from its `type`. The
API still returns these derived fields, and parent filters accept them
as before; only the stored files are minimal. Where no smaller parent
is evidenced (for example a mass grave known only by district), that
ancestor id is stored — it is the only location information.

## API reference

Base URL: `https://geo.jummania.com/api`

No authentication is required and CORS is open. List responses use a consistent envelope:

```json
{ "data": [], "pagination": { "currentPage": 1, "perPage": 10, "total": 0, "totalPages": 1 } }
```

All list endpoints accept `page` and `perPage` (5–100, default 10; `per_page` is an alias) for pagination; legacy `limit`/`offset` are also accepted. An empty result is page 1 of 1 (`totalPages: 1`). Invalid numeric parameters — a non-integer or negative `page`/`perPage`/`limit`/`offset`, a non-numeric id filter such as `district_id=abc`, a duplicate parameter, or conflicting `perPage`+`limit` / `page`+`offset` — answer `400` instead of a silently clamped or empty list. Bengali digits are accepted in numeric parameters.

URLs are canonical and stable: ids are never reused or renumbered, and
non-canonical forms (different case, trailing slash, underscore slug,
leading-zero id, or the id of a duplicate row merged into another)
answer `301` to the canonical `/<table>/<id>` (UI) or
`/api/<table>/<id>` (API) URL.

| Endpoint | Description |
|---|---|
| `GET /api` | Index of endpoints with live row counts |
| `GET /api/divisions` | All divisions |
| `GET /api/districts?division_id=` | Districts, optionally within a division |
| `GET /api/upazilas?district_id=` | Upazilas, optionally within a district |
| `GET /api/unions?upazila_id=` | Unions, optionally within an upazila |
| `GET /api/villages?union_id=` | Villages with census population, optionally within a union (also `upazila_id`, `district_id`, `division_id`, resolved through the parent chain) |
| `GET /api/city-corporations` | City corporations |
| `GET /api/city-areas?city_corporation_id=` | City corporation areas and wards |
| `GET /api/municipalities?district_id=` | Municipalities |
| `GET /api/municipality-areas?municipality_id=` | Municipality areas and wards |
| `GET /api/thanas?district_id=` | Police stations (thanas) |
| `GET /api/postcodes?postcode=` | Postcodes |
| `GET /api/mass-graves?district_id=` | Documented 1971 mass graves |
| `GET /api/special-units` | Cantonments and reserved forests |
| `GET /api/post-offices?district_id=` | Post offices |
| `GET /api/tourist-places?district_id=&type=&tag=` | Tourist places (type: museum, mosque, archaeological_site, ancient_city, zamindar_house, rajbari, memorial…; tag: liberation_war_memorial, historic_fort, archaeological_museum, heritage_structure, pilgrimage_site, cultural_centre, natural_lake, dighi, pond, reservoir) |
| `GET /api/rivers?district_ids=` | Rivers (also `haors`, `bils`, `islands`, `chars`, `hills`, `waterfalls`, `forests`) |
| `GET /api/railway-stations?district_ids=` | Railway stations (also `airports`, `ports`, `universities`) |
| `GET /api/primary-schools?code=&type=` | Govt. primary schools (IPEMIS; also `education-institutions`, `health-facilities`, `medical-colleges`) |
| `GET /api/river-districts?river_id=` | Junction tables: `<entity>-divisions/districts/upazilas` and `port-rivers` |
| `GET /api/hatbazars?district_id=&type=` | Hatbazars (also `mouzas`, `bank-branches`, `cantonments`, `power-plants`, `gas-fields`, `gi-products`, `export-processing-zones`, `weather-stations`) |
| `GET /api/fire-stations?district_id=&type=` | Fire stations (official Fire Service list, with phone) |
| `GET /api/bus-terminals?district_id=&type=` | Bus terminals (AllOfBD directory, unverified — see dataset note) |
| `GET /api/analysis` | Division/district comparison calculated from all current tables (population, villages, mouzas, nature, tourist places, health/education, hatbazars, fire stations, bus terminals and more); the same figures are browsable at `/analysis` |
| `GET /api/<table>/<id>` | A single row by id |
| `GET /api/search?q=` | Search across all tables, in Bengali or English: contains-matching, multiword place+parent (`তালশহর ব্রাহ্মণবাড়িয়া`), generic table words (`নদী`, `রেলস্টেশন`, `পোস্ট অফিস`, `waterfall`, `বিশ্ববিদ্যালয়`) returning that table first, and curated major-river aliases (`padma` finds পদ্মা) |

Parent filters follow the parent chain: a table that stores only its
smallest parent still accepts the larger ones — for example
`/api/villages?district_id=` resolves village → union → upazila →
district, `/api/unions?division_id=` and `/api/city-areas?district_id=`
likewise, and singular `district_id` on many-to-many tables (rivers,
haors, …) matches their `district_ids` list. The same filters work on
the UI list URLs (e.g. `/villages?upazila_id=`).

Tables with a type/status also accept it as a filter — `type` (e.g.
`/api/universities?type=public`, `/api/forests?type=national_park`,
`/api/mass-graves?type=mass_grave`), `status` (`/api/ports?status=
operational`, `/api/islands?status=vanished`), `type_bn` on thanas and
`status_bn` on railway stations. The value may be the raw code, its
Bengali label or its English label (`type=public`, `type=সরকারি` and
`type=Public` are the same filter); matching is exact-label, never
substring, so `সরকারি` does not pull in `বেসরকারি`.

Numeric fields also accept inclusive range filters — `min_<field>` and
`max_<field>`: `population` and `households` on the administrative
tables (derived totals where the row stores none), `formed_year`,
`established_year`, `opened_year`, `length_km` (rivers), `area_ha`,
`height_m`, `elevation_m` and `train_count` where the table carries the
field. For example `/api/villages?min_population=10000`,
`/api/districts?min_formed_year=1800&max_formed_year=1900` and
`/api/rivers?min_length_km=100`. Rows with no value never match a
range; Bengali digits are accepted. An inapplicable, non-numeric or
inverted (`min` greater than `max`) range answers `400`, and the same
parameters work on the UI list URLs.

## API examples

Districts of a division:

```bash
curl "https://geo.jummania.com/api/districts?division_id=1"
```

Villages of a union, paginated:

```bash
curl "https://geo.jummania.com/api/villages?union_id=2969&limit=100&offset=0"
```

Search in Bengali or English:

```bash
curl "https://geo.jummania.com/api/search?q=গুলশান"
curl "https://geo.jummania.com/api/search?q=gulshan"
```

JavaScript:

```js
const response = await fetch(
  "https://geo.jummania.com/api/search?q=তালশহর"
);
const { data, total } = await response.json();
```

PHP:

```php
<?php
$json = file_get_contents(
    "https://geo.jummania.com/api/postcodes?postcode=1000"
);
$data = json_decode($json, true);
```

## Data quality

- Village, household and population figures reconcile exactly with the BBS Census 2022 district files: 90,049 union villages, 105,202 village and area rows in total, and a national population of 165,158,616.
- Parent connections were checked against the census and GIS sources; same-name upazilas in different districts (for example Lohagara, Kaliganj, Daulatpur) were verified individually so that unions and villages sit under the correct district.
- Bengali names come from the official BBS geocode list and verified local sources. Where no Bengali name could be confirmed, `name_bn` remains `null`; the same rule applies to unverified parents, coordinates and formed years.
- Known limits are stated rather than hidden: the thana list currently holds 639 (a claimed total of 640 is unverified), and some places still have only a district-level parent, and a small number of village coordinates and BBS codes are not yet available.

## Roadmap

- Fill remaining `name_bn` values from verified sources.
- Complete the thana list to the official count, with upazila parents.
- Add coordinates for the remaining villages and areas.
- Publish versioned dataset releases with a changelog.

Corrections are welcome, particularly with a source: please open an [issue](https://github.com/jummania/Bangladesh-Geo/issues) or a pull request.

## Sources and attribution

| Data | Source |
|---|---|
| Villages, areas, households, population | Bangladesh Bureau of Statistics (BBS), Population and Housing Census 2022, district series |
| Bengali names, geocodes | Bangladesh Bureau of Statistics (BBS), Geocode, 2017 |
| Coordinates, boundary codes | GIS portal and ArcGIS services, gis.gov.bd |
| Division, district, upazila and union structure | Government of Bangladesh administrative portals (gov.bd) and BBS Census 2022 |
| Thanas | NICAR approvals (government) for new thanas; base list from supporting source [বাংলাদেশের থানার তালিকা](https://bn.wikipedia.org/wiki/বাংলাদেশের_থানার_তালিকা), Bengali Wikipedia — no published official complete list found |
| Postcodes and post offices | Bangladesh Post Office (bdpost.gov.bd) and ekdak.com; approximate postcode coordinates from GeoNames (CC BY 4.0) |
| Mass graves | Ministry of Liberation War Affairs, Government of Bangladesh; [Songramer Notebook](https://songramernotebook.com/killing-fields) |
| Fire stations | Fire Service and Civil Defence Directorate (fireservice.gov.bd), official division contact lists (PDF), last updated 7 October 2026 |
| Bus terminals | AllOfBD private bus directory (allofbd.com/bus) — not a government list; source pages marked 'Unverified', completeness not claimed |
| Hatbazar additions and coordinates | OpenStreetMap contributors (openstreetmap.org), ODbL 1.0 — 1,526 hatbazars not in the upazila gov.bd list and coordinates for 1,862 hatbazars, matched by name and area 28 December 2026; SocialBangla (socialbangla.com/hat-bazar) — 2,771 further hatbazars (underlying data from upazila information portals and member submissions), spelling-variant matched 29 December 2026 |
| Govt. primary schools | Directorate of Primary Education (DPE), IPEMIS school directory (ipemis.dpe.gov.bd/search-school), collected 28 December 2026; teacher/student totals verified against official IPEMIS totals |
| Tourist places, rivers, haors, bils, islands, chars, hills, waterfalls, forests, railway stations, airports, ports, universities | Government sources first (Parjatan, official river list, Fisheries/DBHWD, WARPO, Forest Department, Bangladesh Railway, CAAB, BLPA/BIWTA, UGC), non-government sources labelled supporting — full per-dataset list in [docs/SOURCES.md](docs/SOURCES.md) and https://geo.jummania.com/sources |

Original government data remains the property of its respective publishers. This project compiles, connects and republishes it in open formats with attribution. Description text taken from Wikipedia/Wikivoyage remains CC BY-SA 4.0, attributed to the respective Wikimedia contributors; approximate postcode coordinates from GeoNames are CC BY 4.0; hatbazar additions and coordinates from OpenStreetMap are ODbL 1.0, © OpenStreetMap contributors.

## License

Code is licensed under the [Apache License 2.0](LICENSE); data is licensed under [CC BY 4.0](LICENSE-DATA) with credit: "Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/".

---

Bangladesh Geo — an open-source dataset, API and website by [Sharif Uddin Jumman](https://jummania.com/), [Jummania](https://github.com/jummania).

Keywords: Bangladesh divisions, districts, upazilas, unions, villages, thanas, postcodes, city corporations, municipalities, mass graves, BBS Census 2022, open dataset, JSON, CSV, SQL, REST API.
