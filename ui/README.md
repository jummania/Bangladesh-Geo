# Bangladesh Geo UI

বাংলাদেশ জিও API-র ওয়েব UI — বিভাগ থেকে গ্রাম পর্যন্ত ব্রাউজ, সার্চ, সিটি কর্পোরেশন,
পৌরসভা ও গণকবরের তথ্য। Vanilla HTML/CSS/JS, কোনো framework নেই।

## Deploy (Vercel)

1. Vercel-এ এই repo import করুন (আলাদা project হিসেবে)।
2. **Root Directory: `ui`**
3. Framework Preset: **Other**
4. Deploy — কোনো build command লাগবে না।

API আলাদা project-এ চলে (`api-server/` folder, Root Directory `api-server`)।
API-র ঠিকানা বদলালে `app.js`-এর উপরে `API_BASE` const-টা বদলে দিন।

## Local চালানো

```sh
cd ui
python3 -m http.server 8080
# http://localhost:8080
```
