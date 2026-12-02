// Race/sex enrollment loader — file-based, zero DB queries, no
// network calls. Mirrors the depth loader in lib/preschools.js
// (getDepth): the state code in the slug picks the per-state race
// index, so exactly one R-<n>.json shard is touched per lookup.
//
// Data built by scripts/build_race_sex_data.py from verified sources
// only (NCES CCD 2023-24 file 052, PK-grade cross-tab; NCES PSS
// 2023-24 race counts P310-P332 + coed/male P335/P340). Records live
// in lib/preschools-data/race/R-<n>.json (each <= 90,000 bytes) with
// per-state slug maps in race-index-<ST>.json. A record is
//   { s, k: "ccd" | "pss",
//     r: [aian, asian, nhpi, hisp, black, white, two, nspec?],
//     m: male | null, f: female | null }
// "r" is in fixed order (see RACE_LABELS below). CCD "r" has 8
// entries (7 races + Not Specified); PSS "r" has 7 (no Not-Specified
// race in PSS). A null value is a SUPPRESSED source value -- never
// a zero, never a guess. Head Start has no race/sex source, so HS
// schools have no record and getRaceSex() returns null for them.
//
// Coverage basis (the component labels this on the page): CCD figures
// are PRE-KINDERGARTEN pupils only; PSS figures are WHOLE-SCHOOL
// counts for kindergarten and above (race counts sum to the K-12
// enrolment -- pre-K pupils are not in them).
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");

// Race labels in the exact order of the "r" array in the shards.
// Index 7 ("Not specified") exists for CCD records only.
export const RACE_LABELS = [
  "American Indian or Alaska Native",
  "Asian",
  "Native Hawaiian or Pacific Islander",
  "Hispanic",
  "Black",
  "White",
  "Two or more races",
  "Not specified",
];

let raceIndexCache = {}; // state code -> { slug: "R-<n>.json" }
let raceShardCache = {}; // shard file name -> { slug: race record }

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return null;
  }
}

function loadRaceIndex(state) {
  const st = String(state || "").toUpperCase();
  if (raceIndexCache[st]) return raceIndexCache[st];
  const map = readJsonSafe(path.join(DATA_DIR, `race-index-${st}.json`));
  raceIndexCache[st] = map && typeof map === "object" ? map : {};
  return raceIndexCache[st];
}

function loadRaceShard(file) {
  if (raceShardCache[file]) return raceShardCache[file];
  const rows = readJsonSafe(path.join(DATA_DIR, "race", file));
  const map = {};
  if (Array.isArray(rows)) {
    for (const r of rows) if (r && r.s) map[r.s] = r;
  }
  raceShardCache[file] = map;
  return map;
}

function slugState(slug) {
  const m = String(slug || "")
    .toLowerCase()
    .match(/^(.+)-([a-z]{2})-(hs[0-9a-f]{8}|[0-9]{12}|[a-z0-9]{8})$/);
  return m ? m[2].toUpperCase() : null;
}

// The race/sex record for a full slug, or null when the slug is
// malformed, has no race-index entry (e.g. Head Start schools, which
// have no race/sex source), or the shard is unreadable. Never throws:
// any read/parse failure returns null, so a missing race file can
// never break a school page.
export function getRaceSex(slug) {
  try {
    if (!slug) return null;
    const st = slugState(slug);
    if (!st) return null;
    const file = loadRaceIndex(st)[String(slug).toLowerCase()];
    if (!file) return null;
    const rec = loadRaceShard(file)[String(slug).toLowerCase()];
    if (!rec || !Array.isArray(rec.r)) return null;
    return rec;
  } catch {
    return null;
  }
}
