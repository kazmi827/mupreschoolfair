// District hub data access — file-based, zero DB queries, no network
// calls. Mirrors the lib/preschools.js caching pattern.
//
// Data (built 2 Dec 2026, scripts/build_district_data.py): 9,816 CCD
// school districts from the NCES CCD 2023-24 directory file (029),
// joined to the 29,405 CCD schools in the merged shards on the
// 12-digit NCES ID. Join rate 100%, LEA_NAME non-empty 100%.
// CCD-ONLY: PSS and Head Start schools have no district field, so
// district pages list public schools with a pre-K program only.
//
// Files under lib/preschools-data/districts/:
//   district-stats-<ST>.json   one compact row per district in the
//     state: {"s": slug, "n": LEA_NAME (original case -- title-case
//     at render), "l": LEAID (7-digit string), "c": school count,
//     "p": total pre-K pupils, "t": [[programType, count], ...],
//     "f": "DS-<n>.json"} (shard file holding the school list).
//     States whose stats exceed 90,000 bytes are split into
//     district-stats-<ST>-1.json, -2.json, ... (IL, TX).
//   DS-<n>.json   greedy-packed (each <= 90,000 bytes):
//     {"<district-slug>": [[schoolSlug, name, city, prek, total,
//                           programType], ...]}  schools sorted by
//     pre-K enrollment desc, then name asc.
// See docs/DATA_CONTRACT.md for the site-wide slug/title-case rules.
import fs from "fs";
import path from "path";

import { STATE_CODES, STATE_NAMES, formatNumber, pickTitle, pluralize, slugify, titleCase } from "./preschools.js";

const DISTRICTS_DIR = path.join(
  process.cwd(),
  "lib",
  "preschools-data",
  "districts"
);

// Module-level caches: stats and shards are read once per server
// process and reused across requests.
let districtStatsCache = {}; // state code -> array of district objects
let districtShardCache = {}; // shard file name -> { slug: school rows }

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function expandDistrictRow(row, state) {
  return {
    slug: row.s,
    name: row.n,
    leaid: row.l,
    state,
    count: row.c,
    prek: row.p,
    types: Array.isArray(row.t) ? row.t : [],
    shard: row.f,
  };
}

// Per-state district stats, expanded to named fields. A state with a
// single stats file loads it; a split state (IL, TX) loads
// district-stats-<ST>-1.json, -2.json, ... until one is missing.
// Rows arrive count desc within each file (build order).
function loadDistrictStats(state) {
  const st = String(state || "").toUpperCase();
  if (districtStatsCache[st]) return districtStatsCache[st];
  let rows = readJsonSafe(path.join(DISTRICTS_DIR, `district-stats-${st}.json`));
  if (!Array.isArray(rows)) {
    rows = [];
    for (let i = 1; ; i += 1) {
      const chunk = readJsonSafe(
        path.join(DISTRICTS_DIR, `district-stats-${st}-${i}.json`)
      );
      if (!Array.isArray(chunk)) break;
      rows.push(...chunk);
    }
  }
  const out = rows.map((r) => expandDistrictRow(r, st));
  districtStatsCache[st] = out;
  return out;
}

function loadDistrictShard(file) {
  if (districtShardCache[file]) return districtShardCache[file];
  const doc = readJsonSafe(path.join(DISTRICTS_DIR, file));
  districtShardCache[file] = doc && typeof doc === "object" ? doc : {};
  return districtShardCache[file];
}

function sortDistricts(a, b) {
  return (
    b.count - a.count ||
    a.state.localeCompare(b.state) ||
    a.name.localeCompare(b.name)
  );
}

// ---- URLs ----

// /districts/chicago-public-schools-dist-299-il-1709930
export function districtUrl(district) {
  const slug = typeof district === "string" ? district : district.slug;
  return `/districts/${slug}`;
}

// Slug for a district: slugify(LEA_NAME) + "-" + state + "-" + LEAID.
// The LEAID suffix guarantees uniqueness (9,816 / 9,816 unique).
export function districtSlug(name, state, leaid) {
  return `${slugify(name)}-${String(state).toLowerCase()}-${String(leaid)}`;
}

export function districtDisplay(district) {
  const name = typeof district === "string" ? district : district.name;
  const st =
    typeof district === "string" ? "" : String(district.state || "").toUpperCase();
  // titleCase mangles the abbreviations NCES reports: "ISD" -> "Isd" and
  // "DIST"/"DIST." -> "Dist"/"Dist.". Restore them so display names read
  // as proper district identifiers ("Houston ISD", "District 299").
  const fixed = titleCase(name)
    .replace(/\bIsd\b/g, "ISD")
    .replace(/\bDist\b\.?/g, "District");
  return st ? `${fixed}, ${st}` : fixed;
}

// Ordered title candidates for a district. The name part never carries
// a trailing "School District" — the display already says ISD/District
// (or the "Pre-K Programs in" prefix supplies the context) — because
// that suffix was what got word-boundary-cut on long names. The school
// count is kept ahead of the brand and ahead of the long prefix.
function districtTitleCandidates(display, count) {
  const schools = pluralize(count, "School");
  const n = formatNumber(count);
  return [
    `Pre-K Programs in ${display} — ${n} ${schools} | My Preschool Fair`,
    `Pre-K Programs in ${display} — ${n} ${schools}`,
    `Pre-K in ${display} — ${n} ${schools}`,
    `${display} — ${n} ${schools}`,
    `Pre-K Programs in ${display}`,
    `${display}`,
  ];
}

// Base titles for every district (stats only — no shard reads), grouped
// by title. Same-name districts in one state (same display name, different
// LEAID) are the only collisions.
let districtBaseTitlesCache = null;

function districtBaseTitles() {
  if (districtBaseTitlesCache) return districtBaseTitlesCache;
  const map = new Map();
  for (const d of getAllDistricts(1)) {
    const t = pickTitle(districtTitleCandidates(districtDisplay(d), d.count));
    if (!map.has(t)) map.set(t, []);
    map.get(t).push(d.slug);
  }
  districtBaseTitlesCache = map;
  return map;
}

// The final title for a district. Colliding same-name districts get a
// differentiator: first the district's top city (most schools), else the
// LEAID — which is unique, so the fallback always resolves the collision.
export function buildDistrictTitle(d) {
  const display = districtDisplay(d);
  const base = pickTitle(districtTitleCandidates(display, d.count));
  const group = districtBaseTitles().get(base) || [];
  if (group.length <= 1) return base;
  const cities = getDistrictCities(d);
  const topCity = cities.length ? titleCase(cities[0].city) : "";
  const diffs = [];
  if (topCity) diffs.push(topCity);
  diffs.push(`District ${d.leaid}`);
  for (const diff of diffs) {
    const withDiff = pickTitle(
      districtTitleCandidates(`${display} (${diff})`, d.count)
    );
    let clash = false;
    for (const slug of group) {
      if (slug === d.slug) continue;
      const other = findDistrict(slug);
      if (!other) continue;
      const oCities = getDistrictCities(other);
      const oTop = oCities.length ? titleCase(oCities[0].city) : "";
      const oDiff =
        diff === topCity ? oTop || `District ${other.leaid}` : `District ${other.leaid}`;
      const oTitle = pickTitle(
        districtTitleCandidates(`${districtDisplay(other)} (${oDiff})`, other.count)
      );
      if (oTitle === withDiff) {
        clash = true;
        break;
      }
    }
    if (!clash) return withDiff;
  }
  return pickTitle(
    districtTitleCandidates(`${display} (District ${d.leaid})`, d.count)
  );
}

// ---- Lookups ----

// All districts with >= minCount schools (default 1: every district),
// count desc. [{ slug, name, leaid, state, count, prek, types, shard }]
export function getAllDistricts(minCount = 1) {
  const all = [];
  for (const st of STATE_CODES) all.push(...loadDistrictStats(st));
  return all.filter((d) => d.count >= minCount).sort(sortDistricts);
}

// Districts in one state, count desc. [] for an unknown state code.
export function getDistrictsByState(state, minCount = 1) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st]) return [];
  return loadDistrictStats(st)
    .filter((d) => d.count >= minCount)
    .sort(sortDistricts);
}

// The district for a full slug, or null when malformed or unknown.
// The state code in the slug picks the per-state stats file.
export function findDistrict(slug) {
  const parsed = parseDistrictParam(slug);
  if (!parsed) return null;
  const rows = loadDistrictStats(parsed.state);
  return rows.find((d) => d.slug === parsed.slug) || null;
}

// The district's pre-K schools, by pre-K enrollment desc, then name
// asc (build order). Each entry:
//   { slug, name, city, state, prek, total, programType }
// Returns [] when the district or its shard is unknown.
export function getDistrictSchools(district) {
  const d = typeof district === "string" ? findDistrict(district) : district;
  if (!d || !d.shard) return [];
  const rows = loadDistrictShard(d.shard)[d.slug];
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => ({
    slug: r[0],
    name: r[1],
    city: r[2],
    state: d.state,
    prek: r[3],
    total: r[4] === undefined ? null : r[4],
    programType: r[5] || "",
  }));
}

// Distinct cities (with counts) covered by a district's schools,
// count desc. Used for the city-hub links on a district page.
export function getDistrictCities(district) {
  const schools = getDistrictSchools(district);
  const byCity = {};
  for (const s of schools) {
    const key = `${s.city}||${s.state}`;
    if (!byCity[key]) byCity[key] = { city: s.city, state: s.state, count: 0 };
    byCity[key].count += 1;
  }
  return Object.values(byCity).sort(
    (a, b) => b.count - a.count || a.city.localeCompare(b.city)
  );
}

// ---- URL param parsing ----

// Parse /districts/chicago-public-schools-dist-299-il-1709930 ->
// { slug, nameSlug, state: "IL", leaid: "1709930" }.
// Shape only -- use findDistrict() to check the district exists.
export function parseDistrictParam(param) {
  if (!param) return null;
  const slug = String(param).toLowerCase();
  const m = slug.match(/^(.+)-([a-z]{2})-(\d{7})$/);
  if (!m) return null;
  return { slug, nameSlug: m[1], state: m[2].toUpperCase(), leaid: m[3] };
}
