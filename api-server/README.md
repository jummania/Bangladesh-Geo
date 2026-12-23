# Bangladesh Geo — API + UI (single Vercel project)

One Vercel project, Root Directory: `api-server`, Framework Preset: Other.

- `/` — web UI (static files in `public/`)
- `/api` — API index + counts
- `/api/divisions`, `/api/districts?division_id=`, `/api/upazilas?district_id=`,
  `/api/unions?upazila_id=`, `/api/villages?union_id=`
- `/api/city-corporations`, `/api/city-areas?city_corporation_id=`,
  `/api/municipalities?district_id=`, `/api/municipality-areas?municipality_id=`
- `/api/special-units`, `/api/mass-graves?district_id=`
- `/api/search?q=তালশহর`
- `/api/<table>/<id>` single item; `limit`/`offset` pagination; CORS open.

Pushing to `main` auto-redeploys the existing Vercel project — no separate
UI project needed. Data is bundled gzip+base64 in `data/` for fast cold starts;
the open-source JSON/CSV/SQL dataset lives in `../data/`.
