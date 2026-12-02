import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getPreschool, slugify, STATE_CODES } from "@/lib/preschools";

// Server-side search: match the query against index slugs by substring,
// then load ONLY the shards that contain matches. The full index is
// never sent to the client. Up to 20 results.
// The single index.json is gone — the index is 51 per-state
// index-<ST>.json files, merged here.
const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");
let indexCache = null;
let shardCache = {};

function loadIndex() {
  if (indexCache) return indexCache;
  const merged = {};
  for (const st of STATE_CODES) {
    try {
      const map = JSON.parse(
        fs.readFileSync(path.join(DATA_DIR, `index-${st}.json`), "utf-8")
      );
      Object.assign(merged, map);
    } catch {
      // A missing per-state index just contributes nothing.
    }
  }
  indexCache = merged;
  return indexCache;
}

function loadShard(file) {
  if (shardCache[file]) return shardCache[file];
  try {
    shardCache[file] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf-8"));
  } catch {
    shardCache[file] = [];
  }
  return shardCache[file];
}

export async function GET(request) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }
  const index = loadIndex();
  const slugs = Object.keys(index);

  // ZIP search: 5 digits — scan shards in order until 20 matches.
  if (/^\d{5}$/.test(q)) {
    const results = [];
    const files = [...new Set(Object.values(index))].sort(
      (a, b) => Number(a.slice(2, -5)) - Number(b.slice(2, -5))
    );
    for (const file of files) {
      for (const s of loadShard(file)) {
        if (s.zip === q) results.push(s);
        if (results.length >= 20) break;
      }
      if (results.length >= 20) break;
    }
    return NextResponse.json({
      results: results.map((s) => ({ slug: s.slug, name: s.name, city: s.city, state: s.state, zip: s.zip, prek: s.prek })),
    });
  }

  // Name / city / state search: slugify the query and match substrings
  // of the slug. "anchor lutheran" -> "anchor-lutheran"; "chicago" matches
  // every Chicago school; a 2-letter state code matches that state's slugs.
  const needle = slugify(q);
  if (!needle) return NextResponse.json({ results: [] });
  const matched = slugs.filter((slug) => slug.includes(needle)).slice(0, 20);
  const results = [];
  for (const slug of matched) {
    const s = getPreschool(slug);
    if (s) results.push(s);
  }
  // If the query looks like "City, ST", the slug match above already
  // covers the city part; results are ordered by slug (state, city, name).
  return NextResponse.json({
    results: results.map((s) => ({ slug: s.slug, name: s.name, city: s.city, state: s.state, zip: s.zip, prek: s.prek })),
  });
}
