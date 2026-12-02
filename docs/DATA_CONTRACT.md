# My Preschool Fair — Data Contract (v4)

**Site:** mypreschoolfair.com (US preschool directory)
**Data built:** 2 December 2026 (v2 merge: three national sources;
v3 depth enrichment: per-school fields + per-area stats, same date;
v4: race/sex breakdowns, district hub pages, VT+TX+PA licensing pilot, same date)
**Build script (reproducible):** `scripts/merge_sources_50k.py`
**Verification script:** `scripts/verify_merged_data.mjs`
(run from `site/`: `node ../scripts/verify_merged_data.mjs`)
**Depth build script (reproducible):** `scripts/build_depth_data.py`
**Depth verification script:** `scripts/validate_depth_data.py`
**Race/sex build script (reproducible):** `scripts/build_race_sex_data.py`
**District build script (reproducible):** `scripts/build_district_data.py`
**District verification script:** `scripts/validate_district_data.mjs`
(run from `site/`: `node ../scripts/validate_district_data.mjs`)
**Licensing build scripts (reproducible):** `scripts/download_licensing.py`
→ `scripts/match_licensing.py` → `scripts/build_licensing_shards.py`
**Licensing verification script:** `scripts/validate_licensing.py`
**Page map:** `docs/PAGE-MAP-50K.md` (sections 4–7 are the final spec)

## Depth data (v3 — per-school fields + per-area stats)

Built 2 December 2026 by `scripts/build_depth_data.py` from verified
official sources only; validated by `scripts/validate_depth_data.py`
(all checks pass). Depth records live in
`site/lib/preschools-data/depth/D-<n>.json` (88 files, largest 89,998
bytes, limit 90,000), indexed per state in `depth-index-<ST>.json`
(51 files, same shape as `index-<ST>.json`). Area stats live in
`site/lib/preschools-data/area/area-<ST>.json` (51 files, largest
48,520 bytes — TX, limit 90,000).

### New source files (v3 only)

| File | What it adds | Joined on |
|---|---|---|
| `data/pss2324_pu.csv` (already in repo, v2) — `LATITUDE24`, `LONGITUDE24`, `NUMTEACH`, grade enrolments `P150` (PK), `P160` (K), `P170` (TK), `P180` (T1), `P190`–`P300` (grades 1–12) | PSS lat/lng, FTE, grades | PSS ppin |
| `data/ccd_sch_052_2324_l_1a_073124.zip` (already in repo, v2) — "Subtotal 4 - By Grade" rows | CCD grade enrolments PK, K, 1–12 | 12-digit NCES ID |
| `data/ccd_sch_059_2324_l_1a_073124.zip` — **downloaded 2 Dec 2026** from NCES (`nces.ed.gov/ccd/Data/zip/ccd_sch_059_2324_l_1a_073124.zip`), same 2023-24 v1a release — `TEACHERS` where `TOTAL_INDICATOR = "Education Unit Total"` | CCD FTE teachers | 12-digit NCES ID |
| `data/ccd_sch_033_2324_l_1a_073124.zip` — **downloaded 2 Dec 2026** from NCES (same pattern), same 2023-24 v1a release — `STUDENT_COUNT` for "Free lunch qualified" + "Reduced-price lunch qualified" where `TOTAL_INDICATOR = "Category Set A"` | CCD free/reduced lunch | 12-digit NCES ID |
| `data/HS_Service_Locations_raw.csv` (already in repo, v2) — `latitude`, `longitude` | Head Start lat/lng | recomputed `hs` + sha1 id (same grouping + hash as the v2 merge, so the join is exact) |

Grade-column mapping verified, not assumed: for all 12,882 PSS union
rows, `P305` (reported total) equals the sum of the grade columns and
equals `P150 + NUMSTUDS`. For CCD, the 052 grade sums equal the shard
total for 29,404 / 29,405 schools (one school, Westwood Elementary,
De Pere WI `551632002139`, sums to 651 vs a reported total of 652 —
a 1-pupil NCES reporting quirk; grades are emitted as reported).

### Depth record shape (one record per school that has ANY new field)

```json
{"s": "anchor-lutheran-school-anchorage-ak-02001352",
 "lat": 61.1471, "lng": -149.8934, "fte": 19.3, "ratio": 13.7,
 "grades": {"PK": 80, "K": 38, "TK": 20, "1": 15},
 "frl": 42.3}
```

| Field | Rule |
|---|---|
| `s` | Slug (join key to the v2 shards) |
| `lat` / `lng` | Rounded to 4 decimals. Omitted when unknown — **never invented**. PSS: `LATITUDE24`/`LONGITUDE24`. HS: raw `latitude`/`longitude` (most common coordinate per site; 95 sites list coordinates differing only in the 4th decimal — the most frequent wins). CCD: **no coordinates in any CCD file** (see "not added"). |
| `fte` | Full-time-equivalent teachers, rounded to 2 decimals. PSS `NUMTEACH`; CCD staff file `TEACHERS`. Omitted when missing or ≤ 0. |
| `ratio` | Total pupils (shard `total`, incl. pre-K) / FTE, 1 decimal, PSS/CCD only. Omitted when there is no FTE (or total is 0). Note: NCES's own PSS `STTCH_RT` is K–12 only (excludes pre-K); our ratio uses the displayed total so it matches what the page shows. |
| `grades` | Only non-zero grade enrolments. PSS keys `PK, K, TK, T1, 1..12` (`TK` = transitional kindergarten, `T1` = transitional 1st grade — real NCES grades, PSS only, 1,359 / 331 schools). CCD keys `PK, K, 1..12`. **Ungraded pupils are never a grade**: PSS `P140` and CCD "Ungraded" are excluded, so 7 PSS schools that enrol ungraded pupils only (e.g. Cranium Academy, Orlando FL) have a depth record with coordinates + FTE but no `grades`. |
| `frl` | (Free + reduced-price lunch pupils) / total pupils × 100, 1 decimal, CCD only. Omitted when the lunch file reports blank counts for the school (5,253 schools — not applicable / suppressed, never a zero). Capped at 100.0 for 212 schools where the reported lunch count exceeds the shard total (Community Eligibility Provision reporting). |

`prekShare` is NOT stored — the template computes `prek / total`
from the existing shard fields.

### Coverage (verified 2 Dec 2026 — `validate_depth_data.py`)

Every one of the 55,327 schools has a depth record (0 orphans,
0 missing), because lat/lng covers all of PSS + HS and grades cover
all of CCD.

| Field | PSS (12,882) | CCD (29,405) | HS (13,040) |
|---|---|---|---|
| lat/lng | 12,882 (100%) | **0 (0%) — no source** | 13,040 (100%) |
| FTE | 12,882 (100%) | 29,067 (98.9%) | **0 — no source** |
| ratio | 12,882 (100%) | 29,067 (98.9%) | **0 — no source** |
| grades | 12,875 (99.9%; 7 ungraded-only) | 29,405 (100%) | **0 — no source** |
| frl | **0 — PSS does not collect lunch data** | 23,570 (80.2%) | **0 — no source** |

Per-grade CCD coverage (of 29,405): PK 100%, K 94.0%, 1–5 ~80–93%,
6 27.5%, 7–8 ~14%, 9–12 ~3% (few CCD schools in this set go past
grade 8). PSS per-grade: PK 98.5%, K 97.2%, 1–8 62–80%, 9–12 22–24%.

### Area stats shape (`area-<ST>.json`)

```json
{"state": "TX",
 "total":    [6063, 1013, 4170, 880, 50, 451, 14.3, 48],
 "cities":   {"Houston": [573, 121, 381, 71, 63, 485, 14.8, 68]},
 "counties": {"Harris County": [729, 175, 461, 93, 61, 547, 14.4, 64]}}
```

Each row is a compact 8-number array
`[n, nPss, nCcd, nHs, medPrek, medTotal, medRatio, medSlots]`
— the on-disk encoding is compact so TX (1,053 cities + 200
counties) fits in 48,520 bytes. `getAreaStats()` expands rows to
named fields (see `lib/preschools.js` API below). Cities are keyed by
the exact city string as in the shards; counties by county name.
Schools with no known county count in the state total and their city
row only, never in a county row. `medPrek` / `medTotal` / `medRatio`
use PSS + CCD schools only; `medSlots` uses Head Start schools only;
a median is `null` when no school in that area has the value. All
medians are computed from the dataset only. Area totals reconcile
exactly with the v2 shards (checked by the validator).

### What was deliberately NOT added and why

- **CCD lat/lng** — the CCD directory file (029) carries no
  coordinates; NCES publishes school coordinates separately via
  NCES EDGE. Not downloaded in v3 (new source layer, out of scope);
  CCD school pages simply show no map point.
- **PSS free/reduced lunch** — PSS does not collect lunch
  eligibility; there is no such field to add.
- **Head Start FTE / grades / lunch** — the Head Start location file
  has no staffing, grade-enrolment or lunch fields (funded slots are
  already stored as `prek` / `slots` in v2).
- **Tuition, hours, ratings, reviews** — in no survey source,
  never invented (same rule as v2). **Website is the exception:**
  CCD school websites DO exist — the CCD directory file (029)
  carries a `WEBSITE` column, non-blank for 19,699 / 29,405 merged
  CCD schools (67.0%, verified 2 Dec 2026) — but no website links
  are shown on any page (out of scope for this build).
  **Licensing exception (v4):** hours, capacity and a website ARE
  shown for the 998 schools with a matched state license record
  (see "Licensing pilot" below) — those values come from the state
  registry, never from the survey data, and only those 998 pages
  show them. Every other page still shows none of them.

## Race/sex enrollment (v4 — CCD pre-K slice, PSS K–12 basis)

Built 2 December 2026 by `scripts/build_race_sex_data.py` from the
same NCES 2023–24 files already in the repo (no new download).
Records live in `site/lib/preschools-data/race/R-<n>.json`
(49 files, largest 89,998 bytes, limit 90,000), indexed per state
in `race-index-<ST>.json` (51 files). Loader: `lib/raceSex.js`
(`getRaceSex(slug)` — never throws, `null` on failure / no record).
Renderer: `components/RaceSexSection.js` (race table + sex table,
counts + % of reported; suppressed cells shown as "Not reported";
a reported 0 is shown as a real 0). CCD heading: "Pre-K enrollment
by race and sex". PSS heading: "Enrollment by race and sex", with
an explicit whole-school / kindergarten-and-above label.

| Field | Rule |
|---|---|
| `s` | Slug (join key to the v2 shards) |
| `k` | `"ccd"` or `"pss"` |
| `r` | Race counts in fixed order [AIAN, Asian, NHPI, Hispanic, Black, White, Two+]; CCD has an 8th entry (Not Specified). A `null` entry is a SUPPRESSED source value — shown as "Not reported", never as 0. |
| `m` / `f` | Male / female pupil counts on the same basis as `r`; `null` when suppressed. |

**Coverage basis — the two sources measure different populations,
and the page labels this so it cannot be misread:** CCD = PRE-K
pupils only (PK-grade slice of the CCD 052 cross-tab, 2023–24).
PSS = WHOLE SCHOOL, kindergarten and above — the survey reports
race/sex for K–12 pupils only (counts sum to the K–12 enrolment,
`NUMSTUDS`); pre-K pupils are NOT in these counts, so this is
never the pre-K classroom mix. PSS race mapping: P310=AIAN,
P316=Asian, P318=NHPI, P320=Hispanic, P325=Black, P330=White,
P332=Two+. PSS sex mapping: P340 (male) / P345 (female) against
`NUMSTUDS`.

**Coverage (verified 2 Dec 2026):** CCD 29,405 / 29,405; PSS
12,882 / 12,882; Head Start 0 / 13,040 (no race/sex source exists
for Head Start — the section renders nothing on HS pages, which
is correct, not a gap). Total records 42,287. Reconciliation:
29,302 CCD schools reconcile exactly, 0 mismatches, 103 partially
suppressed (blank is the only suppression marker in the CCD file;
it contains zero -1/-2 values). Two PSS schools have P340 >
NUMSTUDS (Ahayah Academy `A1901459`, Guidepost Montessori
`A2190505`) — the sex split is omitted for those two only.

## District hub pages (v4 — CCD only, 9,816 pages)

Built 2 December 2026 by `scripts/build_district_data.py` from the
CCD 2023–24 directory file already in the repo (district id `LEAID`
per school; no new download). Data lives in
`site/lib/preschools-data/districts/` — 45 `DS-<n>.json` school-list
shards (IL and TX split -1/-2; all ≤ 90,000 bytes, largest 89,989)
+ 50 per-state `district-stats-<ST>.json`. Loader:
`lib/districts.js` (`getAllDistricts`, `findDistrict`,
`getDistrictSchools`, `getDistrictCities`, `getDistrictsByState`,
`districtUrl` / `districtSlug` / `districtDisplay`,
`parseDistrictParam`; `lib/preschools.js` untouched). Pages:
`app/districts/page.js` (hub list) and
`app/districts/[district]/page.js` (detail: answer-first, stat
cards, program-type breakdown, full school table linking to
`/preschools/[slug]` and city hubs, CollectionPage + ItemList +
FAQPage JSON-LD, self-canonical, no domain in title/description).
Sitemap: new `districts` chunk (9,816 URLs) + `/districts` in the
main chunk — total **86,482** (see "Sitemap" below). Zero URL
changes to any pre-existing page.

**Validation (verified 2 Dec 2026 — `validate_district_data.mjs`,
all checks pass):** 9,816 districts; 29,405 / 29,405 CCD schools
each in exactly one district; 0 slug collisions; largest districts
Chicago 371 schools / 16,997 pre-K pupils, Clark County 228,
Miami-Dade 218, Houston ISD 175. Total pre-K pupils across
districts 1,359,525 (CCD-only). **Thin-page note:** 7,128 / 9,816
districts (72.6%) have exactly 1 pre-K school; ≥2: 2,688; ≥3:
1,858. All 9,816 were built as instructed — no threshold applied.
CA, MI and OR have no district pages (no CCD schools in the
2023–24 data for those states — a known NCES reporting quirk,
not a bug).

## Licensing pilot (v4 — VT + TX + PA registries, 998 schools)

Built 2 December 2026 by `scripts/download_licensing.py` →
`scripts/match_licensing.py` → `scripts/build_licensing_shards.py`,
validated by `scripts/validate_licensing.py` (all checks pass).
Full report: `docs/LICENSING-PILOT-MATCH-REPORT.md`. Records live
in `site/lib/preschools-data/licensing/L-<n>.json` (4 files,
largest 89,888 bytes) + `licensing-index-{VT,TX,PA}.json` in
`site/lib/preschools-data/` (NOT inside `licensing/` — the loader
reads them there). Loader: `lib/licensing.js`
(`getLicensing(slug)` — lazy, never throws, `null` for unmatched).
Renderer: `components/LicenseSection.js` (renders the section or
nothing). **Scope: enrichment of EXISTING school pages only — no
new school pages were created from licensing data, no URL changed.**

| State | Registry rows (eligible*) | Matched schools | Match rate of eligible rows | Match rate of schools in state |
|---|---|---|---|---|
| VT | 1,053 | 67 | 6.4% | 25.1% (67 / 267) |
| TX | 14,237 | 670 | 4.7% | 11.1% (670 / 6,063) |
| PA | 6,518 | 261 | 4.0% | 15.2% (261 / 1,714) |
| **Total** | **21,808** | **998** | **4.6%** | **12.4%** (998 / 8,044) |

\* Eligible = child-care rows with a usable street address + ZIP.
Excluded before matching: TX residential/placing operations and
inactive rows; PA "Other" provider rows; rows with no usable street
number or ZIP (PO boxes etc.).

**Why the rates are low — and expected.** The registries are a
different population from the directory: most licensed providers
are family child-care homes that NCES/Head Start never cover, and
most public-school pre-K sites are exempt from child-care
licensing. TX matched only 9 of 4,170 CCD schools. By source:
TX PSS 365 / HS 296 / CCD 9; PA PSS 168 / HS 93 / CCD 0; VT CCD
46 / PSS 8 / HS 13.

**Match rule (fuzzy only — no registry carries an NCES ID):**
ZIP5 + city + street number equal, street-name token overlap
≥ 0.8, name similarity ≥ 0.85 (Tier A) or ≥ 0.70 with an exact
phone match (Tier B). A phone conflict rejects the pair unless
name + address are exactly equal. One-to-one (a registry row
matches at most one school and vice versa; highest score wins).
Near-ties (another candidate within 0.05) are HELD for manual
review, never attached: **35 held** (`data/licensing/ambiguous_<st>.json`).
Chained brands: all 83 checked individually, no false match found.

**Fields shown (only what that state's registry reports — missing
stays missing):** license number + type, capacity, license dates,
hours/days (TX 670/670, VT 63), website (TX 472), email, ages
served, subsidy flag (PA Y 204), Keystone STARS level (PA) /
Step Ahead STARS (VT), TX deficiency counts by the state's own
risk levels (cited 594) with a link to the state's inspection
history. **No fees anywhere** — no registry publishes them (the
VT "monthly fee" fields from the brief do not exist in the actual
dataset). TX deficiency counts are shown exactly as the state
publishes them; NO safety score, grade or ranking is ever computed.
PA STARS STAR 1 means "participating", not "low quality" — the
level is labelled with the system name, never as a quality
judgement. "Licensed" means the state issued a license, not an
endorsement. Records carry `asOf` "2026-12-02".

**Sources:** VT — Vermont Department for Children and Families,
Child Development Division (Socrata open data). TX — Texas Health
and Human Services Commission, Child Care Regulation (Socrata
open data; per-record link uses the official Search Texas Child
Care URL pattern with `operationId`). PA — Pennsylvania
Department of Human Services (Socrata open data). PA/VT link to
the open-data dataset page.

**Refresh (monthly):** `download_licensing.py` →
`match_licensing.py` → `build_licensing_shards.py` →
`validate_licensing.py`. Page copy rule: the "Honest note" and
the "Does this page show tuition or hours?" FAQ are conditioned
on whether a license record exists for the school — tuition,
curriculum, ratings and reviews are never shown on any page;
hours, capacity and a website are shown only for the 998
licensed schools, from the registry record.

## Sources (three)

| Source | Records | Data date |
|---|---|---|
| NCES Private School Universe Survey (PSS) 2023-24 — private schools offering nursery/pre-K (P150 > 0) OR early-childhood program type (P415 = 7). Raw `data/pss2324_pu.csv` (22,510 rows); filtered `data/preschools_nces2324.csv` (12,882 rows) | 12,882 | 2023–24 school year |
| NCES Common Core of Data (CCD) 2023-24 — public schools with pre-K enrollment (PK > 0). 29,787 rows − 129 lowest-grade 09–12 − 252 territories − 1 PSS name-match | 29,405 | 2023–24 school year |
| HHS ACF Office of Head Start — "Head Start Service Location Datasets", direct CSV (refreshes daily). Raw `data/HS_Service_Locations_raw.csv` (19,421 rows); 14,086 unique Open sites − 765 territories − 279 name-matches vs PSS/CCD | 13,040 | December 2026 (refreshed daily) |

**Total merged schools: 55,327** (PSS 12,882 + CCD 29,405 + HS 13,040).
Pre-K pupils (PSS + CCD only): **1,962,616**. Head Start funded slots:
**570,646** — slots are NOT pupils and must never be labelled as pupils.

**Caveats:**
- **CA, MI, OR have no CCD schools** in this data (a CCD reporting quirk
  for 2023–24 — those states report no PK>0 public schools). They are still
  covered by PSS + Head Start. Do not invent CCD schools for them.
- County assignment: PSS via FIPS (100%), HS via county field
  (12,916/13,040 = 99%), CCD via ZIP→county map (20,346/29,405 = 69.2%).
  CCD schools without a county appear on school / city / ZIP pages only,
  never on county pages.
- Head Start `ages` is **inferred from program type** (HS 3–5, EHS birth–3,
  both birth–5) — never present it as source-reported.
- Address-only matches vs PSS/CCD (1,598 + 29) are KEPT as distinct
  co-located programs — only name matches were dropped.
- State licensed childcare registries (TX/CA/NY/PA, verified 2 Dec 2026)
  are **NOT used** in v2 — the three national sources already exceed the
  50,000-page target. They stay a future expansion layer.
- **No tuition, hours, curriculum, capacity, ratings or reviews**
  in any source — never invent them. (CCD school websites DO exist
  in the source file — `WEBSITE` in CCD 029, 19,699 / 29,405 merged
  schools, 67.0% — but are not displayed on any page.)

## Verification counts (all verified 2 Dec 2026)

| Measure | Value |
|---|---|
| Schools (rows) | 55,327 |
| Unique slugs | 55,327 |
| Slugs resolving via `getPreschool()` | 55,327 / 55,327 (0 unresolved) |
| PSS slugs identical to the original 12,882 (recomputed from `data/preschools_nces2324.csv`) | 12,882 / 12,882 (0 missing, 0 extra) |
| State counts sum | 55,327 (51 states incl. DC); pss 12,882 / ccd 29,405 / hs 13,040 |
| Total pre-K pupils (PSS + CCD) | 1,962,616 |
| Head Start funded slots | 570,646 |
| Dedicated early-childhood centers | 14,651 |
| Pre-K-only schools | 1,513 |
| Shards | 310 (`P-1.json` … `P-310.json`), largest 89,996 bytes (limit 90,000) |
| Per-state indexes | 51 (`index-<ST>.json`); the old single `index.json` is GONE |
| Cities with ≥2 schools (unique slugs) | 7,336 |
| ZIPs with ≥2 schools | 10,690 |
| Counties with ≥2 schools (unique slugs) | 2,626 |
| State × program-type combos (PSS only, ≥3) | 204 |
| State × religious-affiliation combos (PSS only, ≥3) | 423 |
| Sitemap total | **76,665 URLs, 9 chunks** (see below) |

**Slug-collision note:** the raw stats counts are cities 7,341 and counties
2,627, but 5 city slugs and 1 county slug are shared by two records
(spelling variants such as "St Louis" / "St. Louis" / "St.louis", and
Cumberland County KY listed under two FIPS codes). Counts are summed per
slug and each URL is emitted once, so the true URL totals are 7,336 cities
and 2,626 counties — 6 fewer than the page map's first estimate of 76,671.
76,665 is the correct sitemap total.

## Record shape (one school object, exact field names)

```json
{
  "id": "02001352",
  "src": "pss",
  "slug": "anchor-lutheran-school-anchorage-ak-02001352",
  "name": "Anchor Lutheran School",
  "address": "8100 ARCTIC BLVD",
  "city": "Anchorage",
  "state": "AK",
  "zip": "99518",
  "phone": "9075223636",
  "prek": 80,
  "total": 265,
  "programType": "Alternative/other",
  "programTypeCode": 6,
  "lowestGrade": "Prekindergarten",
  "highestGrade": "11th grade",
  "religious": "Lutheran Church - Missouri Synod",
  "isEarlyChildhood": false,
  "isPrekOnly": false,
  "county": "Anchorage Municipality",
  "countyFips": "02020",
  "grantee": "",
  "ages": "",
  "slots": null
}
```

| Field | Source / rule |
|---|---|
| `id` | PSS ppin (8 chars, e.g. `02001352`, `A9700234`) / CCD 12-digit NCES ID (e.g. `020000300216`) / HS `hs` + 8 hex chars (e.g. `hsea82c80c`) |
| `src` | `'pss'` \| `'ccd'` \| `'hs'` |
| `slug` | See slug scheme below (PSS slugs byte-identical to the live v1 site) |
| `name` | Title Case from source UPPER CASE (`titleCase`) |
| `address` | Source string as-is (UPPER CASE in NCES); title-cased at render time |
| `city` | Title Case from source UPPER CASE |
| `state` | 2-letter code, upper case |
| `zip` | String — leading zeros preserved |
| `phone` | Digits only, string; `""` when the source lists none |
| `prek` | PSS/CCD: pre-K enrollment (pupils). HS: **funded slots** (NOT pupils) |
| `total` | PSS/CCD: total enrollment incl. pre-K. **HS: `null`** (use `slots`) |
| `programType` | PSS: PSS program-type label (P415). CCD: `Regular public school`, `Charter public school`, `Alternative School`, `Career And Technical School`, `Special Education School`. HS: Head Start program label (e.g. `Head Start`, `Early Head Start`, `Head Start and Early Head Start`) |
| `programTypeCode` | PSS program-type code (P415); `0` for CCD/HS |
| `lowestGrade` / `highestGrade` | PSS: grade labels (`Prekindergarten`, `8th grade`…). CCD: codes (`PK`, `12`). HS: `Prekindergarten` |
| `religious` | PSS: affiliation (ORIENT label), incl. `Nonsectarian`. **`""` for CCD/HS** — never show a religious row for them |
| `isEarlyChildhood` | PSS: `program_type_code = 7`. HS: `true` (centers are early-childhood). CCD: `false` unless pre-K-only logic applies |
| `isPrekOnly` | Boolean, lowest = highest = Prekindergarten (PSS) / PK (CCD) |
| `county` | County name (e.g. `Cook County`); `null` for CCD schools with no county |
| `countyFips` | 5-digit FIPS (PSS county code reversed to standard order); `null` when unknown |
| `grantee` | HS only: Head Start grantee name; `""` otherwise |
| `ages` | HS only: inferred ages (`3 to 5 years` / `Birth to 3 years` / `Birth to 5 years`); `""` otherwise |
| `slots` | HS only: funded slots (same number as `prek`); `null` otherwise |

`titleCase` (Python build script and `lib/preschools.js` — identical rule):
lowercase, then capitalise the first letter of each word. A word starts after
a space, hyphen, slash or opening paren — **not** after an apostrophe, so
`ST LUKE'S` → `St Luke's` (not `St Luke'S`), and `ST` → `St`.

## Slug scheme

```
slug = slugify(name) + "-" + slugify(city) + "-" + state.toLowerCase() + "-" + id.toLowerCase()
```

`slugify` lowercases and replaces `[^a-z0-9]+` with `-` (edge dashes
stripped). The id suffix guarantees uniqueness — all 55,327 slugs are
unique. Example: `anchor-lutheran-school-anchorage-ak-02001352`
(Anchor Lutheran School, Anchorage, AK). Page URL:
`/preschools/<slug>`.

City slug (for city hubs): `slugify(city) + "-" + state.toLowerCase()`,
e.g. `chicago-il`. City hub URL: `/cities/<city-slug>`.
ZIP hub URL: `/zips/<zip>` (a ZIP spanning states is assigned to the state
holding the most schools in it). County hub URL:
`/counties/<slugify(county)>-<state>` (e.g. `los-angeles-county-ca`).
Program hub URL: `/programs/<slugify(programType)>-<state>` (PSS only).
Religious hub URL: `/religious/<slugify(affiliation)>-<state>` (PSS only).

## Shard / index / aggregates layout

All under `site/lib/preschools-data/`:

- **`P-<n>.json`** (310 files, `P-1.json` … `P-310.json`) — each a compact JSON
  array of school objects, sorted by state, then city, then name before
  sharding. Each file ≤ 90,000 bytes (largest is 89,996) because the Vercel
  file-upload path caps a single file's base64 CLI argument at 128 KB.
  Greedy packing: schools are added in sort order until the next one would
  push the file over 90,000 bytes.
- **`index-<ST>.json`** (51 files) — per-state `{slug: "P-<n>.json"}` maps.
  Single-school lookups touch exactly one shard (the state in the slug
  picks the index). The old single `index.json` is gone.
- **`aggregates.json`** —
  ```json
  {
    "total": 55327, "totalPss": 12882, "totalCcd": 29405, "totalHs": 13040,
    "totalPrekPupils": 1962616, "totalHsSlots": 570646,
    "earlyChildhoodCenters": 14651, "prekOnly": 1513,
    "states": [{ "state": "TX", "name": "Texas", "count": 6063,
                 "pss": 1013, "ccd": 4170, "hs": 880,
                 "prekPupils": 329878,
                 "topCities": [{ "city": "Houston", "count": 573 }] }],
    "cities": [{ "city": "Chicago", "state": "IL", "count": 664,
                 "slug": "chicago-il" }]
  }
  ```
  - `states`: all 51 jurisdictions (50 states + DC), ordered by `count`
    desc (ties: state code asc). Each has `pss` / `ccd` / `hs` per-source
    counts and the top 5 cities by count (ties: city name asc).
    `prekPupils` is PSS + CCD pupils only (Head Start slots excluded).
  - `cities`: the TOP 500 cities by count, ordered by count desc (ties:
    state, then city asc). Used for the home page chips only — city pages
    now cover ALL cities with ≥2 schools via `city-stats-<ST>.json`.
- **`city-stats-<ST>.json`** (51 files) — `[{ city, state, count, slug }]`
  for every city+state in that state (all counts, not just ≥2). A city
  spelling variant (e.g. `St Louis` / `St. Louis`) is a separate row;
  lookups merge rows sharing a slug (counts summed).
- **`zip-stats-<ST>.json`** (51 files) — `[{ zip, state, count, slug }]`
  for every ZIP in that state. A ZIP spanning states appears in two
  files; the ZIP page assigns it to the state with the most schools.
- **`county-stats.json`** — `[{ fips, state, county, count, slug }]` for
  every county with ≥1 school (2,741 rows). Lookups merge rows sharing a
  slug (counts summed).
- **`program-stats.json`** — `[{ state, program, programSlug, count }]`,
  204 rows (PSS only, ≥3 schools each).
- **`religious-stats.json`** — `[{ state, religious, religiousSlug, count }]`,
  423 rows (PSS only, ≥3 schools each).

## Sitemap (10 chunks, 86,482 URLs)

| Chunk | Count |
|---|---|
| main (home, about, /districts, /states, /cities, /zips, /counties, /programs, /religious + 51 state hubs) | 60 |
| preschools-0 (PSS) | 12,882 |
| preschools-1 (CCD) | 29,405 |
| preschools-2 (Head Start) | 13,040 |
| cities (≥2 schools, unique slugs) | 7,336 |
| zips (≥2 schools) | 10,690 |
| counties (≥2 schools, unique slugs) | 2,626 |
| programs (PSS only, ≥3) | 204 |
| religious (PSS only, ≥3) | 423 |
| districts (CCD districts, v4) | 9,816 |
| **TOTAL** | **86,482** |

`SITEMAP_LASTMOD` is `2026-12-02`.

## `lib/preschools.js` API

File-based, zero DB queries, no network calls. ESM (`import fs from "fs"`).
Data directory is `path.join(process.cwd(), "lib", "preschools-data")` —
run / render from the `site/` directory. Module-level caches (indexes,
aggregates, stats, shards, all-schools) are read once per server process
and reused, mirroring `lib/guides.js` in the trucking site.

Constants:

| Export | Value |
|---|---|
| `SITE_URL` | `process.env.NEXT_PUBLIC_SITE_URL \|\| "https://mypreschoolfair.com"` |
| `DATA_DATES` | `{ nces: "2023–24 school year", ncesShort: "2023–24", ccd: "2023–24 school year", hs: "December 2026 (refreshed daily)" }` |
| `STATE_NAMES` | 51-entry code → full-name map |
| `STATE_CODES` | Array of the 51 state codes |
| `SOURCE_INFO` | Per-src `{ label, citation, date }` for `pss` / `ccd` / `hs` |

String / formatting helpers (mirror `lib/carriers.js`):

- `slugify(name)` — lowercase, `[^a-z0-9]+` → `-`, strip edge dashes.
- `titleCase(str)` — see rule above; `ST` → `St`, apostrophes safe.
- `formatNumber(n)` — `603091` → `"603,091"`; null/undefined/"" → `"—"`.
- `formatPhone(raw)` — 10 digits → `"(907) 522-3636"`; `""` stays `""`;
  anything else returned as-is.
- `seoTitle(name, suffix, maxLen=65)` — never cuts a word mid-name, never
  uses an ellipsis. Drops middle suffix segments (`" | "`-separated), then
  the brand segment, then falls back to the name alone; only as a last
  resort cuts at a word boundary with no ellipsis.
- `pageMeta(path, {title, description})` — canonical + matching `og:url`
  (the only places the full domain belongs); titles/descriptions must
  never contain a domain. `metadataBase` is set in `app/layout.js`.

JSON-LD helpers (one `@graph` block per page; only mark up what is visibly
on the page; never Review / AggregateRating / LocalBusiness):

- `jsonLdGraph(nodes)`, `breadcrumbNodes(items)`, `faqPageNode(faqs)`,
  `collectionPageNode({pagePath, name, description, itemList})`,
  `itemListNode({id, name, items})`.

URLs:

- `preschoolUrl(s)` → `/preschools/<slug>`
- `cityUrl(city, state)` → `/cities/<city-slug>` (accepts strings or objects)
- `cityDisplay(city, state)` → `"Chicago, IL"`
- `zipUrl(zip)` → `/zips/<zip>`
- `countyUrl(county, state)` → `/counties/<county-slug>-<state>`
- `programUrl(program, state)` → `/programs/<program-slug>-<state>`
- `religiousUrl(religious, state)` → `/religious/<affiliation-slug>-<state>`

Lookups:

- `getPreschool(slug)` — school object or `null`; the state in the slug
  picks the per-state index, then one shard → find.
- `getAllSlugs()` — all 55,327 slugs, sorted.
- `getSlugsBySource(src)` — slugs for one source (`pss` / `ccd` / `hs`),
  sorted (sitemap chunks).
- `getPreschoolsByState(state, limit=50)` — by pre-K enrollment desc,
  then name asc; `[]` for an unknown state code.
- `getPreschoolsByCity(city, state, limit=50)` — same ordering; `city`
  accepts a display name (`"Chicago"`), upper case, or slug; matching is
  by `slugify` on both sides (spelling variants included).
- `getPreschoolsByZip(zip, limit=50)` — same ordering.
- `getPreschoolsByCounty(countySlug, state, limit=50)` — same ordering;
  only schools with a known county (`countyFips` set).
- `getPreschoolsByProgram(programSlug, state, limit=50)` — PSS only.
- `getPreschoolsByReligious(religiousSlug, state, limit=50)` — PSS only.
- `getStateStats()` — the 51-state array from `aggregates.json`
  (with `pss` / `ccd` / `hs` per-source counts).
- `getAggregates()` — the full `aggregates.json` object.
- `getTopCities(limit=500)` — top-N cities from `aggregates.json` (top 500).
- `getAllCities(minCount=2)` — all cities ≥ minCount, spelling variants
  merged per slug (counts summed), count desc.
- `getAllZips(minCount=2)` — all ZIPs ≥ minCount, multi-state ZIPs
  assigned to the max-count state, count desc.
- `getAllCounties(minCount=2)` — all counties ≥ minCount, merged per slug,
  count desc.
- `getAllPrograms()` — all 204 state × program-type combos.
- `getAllReligious()` — all 423 state × affiliation combos.
- `findCity(citySlug, state)` — `{city, state, count, slug}` or `null`
  (ALL cities, counts merged across spelling variants).
- `findZip(zip)` — `{zip, state, count, slug}` or `null` (max-count state
  wins for multi-state ZIPs).
- `findCounty(countySlug, state)` — `{fips, fipsList, state, county,
  count, slug}` or `null`.
- `findProgram(programSlug, state)` / `findReligious(religiousSlug, state)`
  — the stats row or `null`.

Depth data (v3 — see "Depth data" above; all server-side `fs` reads,
same caching pattern as the other loaders):

- `getDepth(slug)` — the depth record
  `{s, lat?, lng?, fte?, ratio?, grades?, frl?}` for a full slug, or
  `null` when the slug is malformed, has no depth-index entry, or the
  shard is unreadable. The state in the slug picks the per-state depth
  index, so exactly one `D-<n>.json` shard is touched.
- `getAreaStats(state)` — `{state, total, cities, counties}` for a
  state code (case-insensitive), or `null` for an unknown state or an
  unreadable area file. `total` / each city / each county is
  `{n, nPss, nCcd, nHs, medPrek, medTotal, medRatio, medSlots}`
  (medians `null` when the area has no school with that value).

Param parsing:

- `parsePreschoolParam(param)` — validates shape
  `<name>-<city>-<xx>-<id>` where the id is an 8-char ppin, a 12-digit
  NCES ID, or `hs` + 8 hex chars, **and** the slug exists in the per-state
  index; returns the slug or `null`.
- `parseCityParam(param)` — `/cities/chicago-il` →
  `{citySlug: "chicago", state: "IL"}` or `null` (shape only; use
  `findCity()` to check the city exists).
- `parseZipParam(param)` — `/zips/60601` → `{zip: "60601"}` or `null`.
- `parseCountyParam(param)` — `/counties/los-angeles-county-ca` →
  `{countySlug: "los-angeles-county", state: "CA"}` or `null`.
- `parseProgramParam(param)` — `/programs/montessori-tx` →
  `{programSlug: "montessori", state: "TX"}` or `null`.
- `parseReligiousParam(param)` — `/religious/roman-catholic-tx` →
  `{religiousSlug: "roman-catholic", state: "TX"}` or `null`.

## Page copy rules (v2)

- School pages show the correct kind label and citation per source:
  PSS "Private school with a pre-K program" / NCES PSS; CCD e.g.
  "Regular public school with a pre-K program" / NCES CCD (pre-K-only CCD
  = "Pre-K-only public school"); HS "Head Start center" / "Early Head
  Start center" by program / HHS ACF.
- Head Start pages say **"Funded slots: N"** (never "pre-K pupils"),
  show ages as **"Ages served (by program type): X"**, hide the total-pupils
  row (`total` is null), and show the grantee when present.
- Never show fields a source lacks: no religious row for CCD/HS, no
  tuition / curriculum / ratings / reviews anywhere, ever. Hours,
  capacity and a website are shown ONLY for the 998 schools with a
  matched VT/TX/PA license record (v4, from the registry — see
  "Licensing pilot"), and the Honest note + tuition/hours FAQ say so
  conditionally. (School websites exist in the CCD
  source file but are not displayed on any page.)
- List-page tables use the column heading "Pre-K pupils / slots" when
  Head Start schools can appear; PSS-only pages (program, religious) use
  "Pre-K pupils".
- Home title: "My Preschool Fair — 55,327 Preschools & Pre-K Programs
  Across the US". Titles/descriptions stay domain-free (domain only in
  canonical / og:url).

## Caveats for the site-build worker

- **Three sources now.** PSS covers private schools only; CCD covers
  public schools with pre-K; HS covers Head Start centers. Page copy must
  say which sources a page covers — "private schools only" is wrong for
  the directory as a whole (it is still right for program/religious pages).
- **2023-24 is the latest NCES survey** (biennial; next release spring
  2027). Head Start data is December 2026, refreshed daily.
  Some schools may have closed since; cite the data date (`DATA_DATES`).
- **No tuition, hours, curriculum or capacity fields** in any
  survey source — never invent them. (CCD websites exist in the source
  file — see the Sources caveats above — but are not displayed.)
  Hours / capacity / website now appear for 998 schools only, from
  the VT/TX/PA licensing registries (v4) — see "Licensing pilot".
- `address` is stored UPPER CASE as in NCES; title-case at render time if
  the design wants it.
- v1 verification script `scripts/verify_preschool_data.mjs` is superseded
  by `scripts/verify_merged_data.mjs` (it checks the old single-index
  layout and will fail on v2 data — do not run it).
