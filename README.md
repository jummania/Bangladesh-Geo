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

**Nature & Water (প্রকৃতি ও জল)**

| Table | বাংলা | Rows |
|---|---|---:|
| `rivers` | নদী | 1,415 |
| `haors` | হাওর | 313 |
| `bils` | বিল | 2,844 |
| `islands` | দ্বীপ | 108 |
| `chars` | চর | 81 |
| `hills` | পাহাড় | 35 |
| `waterfalls` | ঝরনা | 40 |
| `forests` | বন ও জাতীয় উদ্যান | 53 |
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
| `universities` | বিশ্ববিদ্যালয় | 181 |
| `education_institutions` | শিক্ষা প্রতিষ্ঠান | 36,534 |
| `primary_schools` | সরকারি প্রাথমিক বিদ্যালয় | 65,569 |
| `medical_colleges` | মেডিকেল কলেজ | 115 |
| `health_facilities` | স্বাস্থ্য প্রতিষ্ঠান | 39,458 |

**Places & Services (জায়গা ও সেবা)**

| Table | বাংলা | Rows |
|---|---|---:|
| `tourist_places` | ভ্রমণের জায়গা | 2,248 |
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
| `hatbazars` | হাটবাজার | 8,489 |
| `power_plants` | বিদ্যুৎকেন্দ্র | 136 |

Many-to-many relations (for example a river flowing through several districts) are published as 37 junction tables in the same JSON/CSV folders, for example `river_districts` and `haor_upazilas`.

Files are organised as follows:

| Format | Location | Intended use |
|---|---|---|
| JSON | [`data/json/`](data/json/), one file per table | Applications, websites, APIs |
| CSV | [`data/csv/`](data/csv/), one file per table | Spreadsheets and data analysis |
| SQL | [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql) | MySQL / MariaDB import (79 tables: 42 main + 37 junction, primary keys and parent indexes; relations by id columns) |
| API and website | [`api-server/`](api-server/) | Source of the deployed API and UI |

### Schema

The stored JSON, CSV and SQL files use the same table and field names.
All 42 main tables carry `id`, `name_bn` and `name_en`; the 37 junction
tables carry only `id` and the two ids they connect (for example
`river_districts` is `id`, `river_id`, `district_id`). A field that is
present in a table is present on every row: an unverified or inapplicable
value is `null` in JSON/SQL and empty in CSV, never guessed. Either name
may be `null` where that language's name has not been verified; names are
never filled by falling back to the other language.

Common fields:

| Field | Present in | Meaning |
|---|---|---|
| `id` | all 79 tables | Primary key, stable within the table; ids are not reused or renumbered |
| `mouza_id`, `village_id`, `city_area_id`, `municipality_area_id`, `union_id`, `thana_id`, `municipality_id`, `city_corporation_id`, `special_unit_id`, `upazila_id`, `district_id`, `division_id` | tables with a place parent | Parent reference. The smallest evidenced parent is stored (village/city area/municipality area/mouza → union/thana/municipality/city corporation → upazila → district → division); alternative parent columns that do not apply to a row are `null`, and a larger ancestor is stored as the fallback where no smaller parent is evidenced |
| `parent_river_id`, `postcode_id` | `rivers`, `post_offices` | The river a branch flows into; the postcode a post office belongs to |
| `name_bn`, `name_en` | all 42 main tables | Bengali and English names, either of which may be `null` |
| `type`, `status`, `tags` | 17, 5 and 1 main tables | Category/status codes (for example forest `national_park`, port `sea`, university `public`); `mass_graves.type` and `tourist_places.tags` are arrays because a row can belong to several categories, stored as JSON text in CSV/SQL. `type_bn` is also stored on `thanas` and `health_facilities` |
| `formed_year` | 8 administrative tables | Year formed where reliably documented: complete for divisions, districts, upazilas and city corporations, 12 of 325 municipalities so far, and still `null` throughout `city_areas`, `municipality_areas` and `special_units`. Other tables use their own year fields (`established_year`, `opened_year`, `discovery_year`, `application_year`, `certificate_year`, `closed_year`) |
| `bbs_code` | 10 administrative tables | Official BBS/geocode identifier where assigned. Other official codes keep their own names: `code` (mouzas, health facilities, primary schools), `eiin`, `station_code`, `bank_code`/`branch_code`, `iata`/`icao`, `wmo_id`, `registration_no`, `postcode` |
| `latitude`, `longitude` | 20 main tables | Coordinates in decimal degrees, `null` where unverified. `coordinate_precision` (postcodes, tourist places, hatbazars, bus terminals) says whether a point is the exact place, an approximate area point or a parent centroid — a centroid is never presented as an exact location |
| `households`, `population`, `population_male`, `population_female`, `population_hijra` | `villages`, `city_areas`, `municipality_areas` | BBS Census 2022 counts at village/area level |
| `description_bn`, `description_en`, `description` | 9 main tables | Longer text where a source provides it (`description` on mass graves and tourist places, the `_bn`/`_en` pair elsewhere); `address_bn`/`address_en` and `location_text*` carry address/location wording where that is all the source gives |

Table-specific fields follow the same naming style, for example `ward` and
`ward_code` (city/municipality areas), `mauza_en`/`mauza_code`/
`village_code` (census areas), `length_km`, `source_mouth` and
`outfall_mouth` (rivers), `area_ha`/`area_acres`, `height_m`,
`elevation_m`/`altitude_m`, `segments` (haors/bils), `line_bn`/`line_en`,
`platforms`, `tracks`, `train_count` (railway stations), `level`,
`management`, `is_mpo` (education institutions), `beds`, `agency`,
`is_private` (health facilities), `teachers`, `students` (primary
schools), `seats` (medical colleges), `fuel`, `ownership`, `capacity_mw`
(power plants), `lease_value_bdt`, `chandina_viti_count` (hatbazars),
`registered_name_bn`/`registered_name_en` (GI products) and `phone`
(fire stations).

Stored field order is generally `id` first, then parent ids smallest-to-largest,
then `name_bn`, `name_en` and the remaining fields; junction tables are
`id`, entity id, parent id. Many-to-many relations are canonical in the
junction tables, not duplicated as id arrays in the stored rows (the one
exception is `ports`, which also stores `union_ids`/`thana_ids`).

The API returns a superset of the stored row. At load/response time it
derives the ancestor ids and names (`upazila_id` … `division_id`,
`union_bn`/`union_en` … `division_bn`/`division_en`), the many-to-many
`*_ids` arrays from the junction tables, `nearest_parent` (the closest
known parent, with its table and names), category labels where defined (`type_bn`/
`type_en`, `tags_bn`/`tags_en`), a post office's `postcode`, and census
totals/child aggregates (`population_total`, `households_total`,
`aggregates`) on parent rows. List responses omit the long
`description*` fields; detail responses include them. The stored
JSON/CSV/SQL files remain the minimal form described above.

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
