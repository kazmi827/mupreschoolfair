# Licensing Enrichment Pilot — Match Report (VT + TX + PA)

**Built:** 2 December 2026. **Sources:** official Socrata open-data APIs,
downloaded 2026-12-02 (see `scripts/download_licensing.py`).
**Scope:** enrichment of EXISTING school pages only — no new school pages
were created from licensing data, and no URL changed.

## Headline match rates (measured, not estimated)

| State | Registry rows (gross) | Eligible rows* | Matched schools | Match rate of eligible registry rows | Match rate of schools in state |
|---|---|---|---|---|---|
| VT | 1,061 | 1,053 | **67** | **6.4%** | **25.1%** (67 / 267) |
| TX | 14,957 | 14,237 | **670** | **4.7%** | **11.1%** (670 / 6,063) |
| PA | 7,513 | 6,518 | **261** | **4.0%** | **15.2%** (261 / 1,714) |
| **Total** | **23,531** | **21,808** | **998** | **4.6%** | **12.4%** (998 / 8,044) |

\* Eligible = child-care rows with a usable street address + ZIP.
Excluded before matching: TX 644 residential/placing operations
(General Residential Operation 436 + Child Placing Agency 241) and 35
inactive rows (`operation_status = N`); PA 933 "Other" provider rows;
plus 8 VT / 41 TX / 62 PA rows with no usable street number or ZIP
(PO boxes etc.). TX eligible child-care active rows = 14,278, exactly
the verified headline count from the Wave-2 research.

**Why the rates are low — and expected.** The registries are a
different population from the directory: most licensed providers are
family child-care homes (TX 31%, PA 21%) that NCES/Head Start never
cover, and most public-school pre-K sites are exempt from child-care
licensing. TX matched only 9 CCD schools out of 4,170 — public schools
almost never appear in the registry. By source: TX PSS 365 / HS 296 /
CCD 9; PA PSS 168 / HS 93 / CCD 0; VT CCD 46 / PSS 8 / HS 13.
(VT's CCD-heavy mix is real: many Vermont public schools run a
licensed pre-K program at the school address.)

## Match rule (fuzzy only — no registry carries an NCES ID)

Implemented in `scripts/match_licensing.py`. Normalisation: lowercase,
punctuation stripped, street suffixes canonicalised (Street→St,
Avenue→Ave…), unit designators dropped (`Apt 307`), legal suffixes
(LLC/Inc) dropped from names, TX combined address field split at the
city name, ZIPs reduced to 5 digits.

A pair is ACCEPTED only when **all** of these hold:

1. ZIP5 equal, city (slugified) equal, street number equal, and
   street-name token overlap ≥ 0.8 of the shorter token set; **and**
2. name agreement — Tier A: normalised-name similarity ≥ 0.85, or
   Tier B: ≥ 0.70 **with an exact phone match** (phone as tie-breaker).

A pair is REJECTED when both phones are present and differ — unless
name + address are exactly equal after normalisation (81 of 998
accepted matches fall in this bucket: same site, phone changed or
stale between the 2023–24 NCES survey and the December 2026 registry).

One-to-one: a registry row matches at most one school and vice versa;
highest score wins. Near-ties (another candidate within 0.05) are
HELD for manual review, never attached: **35 held** (VT 3, TX 13,
PA 19), listed in `data/licensing/ambiguous_<st>.json`. Typical held
case: one school address hosts two registry rows (e.g. an afterschool
program + an early-childhood program at the same elementary school),
or two co-located schools claim one registry row.

Name similarity is the max of difflib ratio, token Jaccard, and
distinctive-token overlap (generic words like "child care",
"preschool", "learning center" ignored). 152 of 998 matches rest on
the distinctive-token leg — one name is a shorter form of the other
(e.g. school "Browning" ↔ registry "Browning Head Start Center",
school "Economy" ↔ "ECONOMY ELEMENTARY SCHOOL"). Every one of those
still has exact street-number + street-name + ZIP + city agreement;
they were spot-checked, not assumed.

## Spot-checks (values copied from the registry row)

**Chained brands — the highest false-match risk.** 83 chained-brand
matches checked individually (TX 52, PA 31, VT 0): Primrose (TX 40),
Kiddie Academy, Goddard, KinderCare, Bright Horizons, The Learning
Experience, Children of America, YMCA. **All 83 show exact street
number + street name + ZIP + city agreement**, and in 77 of 83 the
phone also matches exactly. The 6 phone-differing cases are exact
name + exact address (e.g. Primrose School of West Allen, Allen TX:
106 Tatum Dr, 75013 — same site, phone changed). No false match found;
no chained-brand match was attached on name alone.

**Per-state examples (school → registry row):**

- TX — Primrose School of Shady Hollow, Austin (slug
  `primrose-school-of-shady-hollow-austin-tx-a1303458`): operation
  #1715961, Licensed Center, capacity 210, hours 7:00 AM–6:00 PM
  Mon–Fri, website primroseshadyhollow.com, subsidy Y, deficiencies
  High 3 / Medium-High 1, 15 inspections.
- TX — A Habitat for Learning, Abilene: operation #877885, capacity
  163, hours 6:30 AM–6:00 PM, subsidy Y, deficiencies High 1 /
  Medium-High 8 / Medium 1 / Medium-Low 1, 11 inspections, phone
  matches exactly (3256922481).
- PA — KinderCare Learning Center, Camp Hill: license CER-00251529,
  capacity 90, Keystone STARS STAR 4 - ACC, issued 2026-02-06,
  expires 2027-02-06, subsidy Yes.
- PA — Datzyk Montessori School, Allentown: license CER-00251966,
  capacity 40, STAR 1, subsidy No, email lturrisi@datzyk.org.
- VT — Fisher School, Arlington: license 38469, capacity 45
  (preschool 45), STARS 5 Star, hours 8:00 AM–3:00 PM, schedule
  "School Year Only", Prequalified PreK Program — Public School.
  (Registry name is "Fisher Elementary Pre-K Program" — same
  address, 504 East Arlington Road.)

Programmatic spot-checks: `scripts/validate_licensing.py` re-derives
6 records (2 per state) from the raw registry rows and compares
license number, capacity and star level — all OK.

## What is surfaced per matched school

Only fields the registry actually reports for that school. Coverage
among matched schools:

- TX (670): hours 670 (100%), website 472, email 477, subsidy
  listed 670 (Y 136 / N 534), deficiencies cited 594, inspections
  670. Corrective/adverse action and temporary closure: 0 flagged
  among matched schools (field shown only when the state flags "Y").
- PA (261): STARS — STAR 1: 99, STAR 4: 82, STAR 4-ACC: 48, STAR 2:
  16, STAR 3: 13, STAR 3-ACC: 1, no level: 2. Subsidy Y 204 / N 57.
  Negative sanctions: 0 among matched.
- VT (67): STARS — 5 Star: 42, 4 Star: 18, 1 Star: 5, 3 Star: 2.
  Hours 63, pre-K prequalified flag 55, reported vacancies 18,
  accreditation 0 among matched (only 9 rows statewide carry it).

**Fees:** no registry publishes tuition or fees — verified by column
scan of all three datasets (no fee/tuition/rate/cost/price column in
VT, TX or PA). The VT "monthly fee" fields mentioned in the brief do
not exist in the actual `ctdw-tmfz` columns. No fee is shown anywhere.

**Presentation rules in the component** (`site/components/LicenseSection.js`):
TX deficiency counts are shown exactly as the state publishes them
(counts + the state's own risk words) with a link to the state's
inspection history — no safety score, grade or ranking is computed.
PA STAR 1 is labelled "participating in Keystone STARS", never a
quality judgement; no star level means "not rated", never zero.
"Licensed" is never presented as an endorsement ("safe"/"trusted"/
"approved" wording is not used).

## Files produced

- `scripts/download_licensing.py` — Socrata downloads (raw JSON kept
  under `data/licensing/`, never committed into `site/`).
- `scripts/match_licensing.py` — fuzzy match + per-state stats.
- `scripts/build_licensing_shards.py` — shard builder.
- `scripts/validate_licensing.py` — shard/index/field/spot-check
  validator (all checks pass).
- `data/licensing/{vt,tx,pa}_raw.json`, `matches_<st>.json`,
  `ambiguous_<st>.json`, `match_stats.json`, `download_log.json`.
- `site/lib/preschools-data/licensing/L-1.json` … `L-4.json`
  (998 records, largest 89,888 bytes, cap 90,000) and
  `site/lib/preschools-data/licensing-index-{VT,TX,PA}.json`.
- `site/lib/licensing.js` — `getLicensing(slug)` loader (lazy,
  never throws; returns null for unmatched schools) +
  `licensingRecordUrl()` / `licensingInspectionsUrl()` +
  `LICENSING_SOURCES`.
- `site/components/LicenseSection.js` — renders the section, or
  nothing when there is no verified match.

## Refresh

Re-run `download_licensing.py` → `match_licensing.py` →
`build_licensing_shards.py` → `validate_licensing.py` monthly
(Socrata states; VT updates monthly, TX/PA live/daily). Every record
carries `asOf: "2026-12-02"` and the section shows the download date
plus a "verify on the state record" link, because licenses lapse.

## Caveats for the integrator

- The TX per-record link uses the Socrata `operation_id` in the
  official Search Texas Child Care URL pattern
  (`childcare.hhs.texas.gov/Public/OperationDetails?operationId=…`),
  confirmed against the matched Primrose Shady Hollow record
  (operationId 1368468). The portal is a JavaScript app, so a text
  fetch only shows its loading screen — confirm in a live browser.
  PA/VT link to the open-data dataset page (no per-record deep link
  verified for COMPASS or BFIS).
- `page.js`'s "Honest note" currently says hours, capacity and a
  website "are not in the survey data and are never shown here".
  That stays true for the 54,329 unenriched schools, but the 998
  enriched schools now show registry hours/capacity/website in the
  license section — the note should be conditioned once the section
  is wired in (suggested wording in the integration spec).
