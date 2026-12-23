<div align="center">

# 🇧🇩 Bangladesh Geo Dataset, API & UI

### বাংলাদেশের বিভাগ, জেলা, উপজেলা, ইউনিয়ন, গ্রাম, থানা ও পোস্টকোড — এক জায়গায়

**Open dataset + free REST API + browsable website** for the complete
administrative geography of Bangladesh: divisions, districts, upazilas,
unions, villages, city corporations, municipalities, police stations
(thanas), postcodes and 1971 mass graves — with Bengali & English names,
BBS codes, latitude/longitude, formed year and 2022 census population.

[![Live Website](https://img.shields.io/badge/🌐_Live_Website-Visit-006a4e?style=for-the-badge)](https://bangladesh-divisions-districts-and.vercel.app/)
[![API](https://img.shields.io/badge/🔌_Free_API-No_Key_Needed-f42a41?style=for-the-badge)](https://bangladesh-divisions-districts-and.vercel.app/api)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=for-the-badge)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information?style=for-the-badge)](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/stargazers)

**[🌐 Website](https://bangladesh-divisions-districts-and.vercel.app/)** ·
**[🔌 API](https://bangladesh-divisions-districts-and.vercel.app/api)** ·
**[🔍 Search: তালশহর](https://bangladesh-divisions-districts-and.vercel.app/api/search?q=%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%B6%E0%A6%B9%E0%A6%B0)** ·
**[📦 Dataset](#-dataset-json--csv--sql)**

</div>

---

## ✨ Why this dataset?

- **Complete hierarchy** — division → district → upazila → union → village,
  every row connected to its parent by id. A true **relational database**,
  not flat lists.
- **Bengali + English** names (`name_bn`, `name_en`) — search in either language.
- **Real data per row** — BBS/geocode, latitude & longitude, formed year,
  households and population (male / female / hijra) from the
  **BBS Population & Housing Census 2022** (total population 165,158,616).
- **Three ways to use it** — free **REST API** (no key, CORS open),
  **JSON / CSV / SQL** files in this repo, or the **website UI**.
- **Honest data** — where a parent or name could not be verified, it is
  `null`, never guessed.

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

> Tables are sorted by `formed_year` ascending — the oldest place is `id = 1`.

## 🔌 Free API

Base URL: **`https://bangladesh-divisions-districts-and.vercel.app/api`**
No API key. CORS open. JSON response: `{ data, count, total, limit, offset }`.

```bash
# All districts of a division
curl "https://bangladesh-divisions-districts-and.vercel.app/api/districts?division_id=1"

# Villages of a union (paginated)
curl "https://bangladesh-divisions-districts-and.vercel.app/api/villages?union_id=2969&limit=100&offset=0"

# Search Bengali or English — divisions to villages, thanas, postcodes
curl "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=গুলশান"
curl "https://bangladesh-divisions-districts-and.vercel.app/api/search?q=gulshan"
```

```js
// JavaScript
const res = await fetch("https://bangladesh-divisions-districts-and.vercel.app/api/search?q=তালশহর");
const { data } = await res.json();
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
| `GET /api/search?q=` | Contains-search across **all** tables, Bengali & English |

All list endpoints support `limit` & `offset` pagination.

## 📦 Dataset (JSON · CSV · SQL)

Prefer files over an API? Everything is in [`data/`](data/):

- **JSON** — [`data/json/`](data/json/) one file per table
  (`villages.json`, `unions.json`, `thanas.json`, `postcodes.json`, …)
- **CSV** — [`data/csv/`](data/csv/) same tables for Excel / pandas
- **SQL** — [`data/jummania_bd_geo.sql`](data/jummania_bd_geo.sql)
  MySQL/MariaDB dump with foreign keys, ready to import

Typical fields: `id`, parent id (e.g. `union_id`), `name_en`, `name_bn`,
`formed_year`, `bbs_code`, `latitude`, `longitude`, `households`,
`population`, `population_male`, `population_female`, `population_hijra`.

## 🖥️ Website UI

Browse and search everything — বিভাগ থেকে গ্রাম পর্যন্ত — in Bengali or English:
**https://bangladesh-divisions-districts-and.vercel.app/**
The UI and API run from [`api-server/`](api-server/) (one Vercel project,
Root Directory: `api-server`).

## 📚 Sources

- **BBS Population & Housing Census 2022** — village/mahalla lists,
  households & population (Bangladesh Bureau of Statistics)
- **BBS Geocode (2017)** — Bengali names & geocodes
- **GIS portal / ArcGIS** (gis.gov.bd) — coordinates & codes
- **Wikipedia (bn)** — thana (police station) list
- **Postcodes** — [ifahimreza/bangladesh-geojson](https://github.com/ifahimreza/bangladesh-geojson)
- **Mass graves** — Ministry of Liberation War Affairs &
  [Songramer Notebook](https://songramernotebook.com/killing-fields)

## 🤝 Contributing

Found a wrong name, a missing village, or a newer union/thana?
Open an [issue](https://github.com/jummania/Bangladesh-Divisions-Districts-and-Upazilas-Information/issues)
or a pull request — corrections with a source are especially welcome.
বাংলাদেশের প্রতিটি গ্রামের সঠিক তথ্য সবার কাছে পৌঁছে দেওয়াই লক্ষ্য।

## 📄 License

[Apache License 2.0](LICENSE) — free to use, share and build upon,
including commercially, with attribution.

---

<div align="center">

**Bangladesh divisions · districts · upazilas · unions · villages · thanas ·
postcodes · city corporations · municipalities · mass graves — dataset, API & UI**

Made with ❤️ by [Sharif Uddin Jumman](https://jummania.com/) ·
[Jummania](https://github.com/jummania)

</div>
