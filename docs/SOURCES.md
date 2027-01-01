# Sources and update runbook

How each Bangladesh Geo dataset was built and how to refresh it. Follow this file source by source: open the link, compare count and names, verify changes, then update JSON data, SQLite runtime DB, UI and sitemap in the same change. Never invent names, coordinates or parents; uncertain values stay null. After any main-table change, rebuild junction tables. Footer last-updated date is a single constant; update it when data changes. The runtime DB is `api-server/data/geo.sqlite` (read-only SQLite, plain259/269; proper indexes on every stored parent-id column and numeric sort/range field, ANALYZE statistics, schema user_version 2; `_search_fold` holds folded search haystacks for the 11 non-place lists, whose per-table `?q=` uses them since global search went place-only — 195,573 place rows in the search index, plain269), built from canonical `data/json` by `node api-server/scripts/build-sqlite.js`. After any data change: (1) run build-sqlite once, (2) regenerate the search index (`build-search-index.js`) and precomputes (`build-related-counts.js`, `build-related-first.js`, `build-sort-orders.js`, `build-analysis-payload.js`, `build-aggregates.js` — they read the DB and write only to a temp precompute dir, `GEO_PRECOMPUTE_DIR` or `os.tmpdir()`; no precompute artifact files are kept in the repo), (3) run build-sqlite again to embed the fresh precomputes, (4) regenerate the sitemap (`build-sitemap.js`; detail URLs carry the name-en slug, e.g. `/divisions/6/sylhet`; rows with no English name keep `/<table>/<id>`), (5) deploy the complete zip (DB + search index + code/static), restart Node, LiteSpeed Purge All.

Government source first: for country-wide lists the government source is the primary credit and update source wherever one exists; non-government sources are credited as supporting only, honestly. Where a government list exists but was not the base used, the update step names it as the future base.

Licence: code Apache 2.0 (`LICENSE`), data CC BY 4.0 (`LICENSE-DATA`), credit: Bangladesh Geo by Sharif Uddin Jumman (Jummania), https://geo.jummania.com/. Exceptions: Wikipedia/Wikivoyage description text is CC BY-SA 4.0 (Wikimedia contributors); GeoNames postcode coordinates are CC BY 4.0 (GeoNames); hatbazar additions (1,526 rows) and hatbazar coordinates from OpenStreetMap are ODbL 1.0 share-alike (© OpenStreetMap contributors), not CC BY 4.0; SocialBangla hatbazar rows (2,771) are attributed to SocialBangla (see LICENSE-DATA).

Public summary: https://geo.jummania.com/sources (preview: /sources on preview-plain).

## Divisions, Districts, Upazilas — বিভাগ, জেলা, উপজেলা

- Tables / rows: `divisions` 8, `districts` 64, `upazilas` 503
- Source: Government websites (division/district/upazila portals, gov.bd) + BBS Census 2022 (2022)
- সূত্র: সরকারি ওয়েবসাইট (বিভাগ/জেলা/উপজেলা পোর্টাল, gov.bd) + BBS জনশুমারি ২০২২ (২০২২)
- Link: [BBS Census 2022](https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220)
- Taken: Names (BN/EN), formed year, location, website
- Method: Collected from government portals; population verified as census Excel sums
- Known limits: New district/upazila must be added on gazette
- Update step: Check NICAR/gazette for new units; re-sum population on new census
- হালনাগাদ: NICAR/গেজেটে নতুন বিভাগ-জেলা-উপজেলা ঘোষণা দেখা; census এলে জনসংখ্যা নতুন করে যোগ করা

## Unions, Villages — ইউনিয়ন, গ্রাম

- Tables / rows: `unions` 4,582, `villages` 90,049
- Source: BBS Census 2022 Excel (64 districts) + BBS Geocode PDF 2017 + BBS GIS/ArcGIS (2022 / 2017)
- সূত্র: BBS জনশুমারি ২০২২ Excel (৬৪ জেলা) + BBS জিওকোড PDF ২০১৭ + BBS GIS/ArcGIS (২০২২ / ২০১৭)
- Link: [BBS Census 2022](https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220)
- Link: [BBS Geocode](https://bbs.gov.bd/pages/static-pages/6922ded1933eb65569e1d95d)
- Link: [gis.gov.bd](https://gis.gov.bd/geoportal-map)
- Taken: English name, code, households, population (Excel); Bengali name (geocode PDF); lat/long (GIS). Villages/unions carry no `formed_year` field
- Method: Excel is base list; Bengali names matched by parent; location from GIS centroid
- Known limits: Some villages still lack Bengali name; geocode is 2017, some codes changed
- Update step: Download new census Excel and geocode PDFs from BBS pages; all three are one official list, not independent corroboration
- হালনাগাদ: BBS পৃষ্ঠা থেকে নতুন census Excel ও জিওকোড PDF নামানো; তিনটাই একই সরকারি তালিকার রূপ, আলাদা corroboration নয়

## City Corporations, City Areas, Municipalities, Municipality Areas, Special Units — সিটি কর্পোরেশন, সিটি এলাকা, পৌরসভা, পৌর এলাকা, বিশেষ ইউনিট

- Tables / rows: `city-corporations` 13, `city-areas` 4,517, `municipalities` 325, `municipality-areas` 10,636, `special-units` 12
- Source: BBS Census 2022 Excel + gazette (Bogura City Corporation 2026) (2022 / 2026)
- সূত্র: BBS জনশুমারি ২০২২ Excel + গেজেট (বগুড়া সিটি কর্পোরেশন ২০২৬) (২০২২ / ২০২৬)
- Link: [BBS Census 2022](https://bbs.gov.bd/pages/static-pages/6922e073933eb65569e27220)
- Taken: Name, ward/area, households, population, location; municipality `formed_year` government-verified for 12 (gov.bd history pages / LGED reports), `null` for the rest — no single government year list exists
- Method: From Excel matched by parent; new city corporation moved from municipality per gazette
- Known limits: Mokamtola and Jaintapur municipalities (NICAR 2026) not yet added, ward data missing; municipality formed years need per-row gov.bd verification (town-committee year ≠ municipality year)
- Update step: Check NICAR/gazette for new city corporations/municipalities; add when ward list found
- হালনাগাদ: NICAR/গেজেটে নতুন সিটি কর্পোরেশন-পৌরসভা দেখা; এলাকা/ওয়ার্ডের তালিকা পেলে যোগ করা

## Thanas — থানা

- Tables / rows: `thanas` 639
- Source: NICAR approvals for new thanas (government); base list supporting Bengali Wikipedia — no published official complete list found (2026). Future base: Ministry of Home Affairs / Bangladesh Police official thana list when found
- সূত্র: NICAR অনুমোদন (সরকারি); মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া — সরকারি পূর্ণাঙ্গ তালিকা পাওয়া যায়নি (২০২৬)
- Link: [বাংলাদেশের থানার তালিকা](https://bn.wikipedia.org/wiki/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE%E0%A6%A6%E0%A7%87%E0%A6%B6%E0%A7%87%E0%A6%B0_%E0%A6%A5%E0%A6%BE%E0%A6%A8%E0%A6%BE%E0%A6%B0_%E0%A6%A4%E0%A6%BE%E0%A6%B2%E0%A6%BF%E0%A6%95%E0%A6%BE)
- Taken: Name, district, upazila or city corporation (smallest parent)
- Method: From list matched by parent; new thana verified from official approval
- Known limits: Total disputed (639 vs claimed 640), unverified; 99 metro thanas have a city corporation parent; 11 are outside a city corporation (8 upazila parent, 3 Khulna unresolved)
- Update step: Compare Wikipedia list with NICAR approvals; add newly declared thanas
- হালনাগাদ: উইকিপিডিয়া তালিকা ও NICAR অনুমোদন মিলিয়ে দেখা; নতুন থানা ঘোষণা হলে যোগ করা

## Postcodes — পোস্টকোড

- Tables / rows: `postcodes` 1,404
- Source: Bangladesh Post postcode pages (bdpost.gov.bd) cross-checked with ekdak.com, the digital service platform of Bangladesh Post Office (Government of Bangladesh); initial list origin ifahimreza/bangladesh-geojson (GitHub, no licence stated) — history only, verification/update source is the official platform
- সূত্র: বাংলাদেশ ডাক বিভাগের পোস্টকোড পাতা (bdpost.gov.bd) ও ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম একডাক (ekdak.com) তালিকার সঙ্গে যাচাই; প্রাথমিক তালিকা ifahimreza/bangladesh-geojson (GitHub, licence বলা নেই) — শুধু ইতিহাস, যাচাই/হালনাগাদের সূত্র সরকারি প্ল্যাটফর্ম
- Link: [bdpost.gov.bd](https://bdpost.gov.bd/pages/static-pages/6922e109933eb65569e29c2e), [ekdak.com](https://ekdak.com/thikana/postcode/), [GeoNames](https://www.geonames.org/), [GitHub repository](https://github.com/ifahimreza/bangladesh-geojson)
- Taken: Postcode, post office name, district-upazila, approximate latitude/longitude from GeoNames postal codes (CC BY 4.0, https://www.geonames.org/ — credit required), validated against parent district/upazila centroid (<=25 km, Bangladesh bounds, known-wrong excluded); outliers stay null. Filled 1,128/1,404 on 2026-12-27; 186 outliers null, 90 new ekdak codes have no GeoNames point
- Method: From list matched by parent; division errors corrected
- Known limits: updated to 1,404 per ekdak; 5502 Kulaghat kept from bdpost; 19 older codes still to verify on official pages; ekdak anomalies 20001/20002 excluded; bdpost district pages old (e.g. Rangpur 2018)
- Update step: Diff bdpost.gov.bd district postcode pages + ekdak list; change/add codes only after official-page verification, per code
- হালনাগাদ: bdpost.gov.bd জেলাওয়ারী পাতা ও ekdak তালিকা ধরে diff; সরকারি পাতায় যাচাই ছাড়া কোড বদল/যোগ নয়

## Post Offices — পোস্ট অফিস

- Tables / rows: `post-offices` 9,788
- Source: ekdak.com — digital service platform of Bangladesh Post Office, Government of Bangladesh (government website), post office list 9,788 (2026)
- সূত্র: একডাক (ekdak.com) — গণপ্রজাতন্ত্রী বাংলাদেশ সরকারের ডাক অধিদপ্তরের ডিজিটাল সেবা প্ল্যাটফর্ম (সরকারি ওয়েবসাইট), পোস্ট অফিস তালিকা ৯,৭৮৮টি (২০২৬)
- Link: [ekdak.com](https://ekdak.com/thikana/postcode/)
- Taken: English name, type (GPO/HO/SO/TSO/UPO/EDSO/EDBO), postcode, thana-district
- Method: From ekdak API; Bengali names from verified sources and own names, rest null
- Known limits: ekdak has no Bengali names; exact location missing for most
- Update step: Re-fetch ekdak list and diff counts; look for verifiable Bengali name source
- হালনাগাদ: ekdak তালিকা আবার নিয়ে সংখ্যা-diff দেখা; বাংলা নামের নতুন যাচাইযোগ্য সূত্র খোঁজা

## Killing Fields & Mass Graves — বধ্যভূমি ও গণকবর

- Tables / rows: `mass-graves` 3,058
- Source: Ministry of Liberation War Affairs list (PDF) — government primary; supporting Songramer Notebook (—)
- সূত্র: মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়ের তালিকা (PDF) — সরকারি মূল; সহায়ক সংগ্রামের নোটবুক (—)
- Link: [সংগ্রামের নোটবুক](https://songramernotebook.com/killing-fields)
- Taken: Name, type, description, location
- Method: Two lists merged, duplicates removed; smallest parent available
- Known limits: Exact location almost none; duplicate candidates remain; no English names
- Update step: Check new Songramer Notebook posts and ministry list; verify duplicate pairs
- হালনাগাদ: সংগ্রামের নোটবুকের নতুন post ও মন্ত্রণালয়ের নতুন তালিকা দেখা; duplicate জোড়া যাচাই করা

## Tourist Places — ভ্রমণের জায়গা

- Tables / rows: `tourist_places` 2,558
- Waterfall/hill merge (1 January 2027, plain269): waterfalls (40) and hills (35) merged into tourist places as `nature_kind` rows (filters `tag=waterfalls`, `tag=hills`); rivers/haors/bils/islands/chars remain their own tables.
- Duplicate removal (1 January 2027): 12 education rows that exist verbatim in the universities/medical-colleges lists were removed here (ids 30, 224, 315, 327, 329, 525, 783, 1268, 1533, 1823, 1839, 1841; 2,248 -> 2,236); those institutions remain in their own lists.
- Archaeology/UNESCO addition (1 January 2027, plain266): Department of Archaeology protected-antiquities district PDFs (555 listed; 172 already present, 94 suspect/complex, 289 missing) + UNESCO tentative-list components (211; 91 missing) + archaeology museum list (31+1). Added 360 unique new rows (gov missing addable 264 + gov distinct structures 41 - 1 Chaklanabish cluster row, UNESCO-only 51 incl. 3 Chaklanabish temples, museum 5; 22 UNESCO components merged into the gov row instead of duplicating, 2 exact-name UNESCO duplicates merged), deleted 13 confirmed internal variant duplicates (merged ids redirect to keepers), filled parent/name/coordinate on existing rows from gov GPS/location where null or centroid. 2,236 -> 2,583. Names verbatim from source (25 gov names unfit from PDF converter garble/truncation, not added; Muzharul Islam 14 institution components held for decision, 2 universities already in universities list). Type counts now: archaeological_site 161, mosque 248, temple 158, house 198, null 565. heritage_structure tag 638.
- Duplicate B-pair verification (1 January 2027, plain267): 102 possible-duplicate pairs checked online pair by pair with source proof: same place 62, inside/complex part 24, separate 11, unknown 5. Deleted 74 unique rows (same place or inside a specific complex, e.g. Lalbagh Fort audience hall/hammam; composite rows duplicating separate rows), merged null fields into keepers, removed ids 301-redirect to keepers. Separate attractions inside an area (Kuakata temple/Rakhain Palli/ecopark, Lovachora tea garden/quarry/zero point, Kochikhali beach, Barobazar ancient mosque) kept. Unknown 5 pairs kept. 2,583 -> 2,509.
- Chikli merge (1 January 2027, plain268): bn.wikipedia চিকলি বিল ও পার্ক is one Rangpur City Corporation recreation centre at Hanumantala, water park its attraction; duplicate tourist row 1469 চিকলী পার্ক deleted, 301-redirect to 212, keeper renamed চিকলি বিল ও পার্ক per source title. 2,509 -> 2,508.
- Three unknown-pair merges (1 January 2027, plain268): Chawkbazar Shahi Mosque 2201 kept (Chawk Mosque, 23.7160/90.3957, Chak Circular Road city area, Chawkbazar thana), generic শাহী মসজিদ 1181 with wrong coordinate deleted/redirected; Shukur Mallik Mosque 2376 kept (Hasilbag village, Barobazar union, Kaliganj upazila, Jhenaidah), Shukur Mallik Mound 2162 deleted/redirected; Burmese Market 2310 kept (Tekpara, Cox's Bazar municipality, 21.44232/91.98062), identical empty 2314 deleted/redirected. 2,508 -> 2,505.
- Forest merge (1 January 2027, plain268): all 53 forests/national parks merged into tourist places — 32 duplicates matched to existing tourist rows (name variant + parent/coordinate; incl. Madhabkunda Ecopark=1582 not waterfall 745, Pirojpur Riverview=853 DC Park), 21 added as new rows (ids 2866-2887 except 2886), 3 tourist-internal duplicates deleted (1584->743 Lawachara, 1536->741 Satchari, 51->1032 Sitakunda). forest_type/area_ha/established_year kept on tourist rows; filter tag=forests_national_parks (বন ও জাতীয় উদ্যানসমূহ); /forests and /api/forests 301 to filter/keeper. Separate forests table and forest junctions removed (then 41 main + 34 junction = 75 tables; plain269 later made it 47). Tourist places 2,505 -> 2,523.
- Type (2026-12-29): `type` derived only from a keyword in the Bengali name (জাদুঘর=museum, জমিদার=zamindar_house, মসজিদ=mosque, বিহার/ঢিবি/ধাপ=archaeological_site…), rules in `api-server/lib/tourist-type.js`; 1,675/2,236 classified, 561 null (2026-12-29 count) (no keyword in name, never guessed). Filter: `/tourist-places?type=museum`, `/api/tourist-places?type=museum`.
- Special tags (2026-12-29, plain206): `tags` array for the six overlapping categories Jumman named — liberation_war_memorial 30, historic_fort 16, archaeological_museum 9, heritage_structure 278, pilgrimage_site 9, cultural_centre 15 — derived only from explicit evidence in name/type/description (rules in `api-server/lib/tourist-type.js` `classifyTags`); no evidence, no tag (a শহীদ মিনার is not a liberation-war memorial; religious places are not all pilgrimage sites). Filter: `/tourist-places?tag=historic_fort`, `/api/tourist-places?tag=historic_fort` (combines with `type=`). Also fixed কেল্লা শহীদ মাজার type fort→shrine.
- Water tags (2026-12-29, plain207): the lake type (96 rows; কুমিরা ঘাট, সীতাকুণ্ড corrected lake→ghat — সীতাকুণ্ড is a place suffix, not কুণ্ড) split by name keyword into natural_lake 23, dighi 56, pond 14 (লেক ভিউ আইল্যান্ড, নরসুন্দা লেকসিটি, বার্গি লেক ভ্যালি untagged); reservoir 6 only where the description evidences artificial storage (কৃত্রিম হ্রদ/লেক, জলাধার, সেচ প্রকল্প — কাপ্তাই, মহামায়া, ফয়েজ, প্রান্তিক, বাওয়াছড়া, মাইজদী দীঘি). Heritage tag corrected 278→277 (কুমিরা-সন্দ্বীপ ঘাট: ঐতিহাসিক modifies সন্দ্বীপ দ্বীপ, not the ghat). Filter: `/tourist-places?tag=reservoir`, `/api/tourist-places?tag=reservoir`.
- Source: Bangladesh Parjatan Corporation (parjatan.gov.bd), Department of Archaeology, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — government primary; supporting VromonGuide, Bengali Wikipedia, Wikivoyage, Unseen Bangladesh, Goofly24, TravelerBD (2026)
- সূত্র: বাংলাদেশ পর্যটন কর্পোরেশন (parjatan.gov.bd), প্রত্নতত্ত্ব অধিদপ্তর, Beautiful Bangladesh (beautifulbangladesh.gov.bd) — সরকারি মূল; সহায়ক VromonGuide, বাংলা উইকিপিডিয়া, উইকিভ্রমণ, Unseen Bangladesh, Goofly24, TravelerBD (২০২৬)
- Link: [parjatan.gov.bd](https://parjatan.gov.bd/)
- Link: [beautifulbangladesh.gov.bd](https://beautifulbangladesh.gov.bd/)
- Link: [vromonguide.com](https://vromonguide.com/)
- Link: [travelerbd.com](https://travelerbd.com/places)
- Taken: Name, type, smallest parent, location where verified
- Method: All lists merged, duplicates removed; no row without a specific place
- Known limits: Many parents still district-only; location not for all; duplicate candidates remain
- Update step: Re-check parjatan.gov.bd division pages and VromonGuide; add new places with specific parent after verification
- হালনাগাদ: parjatan.gov.bd-র বিভাগওয়ারী আকর্ষণ পৃষ্ঠা ও VromonGuide আবার দেখা; নতুন জায়গা নির্দিষ্ট parent-সহ যাচাই করে যোগ করা

## Rivers — নদী

- Tables / rows: `rivers` 1,415
- Source: Official List of Rivers of Bangladesh, 1 Boishakh 1432 (Ministries of Water Resources and Shipping, BWDB, National River Conservation Commission) + BWDB/CEGIS draft report April 2024 (1432 BS / 2024); supporting Social Bangla river pages for upazila fills, each verified against the official PDF (licence unstated)
- সূত্র: সরকারি "বাংলাদেশের নদ-নদীর তালিকা" ১লা বৈশাখ ১৪৩২ (পানি সম্পদ ও নৌপরিবহন মন্ত্রণালয়, BWDB, জাতীয় নদী রক্ষা কমিশন) + BWDB/CEGIS খসড়া প্রতিবেদন এপ্রিল ২০২৪ (১৪৩২ বঙ্গাব্দ / ২০২৪); সহায়ক Social Bangla নদীর পাতা (উপজেলা পূরণে, সরকারি PDF দিয়ে যাচাই; licence বলা নেই)
- Link: none verified in project reports — search the named source, verify, then add the URL here.
- Taken: Name, length, source-mouth, flowing districts-upazilas, parent river
- Method: Official PDF is base; Wikipedia supporting; mismatches checked visually
- Known limits: Official source says list is not final; English names not invented
- Update step: When ministry/BWDB publishes a new list, diff count and names from the PDF
- হালনাগাদ: মন্ত্রণালয়/BWDB-র নতুন তালিকা প্রকাশ হলে PDF নিয়ে সংখ্যা ও নাম diff করা

## Haors — হাওর

- Tables / rows: `haors` 313
- Source: Department of Fisheries haor table + DBHWD Master Plan Annexure 2 (2025 (updated 23 June) / 2016)
- সূত্র: মৎস্য অধিদপ্তর "হাওড় সংক্রান্ত তথ্য" ছক + DBHWD Master Plan Annexure 2 (২০২৫ (হালনাগাদ ২৩ জুন) / ২০১৬)
- Link: [fisheries.gov.bd](https://fisheries.gov.bd/pages/static-pages/6922df4a933eb65569e21132)
- Link: [DBHWD Annexure 2 PDF](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/3a6ad7abdeb24865b3abadacd469c854.pdf)
- Taken: Bengali name, upazila-union, area (hectare)
- Method: Fisheries segments merged into one haor; 5 verified from Master Plan added
- Known limits: Official counts differ (313 vs Master Plan 373); rest under verification
- Update step: Re-check fisheries.gov.bd table; verify existence of remaining Master Plan haors
- হালনাগাদ: fisheries.gov.bd-র ছক আবার দেখা; Master Plan-এর বাকি হাওর অস্তিত্ব যাচাই করে যোগ করা

## Bils — বিল

- Tables / rows: `bils` 2,844
- Source: DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD data) — government primary; supporting Wikipedia and Adar Bepari, 19 verified (2016)
- সূত্র: DBHWD Classification of Wetlands Annexure 4 (WARPO NWRD তথ্য) + উইকিপিডিয়া ও আদার ব্যাপারী (২০১৬)
- Link: [DBHWD Annexure 4 PDF](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dbhwd/2024/12/30232900a2ef493ea90cc5c8aff4fc46.pdf)
- Taken: English name, upazila-district, area (hectare)
- Method: Upazila segments merged into one bil; 19 verified added; Bengali names matched from own names
- Known limits: Not all bils of the country (about 6,300 in haor region alone); most lack Bengali name
- Update step: Diff new DBHWD/WARPO annexure PDF when published; look for Bengali name source
- হালনাগাদ: DBHWD/WARPO-র নতুন Annexure এলে PDF diff করা; বাংলা নামের সূত্র খোঁজা

## Islands, Chars — দ্বীপ, চর

- Tables / rows: `islands` 108, `chars` 81
- Source: PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars — government primary; supporting Bengali Wikipedia verified additions (2002)
- সূত্র: PDO-ICZM/WARPO Inventory of Coastal and Estuarine Islands & Chars + বাংলা উইকিপিডিয়া (২০০২)
- Link: [WARPO Inventory PDF](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-warpo/2024/12/08bd9cc64dd4460e9b774e21514a1607.PDF)
- Taken: Name, district, type, area where given
- Method: Inventory is base; verified Wikipedia additions; vanished island marked
- Known limits: Old, coastal only; changes with erosion-accretion; inland river chars absent
- Update step: Look for new WARPO/ICZM inventory; update vanished/new chars after verification
- হালনাগাদ: WARPO/ICZM-এর নতুন inventory খোঁজা; বিলীন/নতুন চরের খবর যাচাই করে হালনাগাদ

## Hills, Waterfalls — পাহাড়, ঝরনা

- Tables / rows: `tourist_places` `nature_kind=hill` 35, `nature_kind=waterfall` 40
- Source: Bengali Wikipedia peak list and hill/waterfall categories — supporting only, no official complete list found (2026). Future base: Survey of Bangladesh / Geological Survey official list when found
- সূত্র: বাংলা উইকিপিডিয়া — পর্বতের তালিকা ও পাহাড়/জলপ্রপাত বিষয়শ্রেণী (২০২৬)
- Link: none verified in project reports — search the named source, verify, then add the URL here.
- Taken: Name, height where sourced, upazila-district
- Method: List and category articles merged; names without location not added
- Known limits: No official complete list; highest peak differs official vs GPS
- Update step: Check Wikipedia categories for new articles; add after location verification
- হালনাগাদ: উইকিপিডিয়া বিষয়শ্রেণীতে নতুন article দেখা; অবস্থান যাচাই করে যোগ করা

## Forests & National Parks — বন ও জাতীয় উদ্যান

- Tables / rows: `tourist_places` `tag=forests_national_parks` 53 (merged plain268)
- Source: Forest Department declarations — government primary; list compiled with supporting Wikipedia protected areas lists (BN and EN) (2026)
- সূত্র: বন অধিদপ্তরের ঘোষণা অনুযায়ী উইকিপিডিয়া সংরক্ষিত এলাকার তালিকা (বাংলা ও ইংরেজি) (২০২৬)
- Link: none verified in project reports — search the named source, verify, then add the URL here.
- Taken: Name, type, area, declaration year, district-upazila
- Method: Both language lists merged; terrestrial forests only
- Known limits: Marine protected areas and dolphin sanctuaries excluded; no complete reserved forest list found — reserved forest rows in this list: 0 (সুন্দরবন (রিজার্ভ ফরেস্ট) is in special_units). Type filter chips (plain207): national_park 19, wildlife_sanctuary 19, ecopark 10, safari_park 2, other 3 — `/forests?type=national_park`, `/api/forests?type=national_park`.
- Update step: Diff Forest Department (bforest.gov.bd) new declarations and Wikipedia list
- হালনাগাদ: বন অধিদপ্তর (bforest.gov.bd) নতুন ঘোষণা ও উইকিপিডিয়া তালিকা diff করা

## Railway Stations — রেলস্টেশন

- Tables / rows: `railway-stations` 571
- Source: Bangladesh Railway (railway.gov.bd) — government; base list supporting Bengali Wikipedia and RailTrack BD, no official complete station list published (2026). Future base: official Bangladesh Railway complete station list when found
- সূত্র: বাংলাদেশ রেলওয়ে (railway.gov.bd) — সরকারি; মূল তালিকা সহায়ক বাংলা উইকিপিডিয়া ও RailTrack BD (২০২৬)
- Link: [railway.gov.bd](https://railway.gov.bd/)
- Link: [RailTrack BD](https://railtrack.pickedbd.com/stations)
- Taken: Name, district-upazila, line, adjacent stations, opened year
- Method: Closed/proposed excluded; Bangladeshi missing from RailTrack added, Indian excluded
- Known limits: No official complete list published; some locations/codes conflict
- Update step: Re-diff Wikipedia list and RailTrack; check new line/station declarations
- হালনাগাদ: উইকিপিডিয়া তালিকা ও RailTrack আবার diff করা; নতুন লাইন/স্টেশন ঘোষণা দেখা

## Airports — বিমানবন্দর

- Tables / rows: `airports` 15
- Source: Civil Aviation Authority of Bangladesh (CAAB) — government base list; supporting Wikipedia for details (2026)
- সূত্র: বেসামরিক বিমান চলাচল কর্তৃপক্ষ (CAAB) + উইকিপিডিয়া (২০২৬)
- Link: [CAAB airports](https://new.caab.gov.bd/airportsf.html)
- Taken: Name, type, runway, operator, location
- Method: CAAB list is base; details verified from Wikipedia
- Known limits: Cox's Bazar international status changed, recheck needed; closed/military airfields excluded
- Update step: Re-check CAAB page; verify new airport/status gazettes
- হালনাগাদ: CAAB পৃষ্ঠা আবার দেখা; নতুন বিমানবন্দর/মর্যাদা বদলের গেজেট যাচাই করা

## Ports — বন্দর

- Tables / rows: `ports` 84
- Source: Sea port authorities, Bangladesh Land Port Authority (BLPA) Budget 2025-26, BIWTA river port list (2025-26 / 2026)
- সূত্র: সমুদ্রবন্দর কর্তৃপক্ষসমূহ, বাংলাদেশ স্থলবন্দর কর্তৃপক্ষ (BLPA) বাজেট ২০২৫-২৬, BIWTA নদীবন্দর তালিকা (২০২৫-২৬ / ২০২৬)
- Link: none verified in project reports — search the named source, verify, then add the URL here.
- Taken: Name, type, status, river, smallest parent
- Method: Authority lists merged; port-river relation in separate junction
- Known limits: Declared does not mean operational; status changes over time; location missing for most
- Update step: Diff new BLPA budget and BIWTA SRO lists; re-verify status (operational/closed/BOT)
- হালনাগাদ: BLPA বাজেট ও BIWTA SRO নতুন হলে তালিকা diff করা; অবস্থা (চালু/বন্ধ/BOT) আবার যাচাই করা

## Universities — বিশ্ববিদ্যালয়

- Tables / rows: `education_institutions` `category=university` 181 (plain269 merge; junctions `education_institution_divisions`/`districts` 180, `upazilas` 94)
- Source: University Grants Commission (UGC) lists — public, private, international, CBHE (2026)
- সূত্র: বিশ্ববিদ্যালয় মঞ্জুরি কমিশন (UGC) তালিকা — সরকারি, বেসরকারি, আন্তর্জাতিক, CBHE (২০২৬)
- Link: [UGC universities](https://www.ugc.gov.bd/universities)
- Link: [UGC public universities](https://www.ugc.gov.bd/universities/public-universities)
- Taken: Name (BN/EN), type, smallest parent from address, location; EIIN from BANBEIS list of educational institutions 2024 (155 of 181; renamed universities matched under their BANBEIS old names, e.g. Sheikh-family renames, Dr. Momtaz Begum, Brahmaputra International)
- Method: UGC list is base; institutions not in UGC removed; 9 smallest parents filled from BANBEIS thana/upazila (IBAIS Dhanmondi thana, Rupayan Narayanganj Sadar Model thana, Justice Abu Zafar Siddiquie Kumarkhali thana, Dr. Momtaz Begum Bhairab thana; Metropolitan Sylhet Sadar, Trust Barishal Sadar, IUT/National/Open Gazipur Sadar upazila)
- Known limits: Some universities lack permanent campus/address; location not for all
- Update step: Re-check UGC counts for all four types; add new approvals
- হালনাগাদ: UGC পৃষ্ঠার চার ধরনের সংখ্যা আবার মিলিয়ে দেখা; নতুন অনুমোদন যোগ করা

## Health Facilities — স্বাস্থ্য প্রতিষ্ঠান

- Tables / rows: `health_facilities` 39,479 (DGHS 39,458 + 21 DGME medical-college rows appended in the plain269 merge; `category=medical_college` 131)
- Source: Directorate General of Health Services (DGHS) Facility Registry, Ministry of Health and Family Welfare (2026)
- সূত্র: স্বাস্থ্য অধিদপ্তর (DGHS) Facility Registry, স্বাস্থ্য ও পরিবার কল্যাণ মন্ত্রণালয় (২০২৬)
- Link: [DGHS Facility Registry](https://hrm.dghs.gov.bd/public/facility-registry/reports/organization-list)
- Taken: Name (BN/EN), code, type, agency, private flag, smallest matched parent; email/mobile not taken
- Method: Live registry Excel export; parent names matched to own union/thana/municipality/upazila/district rows, smallest first; 34 district-only major facilities (medical colleges/hospitals) enriched to thana/upazila parent where Wikipedia (bn hospital list as guide) or medic.bd address explicitly verified it; unmatched levels stay at the next verified parent
- Known limits: Live registry count 39,458 (2026-12-28 live Excel export); district-only parent remains for 2,705 rows without verified smaller parent
- Update step: Re-export registry, diff codes, rebuild JSON/CSV/SQL/bundle/search index/sitemap
- হালনাগাদ: Registry আবার export করে code diff, তারপর সব format rebuild

## Medical Colleges — মেডিকেল কলেজ

- Tables / rows: `health_facilities` `category=medical_college` 131; DGME source 115 (public 40, private 68, armed forces 7), 16 further DGHS rows categorized medical_college in the plain269 merge
- Source: Directorate General of Medical Education (DGME) portal, public/private medical college list (2026)
- সূত্র: স্বাস্থ্য শিক্ষা অধিদপ্তর (DGME) পোর্টালের সরকারি/বেসরকারি মেডিকেল কলেজের তালিকা (২০২৬)
- Link: [DGME portal](https://portal.dgme.gov.bd/public?tab=student-summary)
- Taken: Name (BN from supporting Bengali Wikipedia), type; smallest verified parent from DGHS Facility Registry / DGME / official college addresses (union 8, thana 50, municipality 15, upazila 30, city corporation 11, district-only 1 where smaller parent was conflicting or unevidenced)
- Known limits: 3 new public (2026-27) + 7 armed-forces colleges added from Medical Education & Family Welfare Division list 25 Nov 2026 (via BSS)

## Gas Fields — গ্যাসক্ষেত্র

- Tables / rows: `gas_fields` 29
- Source: NCTB Class 9-10 Geography table based on Bangladesh Economic Survey 2024; Hydrocarbon Unit (EMRD) reserve table corroborates 26
- সূত্র: বাংলাদেশ অর্থনৈতিক সমীক্ষা ২০২৪-ভিত্তিক NCTB পাঠ্যবইয়ের তালিকা; হাইড্রোকার্বন ইউনিটের তালিকায় ২৬টি মিলেছে
- Taken: Name (BN/EN), discovery year, smallest verified parent (union 5, upazila 22, district 2)
- Known limits: No ready Petrobangla web list found; Chhatak parent is Dowarabazar Upazila (Tengratila/Chhatak West, with Chhatak East adjoining); Kutubdia and Sangu are offshore, so their nearest district remains the parent; Fenchuganj well site is Baramchal Union, Kulaura, Moulvibazar

## GI Products — ভৌগোলিক নির্দেশক পণ্য

- Tables / rows: `gi_products` 67
- Source: Department of Patents, Designs and Trademarks (DPDT) granted GI list, registration nos. 1-67 (updated 4 Nov 2026)
- সূত্র: DPDT-এর মঞ্জুরকৃত GI পণ্যের তালিকা, নিবন্ধন নং ১–৬৭
- Link: [DPDT GI list](https://dpdt.gov.bd/pages/static-pages/6922dff0933eb65569e24bcf)
- Taken: Product name only in `name_bn/en` (place part removed — place is the parent columns), full official designation preserved in `registered_name_bn` (exact DPDT) / `registered_name_en` (supporting), shown on detail and searchable; registration no., application year, smallest verified parent (union 2, thana 1, upazila 13, district 42, division 4, none 5); certificate year supporting Bengali Wikipedia
- Known limits: DPDT gives application date only, not registration date and no production-area field; parent is the smallest area production is verified confined to — origin town alone does not shrink a district-wide product. Multi-district products whose districts share one division carry that division (Fazli mango Rajshahi, Manipuri saree Sylhet, Sundarbans honey Khulna, Barishal hog plum Barishal); nationwide products (hilsa, Kalijira, bagda shrimp, shital pati, Black Bengal goat) have no parent. A gi_product_districts junction would be needed to list every district of multi-district products — not yet built, decision pending

## Export Processing Zones — রপ্তানি প্রক্রিয়াকরণ অঞ্চল

- Tables / rows: `export_processing_zones` 14 (12 EPZs + 2 BEPZA economic zones)
- Source: Bangladesh Export Processing Zones Authority (BEPZA) zone pages and brochure
- সূত্র: BEPZA-র zone পৃষ্ঠা ও brochure
- Link: [BEPZA](https://bepza.gov.bd/)
- Taken: Name, type, established year, area (acres), smallest evidenced parent (union 6, thana 4, upazila 4)
- Known limits: Bengali names বেপজা অর্থনৈতিক অঞ্চল-১/-২ (TBS/UNB); established year not yet declared for some zones, left null; Sirajganj row is the BEPZA planned EPZ, not the private Sirajganj Economic Zone (Saydabad) — parent conflation flagged

## Weather Stations — আবহাওয়া কেন্দ্র

- Tables / rows: `weather_stations` 51
- Source: Bangladesh Meteorological Department (BMD), Changing Climate of Bangladesh (2024), Table 1.1
- সূত্র: BMD, Changing Climate of Bangladesh (২০২৪), সারণি ১.১
- Taken: Name, latitude, longitude, altitude, established year, WMO id, smallest verified parent (thana 9, upazila 42)
- Known limits: 35 classic observatories (BMD 2024) + 16 daily-reporting stations from BMD forecast table, coordinates from BAMIS (gov) where listed (Narayanganj coordinates not found, null); wider AWS network (300+) not included; Maijdee Court (Noakhali Sadar) and Khepupara (Kalapara, Patuakhali) resolved to upazila; Jashore stored longitude conflicts with airport location


## Relation (junction) tables — Relation (junction) তালিকা

- Tables / rows: 31 junction tables (river/haor/bil/island/char/tourist-place/education-institution/port/airport/railway-station × division/district/upazila, plus `port_rivers`)
- Source: Derived from the main tables above — no separate source (—)
- সূত্র: উপরের মূল তালিকা থেকেই তৈরি — আলাদা সূত্র নেই (—)
- Link: none verified in project reports — search the named source, verify, then add the URL here.
- Taken: Which divisions-districts-upazilas each nature place (river/haor/bil/island/char/hill/waterfall)/port/airport/station/university flows through or sits in; which river each port is on
- Method: Generated by program from main row parent data; not hand-written
- Known limits: If a main table changes without junction rebuild, relations go stale
- Update step: After any main table update, rebuild junctions + API/UI/sitemap in the same change
- হালনাগাদ: যেকোনো মূল তালিকা হালনাগাদের পর junction rebuild + API/UI/sitemap একই change-এ

## Education institutions (BANBEIS)

- Tables / rows: `education_institutions` 101,750 — BANBEIS base 36,534 (school 19,718, madrasa 9,259, college 3,362, school & college 1,514, technical 2,353, professional 173, public university 47, private university 108) + plain269 merges: `category=university` 181 (UGC), `category=primary_school` 65,791 (IPEMIS)
- Source: Bangladesh Bureau of Educational Information and Statistics (BANBEIS), list of educational institutions 2024 Excel files (banbeis.gov.bd): school, college/school & college, madrasa, government technical, independent technical, public/private university, professional
- Method: 8 Excel files merged; 328 duplicate EIIN rows removed (government technical list is a subset of independent technical); parent matched by district + thana/upazila name with spelling-variant folding and verified aliases (thana 33,621, upazila 2,795, district-only 118); names English only as in source (title-cased), email not published
- Limits: no primary-school list in BANBEIS Excel (primary/CCESD files are statistics chapters) — government primary schools came from IPEMIS (below) and merged in as `category=primary_school`; BANBEIS university names were older (155) than the UGC list (181) — plain269 matched them to the UGC rows, renamed universities under their UGC names
- Update: re-download the BANBEIS Excel files and re-run the merge when a new survey year is published

## Govt. Primary Schools (IPEMIS) — সরকারি প্রাথমিক বিদ্যালয়

- Tables / rows: `education_institutions` `category=primary_school` 65,791; IPEMIS source 65,569 (government 39,160, nationalized 26,344, experimental 65), 222 further existing education rows categorized primary_school in the plain269 merge
- Source: Directorate of Primary Education (DPE), IPEMIS public school directory, collected district by district on 28 December 2026
- সূত্র: প্রাথমিক শিক্ষা অধিদপ্তর (DPE), IPEMIS বিদ্যালয় তালিকা, ২৮ ডিসেম্বর ২০২৬ জেলাওয়ারী সংগৃহীত
- Link: [IPEMIS school directory](https://ipemis.dpe.gov.bd/search-school)
- Taken: Name (Bengali/English as in source), school code, type, cluster (Bengali/English), smallest matched parent
- Method: District-wise paginated collection from the public directory; school code/id unique for all 65,569. Parent matched by name with spelling-variant folding and documented aliases, unique matches only (never guessed): union 55,125, municipality 3,521, thana 619, city corporation 836, upazila 5,274, district-only 194 (Matlab and Cumilla Sadar split upazilas and Khulna Sadar, where no smaller parent could be verified)
- Known limits: Private and kindergarten schools are not in the IPEMIS directory and are not included; English names are sometimes short or ALL-CAPS as in the source; no coordinates in the source
- Update step: Re-collect the IPEMIS directory and diff by school code before publishing
- হালনাগাদ: IPEMIS তালিকা আবার সংগ্রহ করে school code দিয়ে diff করা

## Bank branches (Bangladesh Bank) — ব্যাংক শাখা

- Tables / rows: `bank_branches` 11,533 (61 scheduled banks, including 60 head offices)
- Source: Bangladesh Bank, Banking Statistics Division, Statistics Department — List of Reporting Branches and their Code Numbers of All Scheduled Banks in Bangladesh as on 31 August 2026
- সূত্র: বাংলাদেশ ব্যাংক, Banking Statistics Division — ৩১ আগস্ট ২০২৬ পর্যন্ত সব তফসিলি ব্যাংকের reporting branch তালিকা
- Link: [geo_bank.pdf](https://www.bb.org.bd/econdata/bs/geo_bank.pdf)
- Taken: Bank name, bank ID, branch name, FI branch ID, division/district/thana as in source; head-office flag from branch name
- Method: PDF parsed by word coordinates (script); serial and FI branch ID unique for all 11,533; two overlapping/wrapped source rows (3482/3483, 5425/5426) read from the PDF text layer. Parent matched by district + thana/upazila name with spelling-variant folding and documented aliases, unique matches only (thana 11,227, upazila 304, district-only 2 — Pagla, Mymensingh)
- Known limits: Names English only as in source (title-cased); sub-branches and agent outlets are separate lists and are not included; no coordinates or addresses in the source
- Update step: Re-download geo_bank.pdf when Bangladesh Bank publishes a newer list, re-parse, and diff by FI branch ID

## Cantonments (Bangladesh Army) — সেনানিবাস

- Tables / rows: `cantonments` 34
- Source: Bangladesh Army, Cantonment Locations (join.army.mil.bd/home/page/cantonment-locations) — 27 cantonments, old spellings (Bogra/Comilla/Jessore) modernised to Bogura/Cumilla/Jashore; the list also names BMA, Bhatiary, which is an academy and is not counted as a cantonment
- সূত্র: বাংলাদেশ সেনাবাহিনীর Cantonment Locations তালিকা মূল সূত্র (২৭টি); ভাটিয়ারীর বাংলাদেশ সামরিক একাডেমি শিক্ষাপ্রতিষ্ঠান বলে সেনানিবাস ধরা হয়নি
- Added beyond the Army list, each verified separately: Jamuna (Bhuapur), Mithamoin, Barishal (Lebukhali) and Padma (Zajira) per Ministry of Defence renaming notification, 12 March 2025 (former names kept in `former_name_bn/en`); Lalmonirhat and Sylhet cantonments per official ISPR releases; Guimara Cantonment per supporting sources (24th Artillery Brigade garrison)
- Taken: Name (BN/EN), former name where renamed, smallest verified parent (union 12, thana 18, upazila 4)
- Method: Army list as base; completeness cross-checked against the 2025 renaming notification, ISPR and supporting cantonment lists; Majhira (= Bogura Cantonment area) and Mawa (unverified as a cantonment) not added
- Known limits: The Army list is old and incomplete (newer cantonments absent), so the 34 are those listed with us, not a claimed national total; Barishal Cantonment is mainly in Bakerganj Upazila, Barishal District (Lebukhali), with part extending toward Dumki-Mirzaganj, Patuakhali District; Kaptai, Kholahati and Mithamoin keep upazila parents (no single union/thana verified online); no established year or coordinates without a verified source
- Update step: Re-check the Army Cantonment Locations page and Ministry of Defence/ISPR announcements; add new cantonments only with a verified parent

## Power Plants (BPDB) — বিদ্যুৎকেন্দ্র

- Tables / rows: `power_plants` 136
- Source: Bangladesh Power Development Board (BPDB), Daily Electricity Generation Report, 21 November 2026 (misc.bpdb.gov.bd/storage/daily_archive/summary_20261121_20261125120625.pdf) — section "(A) Plants in operation", fuel and owner tag per register entry
- সূত্র: BPDB-এর ২১ নভেম্বর ২০২৬ দৈনিক বিদ্যুৎ উৎপাদন প্রতিবেদনের “Plants in operation” রেজিস্টার মূল সূত্র; অবস্থান সহায়ক সূত্রে যাচাই করা
- Taken: Name (English; Bengali only where verified — 10), fuel, owner/operator, ownership (government 56, private 77, joint venture 3), smallest verified parent (upazila 116, thana 6, municipality 5, union 1, district 8)
- Method: One row per BPDB register entry/block (distinct blocks at one site stay separate, matching official APSCL/EGCB/NWPGCL plant counts); a/b sub-units under one serial merged. Captive Malancha and Rupsha commissioning are asterisk rows outside the BPDB totals and are excluded
- Known limits: Imported power, captive, commissioning and contract-expired plants are not counted; Rooppur Unit 2 under construction and not counted; ownership follows the BPDB owner tag (joint venture = the 3 government joint-venture coal plants Payra, Maitree/Rampal, Patuakhali/RNPL), so counts differ from the April 2026 parliamentary plant count (136 operating: government 64, private 69, joint 3) which uses a different plant definition; 8 plants have district parent only (Tongi, Madanganj, Kamalaghat, Khulna ×2, Barishal solar, Rangpur ×2); no commissioned year or coordinates without a verified source
- Update step: Re-check the latest BPDB daily report; add/remove plants only from the register

## Mouzas (BBS GIS) — মৌজা

- Tables / rows: `mouzas` 63,238
- Source: BBS GIS/ArcGIS mauza boundary list supplied 21 December 2026 (geo_boundary_mauza.jsonl) — division/district/upazila-thana/municipality/union-ward/mauza names and geo codes, shape area/length
- সূত্র: BBS GIS/ArcGIS মৌজা সীমানা তালিকা; সোর্সে বাংলা নাম নেই
- Taken: Mouza name (English), mouza geo code (`code`), ward for city/municipality rows, smallest matched parent
- Method: Parent by union/ward geo-code prefix against village/city-area/municipality-area BBS codes (union 49,641, municipality 5,137, city corporation 1,191), then name matching with spelling-variant folding and documented upazila aliases (union +5,945, municipality +453, city +89, upazila-only 782, district-only 0). Bengali name filled only on exact English-name matches, unique Bengali result required: same mouza geo-code area 43,539, own parent name 1,365, same-upazila area 5,371, same-district area 1,627, global area 1,966, global parent name 310 — total 54,178; remaining 9,060 dash, never guessed transliteration
- Known limits: A mouza spanning several unions/wards appears as separate (Part) rows (5,955), so 63,238 is boundary rows listed with us, not a claimed national mouza total (published totals differ: 56,348/57,715/58,590); 11 mouza geo codes repeat; no coordinates in the source rows used; Bogura/Shyamnagar/Dohazari/Tarash municipalities are absent from our municipalities table, so their mouzas keep upazila parents
- Village/area link: `mouza_id` on villages (89,848/90,049), city_areas (4,514/4,517) and municipality_areas (10,620/10,636), matched by BBS geo code (area bbs_code prefix = mouza code), then parent+mauza_code, parent+code+name+ward, and district+code+name — unique matches only; ambiguous (Part) rows stay null (villages 201, city areas 3, municipality areas 16). Mouza population/households/male/female/hijra = sum of linked areas (164,776,513 of 165,158,616 people; 60,343 mouzas have linked areas, 2,895 none), precomputed into `geo.sqlite` by `api-server/scripts/build-aggregates.js` + `build-sqlite.js`, which also sums listed children per parent (EPZ area, haor/bil/forest/island/char area, distributary length) for detail pages and API `aggregates`
- Update step: Diff by mouza geo code against a newer GIS list, re-match parents, Bengali names and mouza_id links, rebuild SQLite DB/search index/related counts/aggregates/sitemap in the same change

## Hatbazars (upazila gov.bd portals + OpenStreetMap + SocialBangla) — হাটবাজার

- Tables / rows: `hatbazars` 8,499 (4,191 gov.bd + 1,526 OpenStreetMap additions + 2,771 SocialBangla additions + 11 from tourist list; coordinates for 1,862 before tourist additions)
- Source: hatbazar lists (/pages/hatbazar) on upazila gov.bd portals, collected by script 28 December 2026 — structured lists for 500 of 503 upazilas, exactly matching the portals' declared total (4,169 raw rows) for those 500; 149 upazilas declare 0 entries
- সূত্র: উপজেলা gov.bd পোর্টালের হাটবাজার তালিকা (/pages/hatbazar) থেকে স্ক্রিপ্ট দিয়ে সংগ্রহ; ৫০০টি উপজেলার কাঠামোবদ্ধ তালিকা, ১৪৯টিতে ০টি
- Adarsha Sadar (Cumilla): structured list empty; 20 names by union from its portal static page (last updated 13 June 2014) included
- Bangara and Matamuhuri (new 2026 upazilas): no gov.bd portal found yet — absent, stated in the source note
- Taken: Name (Bengali; English only where the portal itself lists it — 4), address, smallest parent
- Method: Template/placeholder/info titles dropped (15); three embedded lists split into their named hatbazars (Amtoli 30, Sitakunda 19, Mathbaria 32) plus Naogaon Sadar's embedded list (22, with unions); two info-titles renamed from the bazaar name in their address (Banaripara, Thakurgaon Sadar); exact name+address duplicates within an upazila removed (43). Union parent only where the address explicitly names that union and it is unique in the upazila (1,036), otherwise upazila (3,194); district/division derive in API/UI
- OpenStreetMap match (28 December 2026, OSM base 2026-12-28T17:05Z, © OpenStreetMap contributors, ODbL 1.0): live Overpass query amenity/shop=marketplace in Bangladesh returned 3,830 elements (3,558 named, 272 unnamed). Matched to the government list by Bengali name, English-name-to-Bengali place-name chain, and transliteration skeleton, same district and candidate upazila, distance-validated — 255 government rows gained coordinates (20 further OSM elements were duplicates of those). 105 OSM entries that may duplicate a government row were neither coordinated nor added. Of the rest, 1,600 named hat/bazar entries (name contains hat/bazar) were added with coordinates and upazila parent (1,389) or district parent for city areas (211); excluded: unnamed 272, mall/plaza/complex/tower/shopping 351, market-only names 1,096, generic names 39, shop/institution markets and over-long/address-like names 49, OSM-internal duplicates 40. Final: 5,830 rows, coordinates 1,855, name_bn 4,799, name_en 1,429, union parent 1,036, upazila 4,583, district 211. The OSM portion is ODbL share-alike (see LICENSE-DATA), not CC BY 4.0
- Spelling-variant re-match (28 December 2026): broader folding (comma-segment primary names, adjective stripping, BN/EN phonetic variants, skeleton guards, exact upazila-distance validation) found 59 further government rows matching OSM entries (314 government rows with coordinates in total); 38 OSM addition rows that duplicated government rows were merged away (old ids redirect to the government row), and 57 OSM entries previously held back as probable duplicates / Bazer-Hatt spelling variants were proven non-duplicates by distance and added. Final: 5,849 rows, coordinates 1,933, name_bn 4,803, name_en 1,445, union parent 1,036, upazila 4,597, district 216. Common-name candidates far from the government row (e.g. কাজির বাজার in Hatiya vs কাজির হাট in Begumganj, 70 km) were rejected as different markets
- SocialBangla match (29 December 2026): socialbangla.com/hat-bazar lists 6,711 hatbazars (underlying data from upazila information portals and member submissions, per the site). Against our 5,849: 3,695 already matched in the same upazila (exact 3,359, core-name 281, fuzzy 55); spelling-variant re-check of the rest (stronger BN phonetic folding, adjective stripping, consonant skeletons, SocialBangla slug vs English-name skeleton) found 120 further variant duplicates — matched instead of added, filling the Bengali name of 95 OSM rows; 16 probable variants and 82 same-name-in-a-different-upazila-of-the-same-district rows held back as suspects, not added; 6 generic/template names and 4 internal core duplicates dropped; 2,788 new rows added with upazila parent (ids 5888-8675). Final: 8,489 rows, name_bn 7,686, name_en 1,445, coordinates 1,933, union parent 1,036, upazila 7,385, district 216. Hat-day/type fields on SocialBangla were not taken (hat-day known for only 231 of 6,711)
- Duplicate removal (29 December 2026): full-table duplicate check (exact/variant/core name in same upazila, BN-EN transliteration, coordinate <100m/<300m with same place name) personally verified pair by pair; 148 duplicate rows merged away (8,637 -> 8,489; gov 4,192 + OSM 1,526 + SocialBangla 2,771; coordinates 1,862 incl. 326 government rows; smallest parent union 1,034, upazila 7,250, district 205). Missing fields were filled from merged rows; removed ids 301-redirect to the keeper. Deliberately kept: same-name hatbazars in different unions/villages/upazilas, hat vs bazar with separate leases, cattle/fish/vegetable/leather/betel sub-markets, ward 5 vs 6, 1/2 no., new vs old, north vs south, and different-name neighbours within 100m
- Tourist-list additions (29 December 2026): 11 markets present in our tourist_places (type=market) but missing here were added (ids 8676-8686; 8,489 -> 8,500), parent/coordinate taken from the tourist row; ভাসমান চালের বাজার parent set to Banaripara upazila per its description (tourist row district Jhalkathi is suspect). আলীপুর মাছ বাজার not added: possibly the existing আলীপুরা/আলীপুর row, parent unverified
- Notice-row removal (31 December 2026): id 4104 was a lease notice title (“১৪৩১ বাংলাসনে ০৬ হাট বাজার ইজারা হয়েছে।”), not a place; removed everywhere (8,500 -> 8,499)
- Known limits: Government total is about 10,265 hatbazars (2022-23, Land Ministry), so 8,499 listed with us is not a complete national list; portal lists vary in age and completeness (149 upazilas publish none); authority/info-officer fields dropped (personal names/phones), phone numbers stripped from addresses; OSM additions are community-mapped and may include small local markets, and a residual duplicate risk against the government list remains where transliteration differs beyond the matching rules
- Update step: Re-run the portal collection script and the OSM Overpass match (workspace hatbazar_osm scripts), diff by upazila + name + address / OSM element, re-check placeholder/duplicate handling, rebuild SQLite DB/search index/related counts/aggregates/sitemap in the same change

## Fire stations (Fire Service and Civil Defence Directorate) — ফায়ার স্টেশন

- Tables / rows: `fire_stations` 543
- Source: official contact list on fireservice.gov.bd, page ‘বাংলাদেশের সকল ফায়ার স্টেশন/অফিসের যোগাযোগ নম্বর’ (https://fireservice.gov.bd/pages/static-pages/6922dcc6933eb65569e11fd1), 8 division PDFs, last updated 7 October 2026, collected 29 December 2026
- সূত্র: ফায়ার সার্ভিস ও সিভিল ডিফেন্স অধিদপ্তরের অফিসিয়াল ওয়েবসাইটের যোগাযোগ তালিকা, ৮ বিভাগের PDF
- Taken: Station name (Bengali; English from matched area name), type where the name itself states it (river 12, land-cum-river 5, modern 4, EPZ 8, satellite 1, mini 1, temporary 1), smallest matched parent (phone numbers not stored)
- Method: Office rows (directors/deputies/foreman/control) excluded (94); station rows 545, minus Dhaka Kalyanpur listed twice with the same number (kept once) and the Kaptai row under Chattogram Zone-3 repeating Rangamati Kaptai with the same number (removed) = 543. Barishal PDF repeats the ‘Pirojpur District’ heading over the Patuakhali section — those 7 stations kept under Patuakhali. PDF text layer is NikoshBAN-encoded; names decoded and matched against own district area names, ambiguous ones read from rendered PDF pages. Parent: thana 418, municipality 46, upazila 11, union 8, city area 6, district-only 54
- Known limits: phone numbers are not stored; no coordinates in the source
- Update step: Re-download the 8 division PDFs, diff by district + name, re-check duplicate/heading errors, rebuild bundle/search index/related counts/sitemap in the same change

## Bus terminals (AllOfBD private directory) — বাস টার্মিনাল

- Tables / rows: `bus_terminals` 86
- Source: AllOfBD bus directory ‘Bus Terminals’ list (https://allofbd.com/bus-terminals/, supplied by Jumman 29 December 2026), 2 pages (48+38) plus each detail page, collected 29 December 2026
- সূত্র: AllOfBD বেসরকারি বাস ডিরেক্টরি — সরকারি তালিকা নয়
- Taken: Name (Bengali + English), address (English; Bengali only 8 of 86 on the source), latitude/longitude from the source map pins (approximate), type from the name itself (central 60, inter-district 7, tourist 1, international 1, blank 17), smallest matched parent (thana 63, municipality 9, upazila 7, city area 2, district-only 5)
- Method: Script-collected list cards + detail pages; district from the address, smallest parent only where terminal name/address matches an own-data area name in that district (9 metropolitan thanas assigned from the address locality: Bayazid, Chandgaon, Joydebpur, Uttara West, Bangsal, Khulshi, Dakshin Surma, Jatrabari for Sayedabad, Darus Salam for Gabtoli); no duplicates by name or coordinate
- Known limits: NOT a government list and every source detail page is marked ‘Unverified’ — verification is limited and the source note says so; some rows are highway hubs/counter areas rather than true terminals (Jatrabari, Abdullahpur, Dampara, Kolatoli); not every terminal in every district is included, completeness not claimed; coordinates are map pins, approximate
- Update step: Re-collect allofbd.com/bus-terminals, diff by name + district, re-check parent matches, rebuild bundle/search index/related counts/sitemap in the same change; if a government terminal list appears, switch the base to it
