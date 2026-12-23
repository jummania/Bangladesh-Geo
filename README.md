# Bangladesh Divisions Districts and Upazilas Information

Bangladesh administrative geography dataset — from division down to village,
with Bengali and English names, BBS codes, coordinates, formed year, and
2022 census population.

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
| mass_graves | 2,768 | district / upazila / union / village where identifiable (1971 killing fields & mass graves) |

Every row is connected to its parent by id. Tables are sorted by
`formed_year` ascending (oldest first, id 1; null years last), so ids are
stable within this release but may change between releases.

## Files

- `data/json/<table>.json` — one JSON array per table
- `data/csv/<table>.csv` — same data as CSV
- `data/jummania_bd_geo.sql` — MySQL/MariaDB dump (schema + data)
- `data/json/raw/` — original government portal raw/normalized data (kept as-is)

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
- Mass graves / killing fields: Sangramer Notebook (songramernotebook.com/killing-fields),
  Ministry of Liberation War Affairs DPP 2014 (monuments at slaughter places, 2nd phase),
  and the repository list (গণকবরের তালিকা). Parent ids matched against this dataset;
  44 rows have no identifiable district in the source title and are flagged
  `parent_matched: false` — location never guessed.
- Union Parishad government websites and Wikipedia — name verification,
  formed years

Total population in the dataset: 165,158,616 (census 2022), verified
against district totals.

## Usage

```js
const villages = require('./data/json/villages.json');
const unions = require('./data/json/unions.json');
const inUnion = villages.filter(v => v.union_id === unions[0].id);
```

```sql
mysql -u root -p your_database < data/jummania_bd_geo.sql
SELECT * FROM villages WHERE union_id = 1;
```

## License

Apache License 2.0 — see [LICENSE](LICENSE).
