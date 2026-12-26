# Bangladesh Geo

Open dataset, REST API and website for the administrative geography of Bangladesh: divisions, districts, upazilas, unions, villages, city corporations, municipalities, police stations (thanas), postcodes and 1971 mass graves.

[![Live website](https://img.shields.io/badge/website-live-006a4e?style=flat-square)](https://geo.jummania.com/)
[![API](https://img.shields.io/badge/API-free%2C%20no%20key-1f6feb?style=flat-square)](https://geo.jummania.com/api)
[![License](https://img.shields.io/badge/license-Apache%202.0-555555?style=flat-square)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information?style=flat-square)](https://github.com/jummania/Bangladesh-Geo/stargazers)

**Website:** https://geo.jummania.com/  
**API base URL:** `https://geo.jummania.com/api`

| 90,049 villages | BBS Census 2022 | Bilingual dataset | Relational structure |
|---|---|---|---|
| Every union-level village in the census list | Households and population for 165,158,616 people | Bengali (`name_bn`) and English (`name_en`) names | Every row connected to its parent by id |

## Overview

Bangladesh Geo is a single, parent-connected dataset covering the full administrative hierarchy of Bangladesh, from division down to village, together with the urban and service geographies that sit alongside it: city corporations and their areas, municipalities and their areas, thanas, postcodes and documented 1971 mass graves (বধ্যভূমি / গণকবর).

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
| `city_corporations` | সিটি কর্পোরেশন | 12 | district, division |
| `city_areas` | সিটি এলাকা | 4,307 | city corporation |
| `municipalities` | পৌরসভা | 326 | district, upazila |
| `municipality_areas` | পৌর এলাকা | 10,846 | municipality |
| `thanas` | থানা | 638 | district, upazila |
| `postcodes` | পোস্টকোড | 1,349 | division, district, upazila |
| `mass_graves` | বধ্যভূমি ও গণকবর | 3,040 | district, upazila, village |
| `special_units` | সেনানিবাস, সংরক্ষিত বন | 12 | district |
| `tourist_places` | ভ্রমণের জায়গা | 2,017 | union, thana, upazila, district, division |
| `rivers` | নদী | 1,415 | parent river (`parent_river_id`, distributary relation) |
| `haors` | হাওর | 313 | division, district, upazila (junction tables) |
| `river_divisions` / `river_districts` / `river_upazilas` | নদী junction | — | river ↔ division/district/upazila |
| `haor_divisions` / `haor_districts` / `haor_upazilas` | হাওর junction | — | haor ↔ division/district/upazila |
| `bils` | বিল | 2,844 | division, district, upazila (junction tables) |
| `islands` | দ্বীপ | 109 | division, district, upazila (junction tables) |
| `chars` | চর | 81 | division, district, upazila (junction tables) |
| `hills` | পাহাড় | 35 | division, district, upazila (junction tables) |
| `waterfalls` | ঝরনা | 40 | division, district, upazila (junction tables) |
| `forests` | বন ও জাতীয় উদ্যান | 53 | division, district, upazila (junction tables) |
| `railway_stations` | রেলস্টেশন | 542 | division, district, upazila (junction tables); `status: proposed` on 10 not yet operating |
| `airports` | বিমানবন্দর | 15 | division, district, upazila (junction tables) |
| `ports` | বন্দর | 84 | division, district, upazila (junction tables); `status: closed`/`suspended` where applicable |
| `universities` | বিশ্ববিদ্যালয় | 181 | division, district, upazila (junction tables) |
| `post_offices` | পোস্ট অফিস | 9,788 | thana, upazila, district, division, postcode |

Files are organised as follows:

| Format | Location | Intended use |
|---|---|---|
| JSON | [`data/json/`](data/json/), one file per table | Applications, websites, APIs |
| CSV | [`data/csv/`](data/csv/), one file per table | Spreadsheets and data analysis |
| SQL | [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql) | MySQL / MariaDB import, with foreign keys |
| API and website | [`api-server/`](api-server/) | Source of the deployed API and UI |

### Schema

Field names are consistent across tables. Typical fields:

| Field | Meaning |
|---|---|
| `id` | Primary key, sequential within the table |
| `division_id`, `district_id`, `upazila_id`, `union_id`, … | Parent reference, `null` only where no parent could be verified |
| `name_en`, `name_bn` | English and Bengali names |
| `formed_year` | Year the unit was formed, where reliably documented |
| `bbs_code` | Official BBS / geocode identifier, where assigned |
| `latitude`, `longitude` | Coordinates in decimal degrees |
| `households`, `population` | Census 2022 counts |
| `population_male`, `population_female`, `population_hijra` | Census 2022 population breakdown |

Table-specific fields (for example `ward`, `thana_en`, `mauza_en`, `postcode`, `subdomain`) are documented by the data itself and returned unchanged by the API.

Parent names are not duplicated in child rows: a row carries only its parent ids (for example a postcode has `division_id`, `district_id`, `upazila_id`, not `district_en`). Resolve names by joining the parent table, or use `/api/search`, which also matches parent names. The one exception is provenance: where a parent could not be verified and the id is `null`, the source name is kept (for example `upazila_en` on a postcode with no `upazila_id`, or `district_name_source` on an unmatched mass grave).

## API reference

Base URL: `https://geo.jummania.com/api`

No authentication is required and CORS is open. List responses use a consistent envelope:

```json
{
  "data": [],
  "pagination": {
    "currentPage": 1,
    "perPage": 10,
    "total": 90049,
    "totalPages": 9005,
    "previousPage": null,
    "nextPage": 2,
    "hasPrevious": false,
    "hasNext": true,
    "offset": 0
  }
}
```

All list endpoints accept `page` and `perPage` for pagination (default `page=1`, `perPage=10`; `perPage` can be set to any value from a minimum of `5` to a maximum of `100`, for example `?page=2&perPage=50`). The website lists use the same default of 10 rows per page and the same `perPage` parameter. The legacy `limit` and `offset` parameters are still accepted and map to `perPage` and `offset`. Search responses add `total`, `counts_by_table` and `q` alongside `data` and `pagination`.

The website URL structure mirrors the API: removing `/api` from an API URL opens the same data in the UI, and adding `/api` to a website URL returns the same data as JSON. For example, `/villages?union_id=2969` in the browser and `GET /api/villages?union_id=2969` as JSON; likewise `/villages/8191`, `/thanas?district_id=3` and `/search?q=গুলশান`.


| Endpoint | Description |
|---|---|
| `GET /api` | Index of endpoints with live row counts |
| `GET /api/divisions` | All divisions |
| `GET /api/districts?division_id=` | Districts, optionally within a division |
| `GET /api/upazilas?district_id=` | Upazilas, optionally within a district |
| `GET /api/unions?upazila_id=` | Unions, optionally within an upazila |
| `GET /api/villages?union_id=` | Villages with census population, optionally within a union |
| `GET /api/city-corporations` | City corporations |
| `GET /api/city-areas?city_corporation_id=` | City corporation areas and wards |
| `GET /api/municipalities?district_id=` | Municipalities |
| `GET /api/municipality-areas?municipality_id=` | Municipality areas and wards |
| `GET /api/thanas?district_id=` | Police stations (thanas) |
| `GET /api/postcodes?postcode=` | Post offices and postcodes |
| `GET /api/mass-graves?district_id=` | Documented 1971 mass graves |
| `GET /api/special-units` | Cantonments and reserved forests |
| `GET /api/tourist-places?district_id=` | Tourist places |
| `GET /api/rivers?parent_river_id=` | Rivers; `parent_river_id` lists the distributaries (শাখা নদী) of a parent river |
| `GET /api/haors?district_ids=` | Haors |
| `GET /api/river-districts?river_id=` | River–district junction (also river-divisions, river-upazilas, haor-divisions, haor-districts, haor-upazilas) |
| `GET /api/post-offices?district_id=` | Post offices with postcodes |
| `GET /api/post-offices?postcode_id=` | Post offices under one postcode (parent: `postcodes.id`) |
| `GET /api/<table>/<id>` | A single row by id |
| `GET /api/search?q=` | Contains-search across all tables, in Bengali or English |

## API examples

Districts of a division:

```bash
curl "https://geo.jummania.com/api/districts?division_id=1"
```

Villages of a union, paginated:

```bash
curl "https://geo.jummania.com/api/villages?union_id=2969&page=1&perPage=100"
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
const { data, pagination } = await response.json();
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
- Known limits are stated rather than hidden: the thana list currently holds 638 of the officially stated 654, metropolitan thanas and city post offices have no upazila parent, and a small number of village coordinates and BBS codes are not yet available.

## Roadmap

- Fill remaining `name_bn` values from verified sources.
- Complete the thana list to the official count, with upazila parents.
- Add coordinates for the remaining villages and areas.
- Move the API and website to a custom domain.
- Publish versioned dataset releases with a changelog.

Corrections are welcome, particularly with a source: please open an [issue](https://github.com/jummania/Bangladesh-Geo/issues) or a pull request.

## Sources and attribution

| Data | Source |
|---|---|
| Villages, areas, households, population | Bangladesh Bureau of Statistics (BBS), Population and Housing Census 2022, district series |
| Bengali names, geocodes | Bangladesh Bureau of Statistics (BBS), Geocode, 2017 |
| Coordinates, boundary codes | GIS portal and ArcGIS services, gis.gov.bd |
| Division, district, upazila and union structure | Government of Bangladesh administrative listings, compiled and maintained in this repository since 2024 |
| Thanas | [বাংলাদেশের থানার তালিকা](https://bn.wikipedia.org/wiki/বাংলাদেশের_থানার_তালিকা), Bengali Wikipedia |
| Postcodes | [ifahimreza/bangladesh-geojson](https://github.com/ifahimreza/bangladesh-geojson) |
| Post offices | [ekdak.com](https://ekdak.com/thikana/postcode/), Bangladesh Post Office |
| Mass graves | Ministry of Liberation War Affairs, Government of Bangladesh; [Songramer Notebook](https://songramernotebook.com/killing-fields) |

Original government data remains the property of its respective publishers. This project compiles, connects and republishes it in open formats with attribution.

## License

Licensed under the [Apache License 2.0](LICENSE). You may use, share and build upon this dataset, including commercially, with attribution.

---

Bangladesh Geo — an open-source dataset, API and website by [Sharif Uddin Jumman](https://jummania.com/), [Jummania](https://github.com/jummania).

Keywords: Bangladesh divisions, districts, upazilas, unions, villages, thanas, postcodes, city corporations, municipalities, mass graves, BBS Census 2022, open dataset, JSON, CSV, SQL, REST API.
