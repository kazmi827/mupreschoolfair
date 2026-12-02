// Preschool data access + SEO helpers — file-based, zero DB queries,
// no network calls. Mirrors lib/carriers.js patterns from the trucking
// site (seoTitle, pageMeta, JSON-LD nodes, slugify/titleCase) and the
// module-level caching pattern of lib/guides.js.
//
// Data (merged 2 Dec 2026, scripts/merge_sources_50k.py): 55,327 schools
// from three national sources — NCES PSS 2023-24 private schools
// (12,882), NCES CCD 2023-24 public schools with pre-K (29,405),
// Head Start / Early Head Start centers, HHS ACF Dec 2026 (13,040).
// Shards live in lib/preschools-data/P-<n>.json (JSON arrays of school
// objects, each file <= 90,000 bytes); per-state indexes
// lib/preschools-data/index-<ST>.json map slug -> shard file;
// aggregates.json holds national/state totals; per-state
// city-stats-<ST>.json / zip-stats-<ST>.json, county-stats.json,
// program-stats.json and religious-stats.json hold hub stats.
// See docs/DATA_CONTRACT.md (v2).
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com";

// Data provenance — real refresh dates, shown on every page (E-E-A-T /
// citability). PSS and CCD are biennial; 2023-24 is the latest survey.
// Head Start data refreshes daily.
export const DATA_DATES = {
  nces: "2023–24 school year",
  ncesShort: "2023–24",
  ccd: "2023–24 school year",
  hs: "December 2026 (refreshed daily)",
};

// Full state names for state-page headings. 51 jurisdictions:
// 50 states + District of Columbia.
export const STATE_NAMES = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
};

export const STATE_CODES = Object.keys(STATE_NAMES);

// Source labels / citations, per record src ("pss" | "ccd" | "hs").
// Head Start "prek" is funded slots, never pupils.
export const SOURCE_INFO = {
  pss: {
    label: "Private school",
    citation:
      "National Center for Education Statistics, Private School Universe Survey (2023–24 school year)",
    date: "2023–24 school year",
  },
  ccd: {
    label: "Public school",
    citation:
      "National Center for Education Statistics, Common Core of Data (2023–24 school year)",
    date: "2023–24 school year",
  },
  hs: {
    label: "Head Start center",
    citation:
      "U.S. Department of Health and Human Services, Administration for Children and Families, Office of Head Start (December 2026, refreshed daily)",
    date: "December 2026 (refreshed daily)",
  },
};

// Module-level caches: indexes, aggregates, stats and shards are read
// once per server process and reused across requests.
let stateIndexCache = {}; // state code -> { slug: "P-<n>.json" }
let shardCache = {}; // shard file name -> array of school objects
let aggregatesCache = null; // parsed aggregates.json
let allSchoolsCache = null; // every school, in shard order (state, city, name)
let cityStatsCache = {}; // state code -> city-stats array
let zipStatsCache = {}; // state code -> zip-stats array
let countyStatsCache = null;
let programStatsCache = null;
let religiousStatsCache = null;

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function loadStateIndex(state) {
  const st = String(state || "").toUpperCase();
  if (stateIndexCache[st]) return stateIndexCache[st];
  const map = readJsonSafe(path.join(DATA_DIR, `index-${st}.json`));
  stateIndexCache[st] = map && typeof map === "object" ? map : {};
  return stateIndexCache[st];
}

// All per-state indexes merged (used by getAllSlugs / search).
function loadAllIndexes() {
  const merged = {};
  for (const st of STATE_CODES) {
    Object.assign(merged, loadStateIndex(st));
  }
  return merged;
}

export function loadAggregates() {
  if (aggregatesCache) return aggregatesCache;
  const agg = readJsonSafe(path.join(DATA_DIR, "aggregates.json"));
  aggregatesCache = agg && typeof agg === "object" ? agg : null;
  return aggregatesCache;
}

export function getAggregates() {
  return loadAggregates();
}

function loadShard(file) {
  if (shardCache[file]) return shardCache[file];
  const rows = readJsonSafe(path.join(DATA_DIR, file));
  shardCache[file] = Array.isArray(rows) ? rows : [];
  return shardCache[file];
}

// All 55,327 schools, loaded once (all 310 shards).
// Used by the by-state / by-city / by-ZIP / by-county list helpers;
// single-school lookups use getPreschool() instead so they only touch
// one shard.
function loadAllSchools() {
  if (allSchoolsCache) return allSchoolsCache;
  const files = [
    ...new Set(Object.values(loadAllIndexes())),
  ].sort((a, b) => Number(a.slice(2, -5)) - Number(b.slice(2, -5)));
  const all = [];
  for (const file of files) all.push(...loadShard(file));
  allSchoolsCache = all;
  return all;
}

function loadCityStats(state) {
  const st = String(state || "").toUpperCase();
  if (cityStatsCache[st]) return cityStatsCache[st];
  const rows = readJsonSafe(path.join(DATA_DIR, `city-stats-${st}.json`));
  cityStatsCache[st] = Array.isArray(rows) ? rows : [];
  return cityStatsCache[st];
}

function loadZipStats(state) {
  const st = String(state || "").toUpperCase();
  if (zipStatsCache[st]) return zipStatsCache[st];
  const rows = readJsonSafe(path.join(DATA_DIR, `zip-stats-${st}.json`));
  zipStatsCache[st] = Array.isArray(rows) ? rows : [];
  return zipStatsCache[st];
}

function loadCountyStats() {
  if (countyStatsCache) return countyStatsCache;
  const rows = readJsonSafe(path.join(DATA_DIR, "county-stats.json"));
  countyStatsCache = Array.isArray(rows) ? rows : [];
  return countyStatsCache;
}

function loadProgramStats() {
  if (programStatsCache) return programStatsCache;
  const rows = readJsonSafe(path.join(DATA_DIR, "program-stats.json"));
  programStatsCache = Array.isArray(rows) ? rows : [];
  return programStatsCache;
}

function loadReligiousStats() {
  if (religiousStatsCache) return religiousStatsCache;
  const rows = readJsonSafe(path.join(DATA_DIR, "religious-stats.json"));
  religiousStatsCache = Array.isArray(rows) ? rows : [];
  return religiousStatsCache;
}

function sortByPrek(a, b) {
  return (b.prek || 0) - (a.prek || 0) || a.name.localeCompare(b.name);
}

// Lowercase, replace [^a-z0-9]+ with "-", strip edge dashes.
export function slugify(name) {
  return (name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Lowercase, then capitalise the first letter of each word. A word
// starts after a space, hyphen, slash or opening paren — NOT after an
// apostrophe, so "Luke's" stays "Luke's" (not "Luke'S"). "ST" -> "St".
export function titleCase(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/(^|[\s\-/(])(\w)/g, (_, sep, c) => sep + c.toUpperCase());
}

export function formatNumber(n) {
  if (n === null || n === undefined || n === "") return "—";
  return Number(n).toLocaleString("en-US");
}

// US phone numbers from the registry record: 10 digits -> (xxx) xxx-xxxx.
// Anything else (short numbers, non-US) is left exactly as-is; "" stays "".
export function formatPhone(raw) {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return String(raw);
}

// Build a page title that never cuts a word mid-name and never uses an
// ellipsis. The name always appears in full where it fits; when the full
// title would run past ~65 chars, shorten by dropping suffix segments
// from the END first — the brand segment goes first, so the leading
// segments (city, and the numeric count — the only differentiator between
// same-name schools) survive as long as possible. Only as a last resort
// (a name alone longer than the limit) cut at a word boundary, with no
// ellipsis added.
export function seoTitle(name, suffix, maxLen = 65) {
  const full = `${name} ${suffix}`;
  if (full.length <= maxLen) return full;
  const segments = String(suffix).split(" | ");
  // Drop trailing segments first (brand, then count, ...), keeping the
  // leading segments as long as possible.
  for (let k = segments.length - 1; k >= 1; k -= 1) {
    const kept = `${name} ${segments.slice(0, k).join(" | ")}`;
    if (kept.length <= maxLen) return kept;
  }
  // Keep only the brand segment.
  if (segments.length > 1) {
    const branded = `${name} | ${segments[segments.length - 1]}`;
    if (branded.length <= maxLen) return branded;
  }
  // Name alone.
  if (name.length <= maxLen) return name;
  // Last resort: cut at a word boundary, no ellipsis.
  const cut = name.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

// Pick the first candidate title that fits in maxLen (ordered most to
// least informative); only as a last resort cut the shortest candidate
// at a word boundary, never mid-word, never with an ellipsis.
export function pickTitle(candidates, maxLen = 65) {
  for (const c of candidates) {
    if (c.length <= maxLen) return c;
  }
  const shortest = [...candidates].sort((a, b) => a.length - b.length)[0] || "";
  if (shortest.length <= maxLen) return shortest;
  const cut = shortest.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd();
}

// Singular/plural for counts in titles and descriptions: "1 School",
// "2 Schools", "1 public school". Default plural is singular + "s".
export function pluralize(n, singular, plural = `${singular}s`) {
  return Number(n) === 1 ? singular : plural;
}

export function countPhrase(n, singular, plural) {
  return `${formatNumber(n)} ${pluralize(n, singular, plural)}`;
}

// Title-case count phrase for a school's pre-K number. Head Start prek
// is funded slots, never pupils. 0 -> "No ..." phrasing (never
// "0 Pre-K Pupils"), 1 -> singular.
export function prekCountPhrase(s) {
  const n = s.prek || 0;
  if (s.src === "hs") {
    if (n === 0) return "No funded slots";
    if (n === 1) return "1 Funded Slot";
    return `${formatNumber(n)} Funded Slots`;
  }
  if (n === 0) return "No pre-K pupils";
  if (n === 1) return "1 Pre-K Pupil";
  return `${formatNumber(n)} Pre-K Pupils`;
}

// Sentence-case count phrase for descriptions ("has 1 pre-K pupil",
// "with no funded slots").
export function prekCountSentence(s) {
  const n = s.prek || 0;
  if (s.src === "hs") {
    if (n === 0) return "no funded slots";
    if (n === 1) return "1 funded slot";
    return `${formatNumber(n)} funded slots`;
  }
  if (n === 0) return "no pre-K pupils";
  if (n === 1) return "1 pre-K pupil";
  return `${formatNumber(n)} pre-K pupils`;
}

// Truncate a meta description to <= maxLen chars, never mid-word and
// never mid-sentence when a clean cut is available: prefer the last
// complete sentence (when it leaves a useful length), else the last
// word boundary before the cap, with trailing commas/colons/dashes
// trimmed (a trailing period is a complete sentence — keep it).
export function seoDescription(text, maxLen = 160) {
  const s = String(text || "").trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  // Complete sentence ending exactly at the cap.
  if (/[.!?]$/.test(cut)) return cut;
  // Last complete sentence inside the cap, when it leaves >= 80 chars.
  const sentEnd = Math.max(
    cut.lastIndexOf(". "),
    cut.lastIndexOf("! "),
    cut.lastIndexOf("? ")
  );
  if (sentEnd >= 80) return cut.slice(0, sentEnd + 1);
  // Last word boundary before the cap.
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > 20) {
    return cut.slice(0, lastSpace).replace(/[,;:\-–—]+$/, "").trimEnd();
  }
  return cut.replace(/[,;:\-–—]+$/, "").trimEnd();
}

// ---- School titles (with ZIP tie-breaker for residual collisions) ----
// The base title keeps city + pre-K count (brand dropped first — see
// seoTitle). Same-name schools in the same city with the same count
// still collide (e.g. two Head Start centers); those get the ZIP code
// added to the title. The collision set is computed once per server
// process from the full school list.
function schoolBaseTitle(s) {
  return seoTitle(
    s.name,
    `— ${cityDisplay(s.city, s.state)} | ${prekCountPhrase(s)} | My Preschool Fair`
  );
}

let schoolTitleGroupsCache = null;

// Base titles grouped by title (computed once per server process from
// the full school list). Groups with >1 member are genuine collisions:
// same name + city + pre-K count.
function getSchoolTitleGroups() {
  if (schoolTitleGroupsCache) return schoolTitleGroupsCache;
  const map = new Map();
  for (const s of loadAllSchools()) {
    const t = schoolBaseTitle(s);
    if (!map.has(t)) map.set(t, []);
    map.get(t).push(s);
  }
  schoolTitleGroupsCache = map;
  return map;
}

function schoolZipTitle(s) {
  return seoTitle(
    s.name,
    `— ${cityDisplay(s.city, s.state)} ${s.zip} | ${prekCountPhrase(s)} | My Preschool Fair`
  );
}

// Last-resort compact titles (only for colliding schools): the full name
// plus the pre-K count in parentheses. The city is one click away
// (breadcrumb / URL), and a unique honest title beats a duplicate one.
function schoolCompactTitle(s) {
  const n = s.prek || 0;
  if (s.src === "hs") {
    if (n === 0) return `${s.name} (No funded slots)`;
    if (n === 1) return `${s.name} (1 funded slot)`;
    return `${s.name} (${formatNumber(n)} funded slots)`;
  }
  if (n === 0) return `${s.name} (No pre-K pupils)`;
  if (n === 1) return `${s.name} (1 Pre-K pupil)`;
  return `${s.name} (${formatNumber(n)} Pre-K pupils)`;
}

// Same-count collisions that differ in total enrollment: add the total.
function schoolCompactTotalTitle(s) {
  if (s.src === "hs" || s.total == null) return null;
  const n = s.prek || 0;
  const count =
    n === 0
      ? "No pre-K pupils"
      : n === 1
        ? "1 Pre-K pupil"
        : `${formatNumber(n)} Pre-K pupils`;
  return `${s.name} (${count}, ${formatNumber(s.total)} total)`;
}

// Same-count collisions that differ only in street address.
function schoolStreetTitle(s) {
  const street = titleCase(s.address || "");
  if (!street) return null;
  return `${s.name} — ${cityDisplay(s.city, s.state)} | ${prekCountPhrase(s)} | ${street}`;
}

function titlesUnique(titles) {
  return (
    titles.every(Boolean) &&
    new Set(titles).size === titles.length &&
    titles.every((t) => t.length <= 65)
  );
}

export function schoolTitle(s) {
  const base = schoolBaseTitle(s);
  const group = getSchoolTitleGroups().get(base) || [];
  if (group.length <= 1) return base;
  // Try each tie-breaker in order; use the first one that makes every
  // member of the collision group unique within 65 chars.
  const variants = [
    schoolZipTitle,
    schoolCompactTitle,
    schoolCompactTotalTitle,
    schoolStreetTitle,
  ];
  for (const make of variants) {
    const titles = group.map(make);
    if (titlesUnique(titles)) return make(s);
  }
  // No honest differentiator fits in 65 chars — usually duplicate source
  // records for the same physical school, identical on every displayed
  // field (only the internal survey ID differs). Keep the ZIP title and
  // report the residual rather than inventing a differentiator.
  return schoolZipTitle(s);
}

// Metadata shared by every page: the canonical URL (the page's own path
// on https://mypreschoolfair.com — no trailing slash, no query strings,
// www 308-redirects to the apex) plus matching Open Graph URL and the
// shared brand social image. The canonical and og:url are the ONLY places
// the full domain belongs — titles and descriptions must never contain
// it. metadataBase is set in app/layout.js and resolves these relative
// paths to absolute URLs.
export function pageMeta(path, { title, description } = {}) {
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    openGraph: {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      url: path,
      type: "website",
    },
  };
}

// One @graph JSON-LD block per page (schema.org): nodes reference each
// other by @id instead of floating as disconnected blocks. Only mark up
// what is visibly on the page. Never Review / AggregateRating /
// LocalBusiness for listed schools.
export function jsonLdGraph(nodes) {
  return { "@context": "https://schema.org", "@graph": nodes };
}

export function breadcrumbNodes(items, pagePath = "") {
  // items: [{ name, url }] — url is a site path, e.g. "/states/CA".
  // pagePath makes the @id unique per page (was the same site-wide @id).
  return {
    "@type": "BreadcrumbList",
    "@id": `${SITE_URL}${pagePath}#breadcrumbs`,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.url ? { item: `${SITE_URL}${it.url}` } : {}),
    })),
  };
}

export function faqPageNode(faqs, pagePath = "") {
  return {
    "@type": "FAQPage",
    "@id": `${SITE_URL}${pagePath}#faq`,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

// CollectionPage wrapping an ItemList of the real items shown on the
// page (schools, cities or states). Only mark up items that are
// visibly listed on the page.
export function collectionPageNode({ pagePath, name, description, itemList }) {
  return {
    "@type": "CollectionPage",
    "@id": `${SITE_URL}${pagePath}#collection`,
    url: `${SITE_URL}${pagePath}`,
    name,
    ...(description ? { description } : {}),
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: itemList,
  };
}

export function itemListNode({ id, name, items }) {
  return {
    "@type": "ItemList",
    "@id": id,
    name,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      ...(it.url ? { url: `${SITE_URL}${it.url}` } : {}),
      name: it.name,
    })),
  };
}

// ---- URLs ----

// /preschools/anchor-lutheran-school-anchorage-ak-02001352
export function preschoolUrl(s) {
  return `/preschools/${s.slug}`;
}

// /cities/chicago-il
export function cityUrl(city, state) {
  const c = typeof city === "string" ? city : city.city;
  const s = typeof state === "string" ? state : city.state;
  return `/cities/${slugify(c)}-${String(s).toLowerCase()}`;
}

export function cityDisplay(city, state) {
  const c = typeof city === "string" ? city : city.city;
  const s = typeof state === "string" ? state : city.state;
  return `${titleCase(c)}, ${String(s).toUpperCase()}`;
}

export function zipUrl(zip) {
  return `/zips/${String(zip)}`;
}

export function countyUrl(county, state) {
  const c = typeof county === "string" ? county : county.county;
  const s = typeof state === "string" ? state : county.state;
  return `/counties/${slugify(c)}-${String(s).toLowerCase()}`;
}

export function programUrl(program, state) {
  const p = typeof program === "string" ? program : program.program;
  const s = typeof state === "string" ? state : program.state;
  return `/programs/${slugify(p)}-${String(s).toLowerCase()}`;
}

export function religiousUrl(religious, state) {
  const r = typeof religious === "string" ? religious : religious.religious;
  const s = typeof state === "string" ? state : religious.state;
  return `/religious/${slugify(r)}-${String(s).toLowerCase()}`;
}

// ---- Lookups ----

// The school for a full slug, or null when the slug has no index entry
// or the shard is unreadable. The state code in the slug picks the
// per-state index, so exactly one shard file is touched.
export function getPreschool(slug) {
  if (!slug) return null;
  const m = String(slug)
    .toLowerCase()
    .match(/^(.+)-([a-z]{2})-(hs[0-9a-f]{8}|[0-9]{12}|[a-z0-9]{8})$/);
  if (!m) return null;
  const index = loadStateIndex(m[2].toUpperCase());
  const file = index[slug];
  if (!file) return null;
  const rows = loadShard(file);
  return rows.find((s) => s && s.slug === slug) || null;
}

// Every slug in the per-state indexes, sorted.
export function getAllSlugs() {
  return Object.keys(loadAllIndexes()).sort();
}

// Slugs for one source only ("pss" | "ccd" | "hs"), sorted.
// Used by the sitemap chunks preschools-0 / preschools-1 / preschools-2.
export function getSlugsBySource(src) {
  return loadAllSchools()
    .filter((s) => s.src === src)
    .map((s) => s.slug)
    .sort();
}

// Schools in a state, by pre-K enrollment desc, then name asc.
// Returns [] for an unknown state code.
export function getPreschoolsByState(state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st]) return [];
  return loadAllSchools()
    .filter((s) => s.state === st)
    .sort(sortByPrek)
    .slice(0, limit);
}

// Schools in a city, by pre-K enrollment desc, then name asc.
// `city` accepts a display name ("Chicago"), upper case ("CHICAGO")
// or a slug ("chicago"); matching is by slugify on both sides, so
// spelling variants that slugify identically (St Louis / St. Louis)
// are all included.
export function getPreschoolsByCity(city, state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st]) return [];
  const citySlug = slugify(city);
  if (!citySlug) return [];
  return loadAllSchools()
    .filter((s) => s.state === st && slugify(s.city) === citySlug)
    .sort(sortByPrek)
    .slice(0, limit);
}

// Schools in a ZIP code, by pre-K enrollment desc, then name asc.
export function getPreschoolsByZip(zip, limit = 50) {
  const z = String(zip || "").trim();
  if (!/^\d{5}$/.test(z)) return [];
  return loadAllSchools()
    .filter((s) => s.zip === z)
    .sort(sortByPrek)
    .slice(0, limit);
}

// Schools in a county (slugified county name + state), by pre-K
// enrollment desc, then name asc. Only schools with a known county
// (countyFips set) appear — CCD schools without a county are excluded
// here (they still have school / city / ZIP pages).
export function getPreschoolsByCounty(countySlug, state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st] || !countySlug) return [];
  const slug = `${slugify(countySlug)}-${st.toLowerCase()}`;
  return loadAllSchools()
    .filter(
      (s) =>
        s.state === st &&
        s.countyFips &&
        `${slugify(s.county)}-${st.toLowerCase()}` === slug
    )
    .sort(sortByPrek)
    .slice(0, limit);
}

// PSS-only schools of one program type in a state, by pre-K desc.
export function getPreschoolsByProgram(programSlug, state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st] || !programSlug) return [];
  return loadAllSchools()
    .filter(
      (s) =>
        s.src === "pss" &&
        s.state === st &&
        slugify(s.programType) === String(programSlug).toLowerCase()
    )
    .sort(sortByPrek)
    .slice(0, limit);
}

// PSS-only schools of one religious affiliation in a state, by pre-K desc.
export function getPreschoolsByReligious(religiousSlug, state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st] || !religiousSlug) return [];
  return loadAllSchools()
    .filter(
      (s) =>
        s.src === "pss" &&
        s.state === st &&
        slugify(s.religious) === String(religiousSlug).toLowerCase()
    )
    .sort(sortByPrek)
    .slice(0, limit);
}

// Per-state stats from aggregates.json: all 51 states, count desc.
// [{ state, name, count, pss, ccd, hs, prekPupils, topCities }]
export function getStateStats() {
  const agg = loadAggregates();
  return agg ? agg.states || [] : [];
}

// Top N cities by preschool count, from aggregates.json (top 500).
// [{ city, state, count, slug }]
export function getTopCities(limit = 500) {
  const agg = loadAggregates();
  if (!agg) return [];
  return (agg.cities || []).slice(0, limit);
}

// All cities with >= minCount schools (default 2), merged across
// spelling variants that share a slug (counts summed), count desc.
// [{ city, state, count, slug }]
export function getAllCities(minCount = 2) {
  const merged = {};
  for (const st of STATE_CODES) {
    for (const c of loadCityStats(st)) {
      const key = c.slug;
      if (!merged[key]) {
        merged[key] = { city: c.city, state: c.state, count: 0, slug: key, _best: 0 };
      }
      merged[key].count += c.count;
      // Keep the spelling with the most schools for the merged entry.
      if (c.count > merged[key]._best) {
        merged[key].city = c.city;
        merged[key]._best = c.count;
      }
    }
  }
  return Object.values(merged)
    .map(({ _best, ...rest }) => rest)
    .filter((c) => c.count >= minCount)
    .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state) || a.city.localeCompare(b.city));
}

// All ZIP codes with >= minCount schools (default 2). A ZIP that spans
// states is assigned to the state holding the most schools in it.
// [{ zip, state, count, slug }]
export function getAllZips(minCount = 2) {
  const best = {};
  for (const st of STATE_CODES) {
    for (const z of loadZipStats(st)) {
      if (!best[z.zip] || z.count > best[z.zip].count) {
        best[z.zip] = { zip: z.zip, state: z.state, count: z.count, slug: z.slug };
      }
    }
  }
  return Object.values(best)
    .filter((z) => z.count >= minCount)
    .sort((a, b) => b.count - a.count || a.zip.localeCompare(b.zip));
}

// All counties with >= minCount schools (default 2), merged by slug
// (counts summed when two records share a slug). [{ fips, state,
// county, count, slug, fipsList }]
export function getAllCounties(minCount = 2) {
  const merged = {};
  for (const c of loadCountyStats()) {
    if (!merged[c.slug]) {
      merged[c.slug] = {
        fips: c.fips,
        state: c.state,
        county: c.county,
        count: 0,
        slug: c.slug,
        fipsList: [],
      };
    }
    merged[c.slug].count += c.count;
    merged[c.slug].fipsList.push(c.fips);
  }
  return Object.values(merged)
    .filter((c) => c.count >= minCount)
    .sort((a, b) => b.count - a.count || a.state.localeCompare(b.state) || a.county.localeCompare(b.county));
}

// All state x program-type combos (PSS only, >= 3 schools — the stats
// file already only contains those). [{ state, program, programSlug, count }]
export function getAllPrograms() {
  return [...loadProgramStats()].sort(
    (a, b) => b.count - a.count || a.state.localeCompare(b.state) || a.program.localeCompare(b.program)
  );
}

// All state x religious-affiliation combos (PSS only, >= 3 schools).
// [{ state, religious, religiousSlug, count }]
export function getAllReligious() {
  return [...loadReligiousStats()].sort(
    (a, b) => b.count - a.count || a.state.localeCompare(b.state) || a.religious.localeCompare(b.religious)
  );
}

// Static stats for a city (from per-state city-stats-<ST>.json, ALL
// cities — not the top 500 only). Spelling variants sharing a slug
// have their counts summed. Returns null when the city has no schools.
export function findCity(citySlug, state) {
  const st = String(state || "").toUpperCase();
  if (!citySlug || !STATE_NAMES[st]) return null;
  const slug = `${String(citySlug).toLowerCase()}-${st.toLowerCase()}`;
  const rows = loadCityStats(st).filter((c) => c.slug === slug);
  if (!rows.length) return null;
  const best = rows.reduce((a, b) => (b.count > a.count ? b : a), rows[0]);
  return {
    city: best.city,
    state: st,
    count: rows.reduce((s, c) => s + c.count, 0),
    slug,
  };
}

// Static stats for a ZIP code. A ZIP spanning states is assigned to
// the state holding the most schools in it. Returns null when unknown.
export function findZip(zip) {
  const z = String(zip || "").trim();
  if (!/^\d{5}$/.test(z)) return null;
  let best = null;
  for (const st of STATE_CODES) {
    for (const row of loadZipStats(st)) {
      if (row.zip === z && (!best || row.count > best.count)) {
        best = { zip: row.zip, state: row.state, count: row.count, slug: row.slug };
      }
    }
  }
  return best;
}

// Static stats for a county (slug <county>-<state>). Merges records
// sharing a slug (counts summed). Returns null when unknown.
export function findCounty(countySlug, state) {
  const st = String(state || "").toUpperCase();
  if (!countySlug || !STATE_NAMES[st]) return null;
  const slug = `${String(countySlug).toLowerCase()}-${st.toLowerCase()}`;
  const rows = loadCountyStats().filter((c) => c.slug === slug && c.state === st);
  if (!rows.length) return null;
  return {
    fips: rows[0].fips,
    fipsList: rows.map((r) => r.fips),
    state: st,
    county: rows[0].county,
    count: rows.reduce((s, c) => s + c.count, 0),
    slug,
  };
}

// Static stats for a state x program-type combo (PSS only).
export function findProgram(programSlug, state) {
  const st = String(state || "").toUpperCase();
  if (!programSlug || !STATE_NAMES[st]) return null;
  return (
    loadProgramStats().find(
      (p) => p.state === st && p.programSlug === String(programSlug).toLowerCase()
    ) || null
  );
}

// Static stats for a state x religious-affiliation combo (PSS only).
export function findReligious(religiousSlug, state) {
  const st = String(state || "").toUpperCase();
  if (!religiousSlug || !STATE_NAMES[st]) return null;
  return (
    loadReligiousStats().find(
      (r) => r.state === st && r.religiousSlug === String(religiousSlug).toLowerCase()
    ) || null
  );
}

// ---- URL param parsing ----

// Validate a preschool URL slug and return it, or null when malformed
// or unknown. Shape: <name-slug>-<city-slug>-<xx>-<id>, where the id
// suffix is one of: an 8-char PSS ppin (e.g. 02001352, A9700234), a
// 12-digit CCD NCES ID (e.g. 020000300216), or hs + 8 hex chars for a
// Head Start center (e.g. hs0955452f). The slug must exist in the
// per-state index for the state in the slug.
export function parsePreschoolParam(param) {
  if (!param) return null;
  const slug = String(param).toLowerCase();
  const m = slug.match(/^(.+)-([a-z]{2})-(hs[0-9a-f]{8}|[0-9]{12}|[a-z0-9]{8})$/);
  if (!m) return null;
  const index = loadStateIndex(m[2].toUpperCase());
  return index[slug] ? slug : null;
}

// Parse /cities/chicago-il -> { citySlug: "chicago", state: "IL" }.
// Shape only — use findCity() to check the city exists in the data.
export function parseCityParam(param) {
  if (!param) return null;
  const m = String(param).toLowerCase().match(/^(.+)-([a-z]{2})$/);
  if (!m) return null;
  return { citySlug: m[1], state: m[2].toUpperCase() };
}

// Parse /zips/60601 -> { zip: "60601" } (shape only).
export function parseZipParam(param) {
  if (!param) return null;
  const z = String(param).trim();
  return /^\d{5}$/.test(z) ? { zip: z } : null;
}

// Parse /counties/los-angeles-county-ca ->
// { countySlug: "los-angeles-county", state: "CA" }.
export function parseCountyParam(param) {
  if (!param) return null;
  const m = String(param).toLowerCase().match(/^(.+)-([a-z]{2})$/);
  if (!m) return null;
  return { countySlug: m[1], state: m[2].toUpperCase() };
}

// Parse /programs/montessori-tx -> { programSlug: "montessori", state: "TX" }.
export function parseProgramParam(param) {
  if (!param) return null;
  const m = String(param).toLowerCase().match(/^(.+)-([a-z]{2})$/);
  if (!m) return null;
  return { programSlug: m[1], state: m[2].toUpperCase() };
}

// Parse /religious/roman-catholic-tx ->
// { religiousSlug: "roman-catholic", state: "TX" }.
export function parseReligiousParam(param) {
  if (!param) return null;
  const m = String(param).toLowerCase().match(/^(.+)-([a-z]{2})$/);
  if (!m) return null;
  return { religiousSlug: m[1], state: m[2].toUpperCase() };
}

// ---- Depth data (v3) ----
// Per-school enrichment built by scripts/build_depth_data.py from
// verified sources only (NCES PSS 2023-24, NCES CCD 2023-24 files
// 029/052/059/033, HHS Head Start locations). Depth records live in
// lib/preschools-data/depth/D-<n>.json (each <= 90,000 bytes) with a
// per-state slug map in depth-index-<ST>.json. A record is
//   { s, lat?, lng?, fte?, ratio?, grades?, frl? }
// (keys omitted when the source does not report them -- never invented).
// Area stats live in lib/preschools-data/area/area-<ST>.json as compact
// 8-number rows [n, nPss, nCcd, nHs, medPrek, medTotal, medRatio,
// medSlots]; getAreaStats() expands them to named fields.
let depthIndexCache = {}; // state code -> { slug: "D-<n>.json" }
let depthShardCache = {}; // shard file name -> { slug: depth record }
let areaStatsCache = {}; // state code -> expanded area doc (or null)

function loadDepthIndex(state) {
  const st = String(state || "").toUpperCase();
  if (depthIndexCache[st]) return depthIndexCache[st];
  const map = readJsonSafe(path.join(DATA_DIR, `depth-index-${st}.json`));
  depthIndexCache[st] = map && typeof map === "object" ? map : {};
  return depthIndexCache[st];
}

function loadDepthShard(file) {
  if (depthShardCache[file]) return depthShardCache[file];
  const rows = readJsonSafe(path.join(DATA_DIR, "depth", file));
  const map = {};
  if (Array.isArray(rows)) {
    for (const r of rows) if (r && r.s) map[r.s] = r;
  }
  depthShardCache[file] = map;
  return map;
}

// The depth record for a full slug, or null when the slug is malformed,
// has no depth-index entry, or the shard is unreadable. The state code
// in the slug picks the per-state depth index, so exactly one D-shard
// file is touched (same pattern as getPreschool()).
export function getDepth(slug) {
  if (!slug) return null;
  const m = String(slug)
    .toLowerCase()
    .match(/^(.+)-([a-z]{2})-(hs[0-9a-f]{8}|[0-9]{12}|[a-z0-9]{8})$/);
  if (!m) return null;
  const file = loadDepthIndex(m[2].toUpperCase())[slug];
  if (!file) return null;
  return loadDepthShard(file)[slug] || null;
}

const AREA_ROW_FIELDS = [
  "n",
  "nPss",
  "nCcd",
  "nHs",
  "medPrek",
  "medTotal",
  "medRatio",
  "medSlots",
];

function expandAreaRow(row) {
  if (!Array.isArray(row)) return null;
  const out = {};
  AREA_ROW_FIELDS.forEach((key, i) => {
    out[key] = row[i] === undefined ? null : row[i];
  });
  return out;
}

// Per-area aggregate stats for a state, or null for an unknown state
// code or an unreadable area file. Returns
//   { state, total: {n, nPss, nCcd, nHs, medPrek, medTotal, medRatio,
//                     medSlots},
//     cities: { "<City>": {...same 8 fields...} },
//     counties: { "<County>": {...same 8 fields...} } }
// Cities are keyed by the exact city string as in the shards; counties
// by county name. medPrek / medTotal / medRatio cover PSS+CCD schools
// only; medSlots covers Head Start schools only; a median is null when
// no school in that area has the value.
export function getAreaStats(state) {
  const st = String(state || "").toUpperCase();
  if (areaStatsCache[st]) return areaStatsCache[st];
  const doc = readJsonSafe(path.join(DATA_DIR, "area", `area-${st}.json`));
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.total)) {
    areaStatsCache[st] = null;
    return null;
  }
  const expanded = {
    state: doc.state || st,
    total: expandAreaRow(doc.total),
    cities: {},
    counties: {},
  };
  for (const [name, row] of Object.entries(doc.cities || {})) {
    expanded.cities[name] = expandAreaRow(row);
  }
  for (const [name, row] of Object.entries(doc.counties || {})) {
    expanded.counties[name] = expandAreaRow(row);
  }
  areaStatsCache[st] = expanded;
  return expanded;
}
