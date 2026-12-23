# Bangladesh Geo API (Vercel)

Deploy: import this repository in Vercel, set **Root Directory** to `api-server`, Framework Preset: Other.

Endpoints: `/api`, `/api/divisions`, `/api/districts?division_id=`, `/api/upazilas?district_id=`, `/api/unions?upazila_id=`, `/api/villages?union_id=`, `/api/city-corporations`, `/api/city-areas?city_corporation_id=`, `/api/municipalities?district_id=`, `/api/municipality-areas?municipality_id=`, `/api/special-units`, `/api/mass-graves?district_id=`, `/api/search?q=`

Data in `data/` is gzip+base64 bundled for fast cold starts; the open-source JSON/CSV/SQL dataset lives in the repository root `data/` folder.
