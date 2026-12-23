<div align="center">

# 🇧🇩 Bangladesh Geo

### বিভাগ · জেলা · উপজেলা · ইউনিয়ন · গ্রাম · থানা · পোস্টকোড

**The complete administrative geography of Bangladesh — open dataset, free REST API & browsable website.**
Divisions, districts, upazilas, unions, **90,049 villages**, city corporations, municipalities,
police stations (thanas), postcodes and 1971 mass graves — in Bengali & English,
with BBS codes, coordinates, formed year and 2022 census population.

[![Live Website](https://img.shields.io/badge/🌐_Live_Website-Visit-006a4e?style=for-the-badge)](https://bangladesh-divisions-districts-and.vercel.app/)
[![Free API](https://img.shields.io/badge/🔌_Free_API-No_Key_Needed-f42a41?style=for-the-badge)](https://bangladesh-divisions-districts-and.vercel.app/api)
[![License](https://img.shields.io/badge/License-Apache_2.0-1f6feb?style=for-the-badge)](LICENSE)

[![GitHub stars](https://img.shields.io/github/stars/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information?style=flat-square&logo=github)](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information?style=flat-square&logo=github)](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/network/members)
[![Last commit](https://img.shields.io/github/last-commit/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information?style=flat-square)](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/commits/main)
[![Villages](https://img.shields.io/badge/Villages-90%2C049-006a4e?style=flat-square)](#-whats-inside)
[![Population](https://img.shields.io/badge/Census_2022-165%2C158%2C616-f42a41?style=flat-square)](#-whats-inside)

**[🌐 Website](https://bangladesh-divisions-districts-and.vercel.app/)** ·
**[🔌 API](https://bangladesh-divisions-districts-and.vercel.app/api)** ·
**[🔍 Try search: গুলশান](https://bangladesh-divisions-districts-and.vercel.app/api/search?q=%E0%A6%97%E0%A7%81%E0%A6%B2%E0%A6%B6%E0%A6%BE%E0%A6%A8)** ·
**[📦 Dataset](#-dataset-json--csv--sql)** ·
**[🤝 Contribute](#-contributing)**

</div>

---

| 🗂️ Relational | 🌐 Bilingual | 📊 Census-backed | 🔌 Free API |
|---|---|---|---|
| Every row connected to its parent by id — a true relational database, not flat lists | `name_bn` + `name_en` everywhere; search in বাংলা or English | Households & population (male/female/hijra) from **BBS Census 2022** | No key, CORS open, pagination & contains-search across all tables |

| 📍 Coordinates | 🏛️ BBS codes | 🕰️ Formed year | ✅ Honest nulls |
|---|---|---|---|
| Latitude/longitude for villages, areas & unions | Official geocode/BBS code per row where available | Tables sorted by `formed_year` — oldest place is `id = 1` | Unverified parent or name stays `null`, never guessed |

## 📊 What's inside

| Table | বাংলা | Rows | Parent |
|---|---|---:|---|
| `divisions` | বিভাগ | **8** | — |
| `districts` | জেলা | **64** | division |
| `upazilas` | উপজেলা | **503** | district |
| `unions` | ইউনিয়ন | **4,582** | upazila |
| `villages` | গ্রাম | **90,049** | union |
| `city_corporations` | সিটি কর্পোরেশন | **12** | district / division |
| `city_areas` | সিটি এলাকা / ওয়ার্ড | **4,307** | city corporation |
| `municipalities` | পৌরসভা | **327** | district / upazila |
| `municipality_areas` | পৌর এলাকা / ওয়ার্ড | **10,846** | municipality |
| `thanas` | থানা (police stations) | **638** | district / upazila |
| `postcodes` | পোস্টকোড | **1,349** | division / district / upazila |
| `mass_graves` | গণকবর (1971 killing fields) | **2,768** | district / upazila / village |
| `special_units` | সেনানিবাস / সংরক্ষিত বন | **12** | district |

<details>
<summary><b>🧩 How the tables connect (architecture)</b></summary>

```mermaid
flowchart TD
    D[Division বিভাগ · 8] --> DI[District জেলা · 64]
    DI --> U[Upazila উপজেলা · 503]
    U --> UN[Union ইউনিয়ন · 4,582]
    UN --> V[Village গ্রাম · 90,049]
    DI --> CC[City Corporation · 12] --> CA[City Area · 4,307]
    DI --> M[Municipality পৌরসভা · 327] --> MA[Municipality Area · 10,846]
    DI --> T[Thana থানা · 638]
    DI --> P[Postcode · 1,349]
    DI --> MG[Mass Grave গণকবর · 2,768]
```

One repo, one Vercel project: UI at `/`, API at `/api` — source in
[`api-server/`](api-server/), dataset files in [`data/`](data/).

</details>

## 🔌 Free API

Base URL: **`https://bangladesh-divisions-districts-and.vercel.app/api`**
No API key · CORS open · JSON: `{ data, count, total, limit, offset }`

```bash
# Districts of a division
curl "https://bangladesh-divisions-districts-and.vercel.app/api/districts?division_id=1"

# Villages of a union, paginated
curl "https://bangladesh-divisions-districts-and.vercel.app/api/villages?union_id=2969&limit=100&offset=0"

# Search — Bengali or English, across every table
curl "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=গুলশান"
curl "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=gulshan"
```

```js
// JavaScript (browser / Node)
const res = await fetch(
  "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=তালশহর"
);
const { data, total } = await res.json();
```

```php
<?php // PHP
$json = file_get_contents(
  "https://bangladesh-divisions-districts-and.vercel.app/api/postcodes?postcode=1000"
);
$data = json_decode($json, true);
```

| Endpoint | Returns |
|---|---|
| `GET /api` | Index, endpoints & live row counts |
| `GET /api/divisions` · `/api/districts?division_id=` | Divisions, districts |
| `GET /api/upazilas?district_id=` · `/api/unions?upazila_id=` | Upazilas, unions |
| `GET /api/villages?union_id=` | Villages with census population |
| `GET /api/city-corporations` · `/api/city-areas?city_corporation_id=` | City corporations & areas |
| `GET /api/municipalities?district_id=` · `/api/municipality-areas?municipality_id=` | Municipalities & areas |
| `GET /api/thanas?district_id=` | Police stations (থানা) |
| `GET /api/postcodes?postcode=1000` | Post offices & postcodes |
| `GET /api/mass-graves?district_id=` | 1971 mass graves / বধ্যভূমি |
| `GET /api/<table>/<id>` | Single row by id |
| `GET /api/search?q=` | Contains-search across **all** tables, ranked exact → starts-with → contains |

All list endpoints support `limit` & `offset` pagination.

## 📦 Dataset (JSON · CSV · SQL)

| Format | Location | Best for |
|---|---|---|
| **JSON** | [`data/json/`](data/json/) — one file per table | Apps, websites, APIs |
| **CSV** | [`data/csv/`](data/csv/) — same tables | Excel, pandas, analysis |
| **SQL** | [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql) | MySQL/MariaDB import, foreign keys included |

Typical fields: `id`, parent id (e.g. `union_id`), `name_en`, `name_bn`,
`formed_year`, `bbs_code`, `latitude`, `longitude`, `households`,
`population`, `population_male`, `population_female`, `population_hijra`.

## 🖥️ Website UI

Browse বিভাগ থেকে গ্রাম পর্যন্ত and search everything in Bengali or English:
**[bangladesh-divisions-districts-and.vercel.app](https://bangladesh-divisions-districts-and.vercel.app/)**

## 📚 Sources

| Data | Source |
|---|---|
| Villages, households, population | **BBS Population & Housing Census 2022** (Bangladesh Bureau of Statistics) |
| Bengali names, geocodes | **BBS Geocode (2017)** |
| Coordinates, codes | **GIS portal / ArcGIS** (gis.gov.bd) |
| Thanas | [Wikipedia (bn) — বাংলাদেশের থানার তালিকা](https://bn.wikipedia.org/wiki/বাংলাদেশের_থানার_তালিকা) |
| Postcodes | [ifahimreza/bangladesh-geojson](https://github.com/ifahimreza/bangladesh-geojson) |
| Mass graves | Ministry of Liberation War Affairs · [Songramer Notebook](https://songramernotebook.com/killing-fields) |

## 🛣️ Roadmap

- [ ] Fill remaining Bengali names (`name_bn` nulls) with verified sources
- [ ] Complete thana list (official count 654) with upazila parents
- [ ] Village-level coordinates for the remaining rows
- [ ] Custom domain for the API & UI

## 🤝 Contributing

Found a wrong name, a missing village, or a newer union/thana?
Open an [issue](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/issues)
or a pull request — corrections **with a source** are especially welcome.
বাংলাদেশের প্রতিটি গ্রামের সঠিক তথ্য সবার কাছে পৌঁছে দেওয়াই লক্ষ্য।

## 📄 License

[Apache License 2.0](LICENSE) — free to use, share and build upon,
including commercially, with attribution.

---

<div align="center">

**Bangladesh divisions · districts · upazilas · unions · villages · thanas ·
postcodes · city corporations · municipalities · mass graves — open dataset, free API & UI**

Made with ❤️ by [Sharif Uddin Jumman](https://jummania.com/) ·
[Jummania](https://github.com/jummania)

⭐ If this helps your project, a star keeps it growing.

</div>
