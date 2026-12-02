// Licensing enrichment (Wave 1 pilot: VT + TX + PA) — file-based, zero DB
// queries, no network calls. Mirrors the depth-data pattern in
// lib/preschools.js (getDepth): a per-state slug map
// licensing-index-<ST>.json points at one compact shard in
// lib/preschools-data/licensing/L-<n>.json (each <= 90,000 bytes).
//
// A licensing record exists ONLY for a school that fuzzy-matched a
// state registry row on name + street address + city + ZIP (phone as
// tie-breaker); see scripts/match_licensing.py. No match, no record --
// getLicensing() returns null and the section renders nothing.
//
// Records are built by scripts/build_licensing_shards.py from the
// official Socrata open-data APIs (downloaded 2026-12-02):
//   TX: Texas Health and Human Services Commission, Child Care
//       Regulation — Child Care Operations (data.texas.gov, bc5r-88dy)
//   PA: Pennsylvania Department of Human Services — Child Care
//       Providers (data.pa.gov, ajn5-kaxt)
//   VT: Vermont Department for Children and Families, Child
//       Development Division — Child Care Licensing
//       (data.vermont.gov, ctdw-tmfz)
//
// Only fields the registry actually reports for that school are
// stored -- missing stays missing, never invented. No registry
// publishes tuition or fees, so no fee field exists anywhere. TX
// deficiency counts are stored exactly as the state publishes them;
// no safety score, grade or ranking is ever computed from them.
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");

// Per-state source attribution, shown under the license section.
export const LICENSING_SOURCES = {
  TX: {
    agency: "Texas Health and Human Services Commission, Child Care Regulation",
    dataset: "Child Care Operations (data.texas.gov)",
    datasetUrl: "https://data.texas.gov/d/bc5r-88dy",
    asOf: "2026-12-02",
  },
  PA: {
    agency: "Pennsylvania Department of Human Services",
    dataset: "Child Care Providers (data.pa.gov)",
    datasetUrl: "https://data.pa.gov/d/ajn5-kaxt",
    asOf: "2026-12-02",
  },
  VT: {
    agency:
      "Vermont Department for Children and Families, Child Development Division",
    dataset: "Child Care Licensing (data.vermont.gov)",
    datasetUrl: "https://data.vermont.gov/d/ctdw-tmfz",
    asOf: "2026-12-02",
  },
};

// The state's own record for this provider. TX has a per-operation
// page (Search Texas Child Care); PA and VT link to the open-data
// dataset, where the license number finds the row.
export function licensingRecordUrl(rec) {
  if (!rec) return null;
  if (rec.st === "TX" && rec.opId) {
    return `https://childcare.hhs.texas.gov/Public/OperationDetails?operationId=${rec.opId}&resCareFlag=false`;
  }
  const src = LICENSING_SOURCES[rec.st];
  return src ? src.datasetUrl : null;
}

// TX inspection-and-compliance history for this operation (the page
// behind the deficiency counts).
export function licensingInspectionsUrl(rec) {
  if (!rec || rec.st !== "TX" || !rec.opId) return null;
  return `https://childcare.hhs.texas.gov/Public/InspectionAndComplianceHistory?operationId=${rec.opId}`;
}

let licensingIndexCache = {}; // state code -> { slug: "L-<n>.json" }
let licensingShardCache = {}; // shard file name -> { slug: licensing record }

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function loadLicensingIndex(state) {
  const st = String(state || "").toUpperCase();
  if (licensingIndexCache[st]) return licensingIndexCache[st];
  const map = readJsonSafe(path.join(DATA_DIR, `licensing-index-${st}.json`));
  licensingIndexCache[st] = map && typeof map === "object" ? map : {};
  return licensingIndexCache[st];
}

function loadLicensingShard(file) {
  if (licensingShardCache[file]) return licensingShardCache[file];
  const rows = readJsonSafe(path.join(DATA_DIR, "licensing", file));
  const map = {};
  if (Array.isArray(rows)) {
    for (const r of rows) if (r && r.s) map[r.s] = r;
  }
  licensingShardCache[file] = map;
  return map;
}

// The licensing record for a full school slug, or null when the slug
// is malformed, has no licensing-index entry (no verified registry
// match), or the shard is unreadable. Never throws. The state code in
// the slug picks the per-state index, so exactly one L-shard file is
// touched (same pattern as getDepth()).
export function getLicensing(slug) {
  if (!slug) return null;
  const m = String(slug)
    .toLowerCase()
    .match(/^(.+)-([a-z]{2})-(hs[0-9a-f]{8}|[0-9]{12}|[a-z0-9]{8})$/);
  if (!m) return null;
  const file = loadLicensingIndex(m[2].toUpperCase())[slug];
  if (!file) return null;
  return loadLicensingShard(file)[slug] || null;
}

// True when this state has any licensing enrichment at all (pilot:
// VT, TX, PA only).
export function hasLicensing(state) {
  const st = String(state || "").toUpperCase();
  return Boolean(LICENSING_SOURCES[st]);
}
