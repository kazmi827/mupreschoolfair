// Validation for the district hub build (W3). Run from site/:
//   node /tmp/validate_districts.mjs
// Checks: district count, slug uniqueness, full CCD coverage (every CCD
// school in exactly one district list), spot-checks, sitemap totals +
// no-change check on the pre-existing chunks, JSX syntax of new pages.
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const SITE = "/home/hatch/workspace/preschool-fair/site";
const require = createRequire(SITE + "/package.json");
const babel = require(SITE + "/node_modules/next/dist/compiled/babel/core.js");
const reactPreset = require(SITE + "/node_modules/next/dist/compiled/babel/preset-react.js");

const {
  getAllDistricts,
  findDistrict,
  getDistrictSchools,
  parseDistrictParam,
  districtSlug,
} = await import("file:///home/hatch/workspace/preschool-fair/site/lib/districts.js");
const { getPreschool, titleCase } = await import("file:///home/hatch/workspace/preschool-fair/site/lib/preschools.js");
const { sitemapChunks, sitemapTotalUrls, urlsForChunk } = await import("file:///home/hatch/workspace/preschool-fair/site/lib/sitemaps.js");

let failures = 0;
function check(label, cond, extra = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${extra ? " — " + extra : ""}`);
  if (!cond) failures += 1;
}

// --- 1. JSX syntax of the new pages (Next-bundled Babel) ---
for (const f of ["app/districts/page.js", "app/districts/[district]/page.js"]) {
  try {
    babel.parseSync(fs.readFileSync(f, "utf-8"), {
      filename: f,
      presets: [reactPreset],
    });
    check(`JSX parses: ${f}`, true);
  } catch (e) {
    check(`JSX parses: ${f}`, false, String(e.message).split("\n")[0]);
  }
}

// --- 2. District counts ---
const all = getAllDistricts();
check("district count = 9,816", all.length === 9816, `got ${all.length}`);
const slugSet = new Set(all.map((d) => d.slug));
check("district slugs unique", slugSet.size === all.length);
const sumCount = all.reduce((s, d) => s + d.count, 0);
check("sum of district school counts = 29,405", sumCount === 29405, `got ${sumCount}`);
const oneSchool = all.filter((d) => d.count === 1).length;
check("1-school districts = 7,128", oneSchool === 7128, `got ${oneSchool}`);
check(">=2-school districts = 2,688", all.filter((d) => d.count >= 2).length === 2688);
check(">=3-school districts = 1,858", all.filter((d) => d.count >= 3).length === 1858);
const totalPrek = all.reduce((s, d) => s + d.prek, 0);
console.log(`      total pre-K pupils across districts: ${totalPrek.toLocaleString("en-US")}`);

// --- 3. Coverage: every CCD school slug in exactly one district list ---
const DATA_DIR = path.join(process.cwd(), "lib", "preschools-data");
const ccdSlugs = new Set();
for (const f of fs.readdirSync(DATA_DIR).filter((x) => /^P-\d+\.json$/.test(x))) {
  for (const s of JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8"))) {
    if (s.src === "ccd") ccdSlugs.add(s.slug);
  }
}
check("CCD slugs in shards = 29,405", ccdSlugs.size === 29405, `got ${ccdSlugs.size}`);
const listed = [];
for (const d of all) listed.push(...getDistrictSchools(d).map((s) => s.slug));
const listedSet = new Set(listed);
check("listed school slugs = 29,405 (no dupes)", listed.length === 29405 && listedSet.size === 29405,
  `listed ${listed.length}, unique ${listedSet.size}`);
const missing = [...ccdSlugs].filter((s) => !listedSet.has(s));
const extra = [...listedSet].filter((s) => !ccdSlugs.has(s));
check("every CCD school listed exactly once", missing.length === 0 && extra.length === 0,
  `missing ${missing.length}, extra ${extra.length}`);
// Every listed school slug resolves via getPreschool().
const unresolvable = listed.filter((s) => !getPreschool(s)).slice(0, 5);
check("all listed school slugs resolve via getPreschool()", unresolvable.length === 0,
  unresolvable.length ? `e.g. ${unresolvable[0]}` : "");

// --- 4. Spot-checks ---
const chi = findDistrict("chicago-public-schools-dist-299-il-1709930");
check("Chicago district found, 371 schools", !!chi && chi.count === 371, chi ? `count ${chi.count}` : "missing");
check("Chicago pre-K pupils = 16,997", chi && chi.prek === 16997, chi ? `prek ${chi.prek}` : "");
const chiSchools = chi ? getDistrictSchools(chi) : [];
check("Chicago school list length = 371", chiSchools.length === 371, `got ${chiSchools.length}`);
check("Chicago top school has most pre-K pupils", chiSchools.length > 1 && chiSchools[0].prek >= chiSchools[1].prek);
for (const [slug, want] of [
  ["clark-county-nv-3200060", 228],
  ["miami-dade-fl-1200390", 218],
  ["houston-isd-tx-4823640", 175],
]) {
  const d = findDistrict(slug);
  check(`${slug} count = ${want}`, !!d && d.count === want, d ? `got ${d.count}` : "missing");
}
const md = findDistrict("miami-dade-fl-1200390");
check("MIAMI-DADE title-cases to Miami-Dade", md && titleCase(md.name) === "Miami-Dade",
  md ? titleCase(md.name) : "");
const small = all.filter((d) => d.count === 1).sort((a, b) => a.slug.localeCompare(b.slug))[0];
const smallSchools = getDistrictSchools(small);
check("1-school district spot-check: list has exactly its 1 school",
  smallSchools.length === 1 && getPreschool(smallSchools[0].slug) !== null,
  `${small.slug} -> ${smallSchools.map((s) => s.slug).join(",")}`);
console.log(`      sample 1-school district: /districts/${small.slug} (${titleCase(small.name)}, ${small.state})`);

// --- 5. Param parsing ---
check("parseDistrictParam round-trips Chicago",
  parseDistrictParam("chicago-public-schools-dist-299-il-1709930")?.leaid === "1709930");
check("parseDistrictParam rejects bad shape", parseDistrictParam("foo") === null);
check("findDistrict returns null for unknown slug", findDistrict("nope-il-1234567") === null);
check("districtSlug() builds the Chicago slug",
  districtSlug("Chicago Public Schools Dist 299", "IL", "1709930") ===
    "chicago-public-schools-dist-299-il-1709930");

// --- 6. Data file sizes ---
const ddir = path.join(DATA_DIR, "districts");
const oversize = fs.readdirSync(ddir).filter((f) => fs.statSync(path.join(ddir, f)).size > 90000);
check("all district data files <= 90,000 bytes", oversize.length === 0, oversize.join(", "));
console.log(`      district data files: ${fs.readdirSync(ddir).length}`);

// --- 7. Sitemap: totals + no-change check on pre-existing chunks ---
const chunks = Object.fromEntries(sitemapChunks().map((c) => [c.name, c.count]));
const expected = {
  main: 60, "preschools-0": 12882, "preschools-1": 29405, "preschools-2": 13040,
  cities: 7336, zips: 10690, counties: 2626, programs: 204, religious: 423,
  districts: 9816,
};
for (const [name, want] of Object.entries(expected)) {
  check(`sitemap chunk ${name} = ${want}`, chunks[name] === want, `got ${chunks[name]}`);
}
check("sitemap total = 86,482", sitemapTotalUrls() === 86482, `got ${sitemapTotalUrls()}`);
const mainUrls = urlsForChunk("main");
check("main chunk has 60 URLs incl. /districts",
  mainUrls.length === 60 && mainUrls.some((u) => u.endsWith("/districts")));
const oldMain = mainUrls.filter((u) => !u.endsWith("/districts"));
check("all 59 pre-existing main URLs still present", oldMain.length === 59);
const distUrls = urlsForChunk("districts");
check("districts chunk URLs = 9,816, all /districts/ paths",
  distUrls.length === 9816 && distUrls.every((u) => u.includes("/districts/")));
check("districts chunk includes Chicago URL",
  distUrls.some((u) => u.endsWith("/districts/chicago-public-schools-dist-299-il-1709930")));
const oldCounts = { "preschools-0": 12882, "preschools-1": 29405, "preschools-2": 13040,
  cities: 7336, zips: 10690, counties: 2626, programs: 204, religious: 423 };
for (const [name, want] of Object.entries(oldCounts)) {
  check(`pre-existing chunk ${name} URL list unchanged (${want})`,
    urlsForChunk(name).length === want);
}

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
