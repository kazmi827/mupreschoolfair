// Preschool data access + SEO helpers — file-based, zero DB queries,
// no network calls. Mirrors lib/carriers.js patterns from the trucking
// site (seoTitle, pageMeta, JSON-LD nodes, slugify/titleCase) and the
// module-level caching pattern of lib/guides.js.
//
// Data: NCES Private School Universe Survey (PSS) 2023-24, union set of
// schools offering nursery/pre-K OR early-childhood program type.
// Shards live in lib/preschools-data/P-<n>.json (JSON arrays of school
// objects, each file <= 90,000 bytes); lib/preschools-data/index.json
// maps slug -> shard file; lib/preschools-data/aggregates.json holds
// national/state/city totals. See docs/DATA_CONTRACT.md.
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com";

// Data provenance — real refresh dates, shown on every page (E-E-A-T /
// citability). PSS is biennial; 2023-24 is the latest available survey.
export const DATA_DATES = {
  nces: "2023–24 school year",
  ncesShort: "2023–24",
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

// Module-level caches: index, aggregates and shards are read once per
// server process and reused across requests.
let indexCache = null; // { slug: "P-<n>.json" }
let shardCache = {}; // shard file name -> array of school objects
let aggregatesCache = null; // parsed aggregates.json
let allSchoolsCache = null; // every school, in shard order (state, city, name)

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function loadIndex() {
  if (indexCache) return indexCache;
  const map = readJsonSafe(path.join(DATA_DIR, "index.json"));
  indexCache = map && typeof map === "object" ? map : {};
  return indexCache;
}

function loadAggregates() {
  if (aggregatesCache) return aggregatesCache;
  const agg = readJsonSafe(path.join(DATA_DIR, "aggregates.json"));
  aggregatesCache = agg && typeof agg === "object" ? agg : null;
  return aggregatesCache;
}

function loadShard(file) {
  if (shardCache[file]) return shardCache[file];
  const rows = readJsonSafe(path.join(DATA_DIR, file));
  shardCache[file] = Array.isArray(rows) ? rows : [];
  return shardCache[file];
}

// All 12,882 schools, loaded once (all 60 shards, ~5.4 MB on disk).
// Used by the by-state / by-city list helpers; single-school lookups
// use getPreschool() instead so they only touch one shard.
function loadAllSchools() {
  if (allSchoolsCache) return allSchoolsCache;
  loadIndex();
  const files = [...new Set(Object.values(indexCache))].sort(
    (a, b) => Number(a.slice(2, -5)) - Number(b.slice(2, -5))
  );
  const all = [];
  for (const file of files) all.push(...loadShard(file));
  allSchoolsCache = all;
  return all;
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
// title would run past ~65 chars, shorten by dropping middle segments of
// the suffix (city, counts), then the brand segment — rephrasing, not
// truncating. Only as a last resort (a name alone longer than the limit)
// cut at a word boundary, with no ellipsis added.
export function seoTitle(name, suffix, maxLen = 65) {
  const full = `${name} ${suffix}`;
  if (full.length <= maxLen) return full;
  const segments = String(suffix).split(" | ");
  // Drop middle segments, keep the first (identifier) and the brand (last).
  if (segments.length > 2) {
    const dropped = `${name} ${segments[0]} | ${segments[segments.length - 1]}`;
    if (dropped.length <= maxLen) return dropped;
  }
  // Keep the informative first segment (city / count), drop the brand.
  if (segments.length > 1) {
    const identified = `${name} ${segments[0]}`;
    if (identified.length <= maxLen) return identified;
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

// Metadata shared by every page: the canonical URL (the page's own path
// on https://mypreschoolfair.com — no trailing slash, no query strings,
// www 308-redirects to the apex) plus matching Open Graph URL. The
// canonical and og:url are the ONLY places the full domain belongs —
// titles and descriptions must never contain it. metadataBase is set in
// app/layout.js and resolves these relative paths to absolute URLs.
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

export function breadcrumbNodes(items) {
  // items: [{ name, url }] — url is a site path, e.g. "/states/CA".
  return {
    "@type": "BreadcrumbList",
    "@id": `${SITE_URL}#breadcrumbs`,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.url ? { item: `${SITE_URL}${it.url}` } : {}),
    })),
  };
}

export function faqPageNode(faqs) {
  return {
    "@type": "FAQPage",
    "@id": `${SITE_URL}#faq`,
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

// ---- Lookups ----

// The school for a full slug, or null when the slug has no index entry
// or the shard is unreadable. Touches exactly one shard file.
export function getPreschool(slug) {
  if (!slug) return null;
  loadIndex();
  const file = indexCache[slug];
  if (!file) return null;
  const rows = loadShard(file);
  return rows.find((s) => s && s.slug === slug) || null;
}

// Every slug in the index, sorted.
export function getAllSlugs() {
  loadIndex();
  return Object.keys(indexCache).sort();
}

// Schools in a state, by pre-K enrollment desc, then name asc.
// Returns [] for an unknown state code.
export function getPreschoolsByState(state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st]) return [];
  return loadAllSchools()
    .filter((s) => s.state === st)
    .sort((a, b) => b.prek - a.prek || a.name.localeCompare(b.name))
    .slice(0, limit);
}

// Schools in a city, by pre-K enrollment desc, then name asc.
// `city` accepts a display name ("Chicago"), upper case ("CHICAGO")
// or a slug ("chicago"); matching is by slugify on both sides.
export function getPreschoolsByCity(city, state, limit = 50) {
  const st = String(state || "").toUpperCase();
  if (!STATE_NAMES[st]) return [];
  const citySlug = slugify(city);
  if (!citySlug) return [];
  return loadAllSchools()
    .filter((s) => s.state === st && slugify(s.city) === citySlug)
    .sort((a, b) => b.prek - a.prek || a.name.localeCompare(b.name))
    .slice(0, limit);
}

// Per-state stats from aggregates.json: all 51 states, count desc.
// [{ state, name, count, prekPupils, topCities: [{ city, count }] }]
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

// Static stats for a city (from aggregates.json, top 500 cities).
// Returns null when the city is outside the top 500.
export function findCity(citySlug, state) {
  const st = String(state || "").toUpperCase();
  if (!citySlug || !STATE_NAMES[st]) return null;
  const agg = loadAggregates();
  if (!agg) return null;
  return (
    (agg.cities || []).find(
      (c) => slugify(c.city) === String(citySlug).toLowerCase() && c.state === st
    ) || null
  );
}

// ---- URL param parsing ----

// Validate a preschool URL slug and return it, or null when malformed
// or unknown. Shape: <name-slug>-<city-slug>-<xx>-<ppin8>, where the
// ppin is 8 alphanumeric characters (e.g. 02001352, A9700234) and the
// slug exists in the index.
export function parsePreschoolParam(param) {
  if (!param) return null;
  const slug = String(param).toLowerCase();
  const m = slug.match(/^(.+)-([a-z]{2})-([a-z0-9]{8})$/);
  if (!m) return null;
  loadIndex();
  return indexCache[slug] ? slug : null;
}

// Parse /cities/chicago-il -> { citySlug: "chicago", state: "IL" }.
// Shape only — use findCity() to check the city is in the top 500.
export function parseCityParam(param) {
  if (!param) return null;
  const m = String(param).toLowerCase().match(/^(.+)-([a-z]{2})$/);
  if (!m) return null;
  return { citySlug: m[1], state: m[2].toUpperCase() };
}
