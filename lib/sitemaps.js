// Chunked sitemap data — file-based, zero database queries.
// Chunks: main (home, about, 7 hub lists + 51 state hubs = 60),
// preschools-0 (PSS 12,882), preschools-1 (CCD 29,405),
// preschools-2 (Head Start 13,040), cities (7,336 unique city slugs
// with >= 2 schools), zips (10,690), counties (2,626 unique county
// slugs with >= 2 schools), programs (204), religious (423),
// districts (9,816 CCD school districts).
// Total 86,482 URLs. City/county counts are unique slugs: 5 city slugs
// and 1 county slug are shared by two spelling/FIPS records in the
// stats files, so the raw stats counts (7,341 / 2,627) overstate the
// URL count by 6 — see docs/PAGE-MAP-50K.md section 6 note.
// lastmod is the real data date, not the deploy date.
import {
  countyUrl,
  getAllCities,
  getAllCounties,
  getAllPrograms,
  getAllReligious,
  getAllZips,
  getSlugsBySource,
  getStateStats,
  programUrl,
  religiousUrl,
  zipUrl,
  cityUrl,
} from "./preschools.js";
import { districtUrl, getAllDistricts } from "./districts.js";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com";
export const MAX_URLS_PER_SITEMAP = 50000;

export function sitemapChunks() {
  const states = getStateStats();
  return [
    { name: "main", count: 9 + states.length },
    { name: "preschools-0", count: getSlugsBySource("pss").length },
    { name: "preschools-1", count: getSlugsBySource("ccd").length },
    { name: "preschools-2", count: getSlugsBySource("hs").length },
    { name: "cities", count: getAllCities(2).length },
    { name: "zips", count: getAllZips(2).length },
    { name: "counties", count: getAllCounties(2).length },
    { name: "programs", count: getAllPrograms().length },
    { name: "religious", count: getAllReligious().length },
    { name: "districts", count: getAllDistricts().length },
  ];
}

export function sitemapTotalUrls() {
  return sitemapChunks().reduce((s, c) => s + c.count, 0);
}

export function urlsForChunk(name) {
  if (name === "main") {
    const urls = [
      `${SITE_URL}/`,
      `${SITE_URL}/about`,
      `${SITE_URL}/states`,
      `${SITE_URL}/cities`,
      `${SITE_URL}/zips`,
      `${SITE_URL}/counties`,
      `${SITE_URL}/districts`,
      `${SITE_URL}/programs`,
      `${SITE_URL}/religious`,
    ];
    for (const s of getStateStats()) urls.push(`${SITE_URL}/states/${s.state}`);
    return urls;
  }
  if (name === "preschools-0") {
    return getSlugsBySource("pss").map((slug) => `${SITE_URL}/preschools/${slug}`);
  }
  if (name === "preschools-1") {
    return getSlugsBySource("ccd").map((slug) => `${SITE_URL}/preschools/${slug}`);
  }
  if (name === "preschools-2") {
    return getSlugsBySource("hs").map((slug) => `${SITE_URL}/preschools/${slug}`);
  }
  if (name === "cities") {
    return getAllCities(2).map((c) => `${SITE_URL}${cityUrl(c.city, c.state)}`);
  }
  if (name === "zips") {
    return getAllZips(2).map((z) => `${SITE_URL}${zipUrl(z.zip)}`);
  }
  if (name === "counties") {
    return getAllCounties(2).map((c) => `${SITE_URL}${countyUrl(c.county, c.state)}`);
  }
  if (name === "programs") {
    return getAllPrograms().map((p) => `${SITE_URL}${programUrl(p.program, p.state)}`);
  }
  if (name === "religious") {
    return getAllReligious().map((r) => `${SITE_URL}${religiousUrl(r.religious, r.state)}`);
  }
  if (name === "districts") {
    return getAllDistricts().map((d) => `${SITE_URL}${districtUrl(d)}`);
  }
  return null;
}

// lastmod is the real data date (NCES survey current 2 Dec 2026),
// not the deploy date.
export const SITEMAP_LASTMOD = "2026-12-02";

export function toUrlsetXml(urls) {
  const body = urls
    .map((u) => `  <url><loc>${u.replace(/&/g, "&amp;")}</loc><lastmod>${SITEMAP_LASTMOD}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`;
}

export function toSitemapIndexXml() {
  const body = sitemapChunks()
    .map(
      (c) =>
        `  <sitemap><loc>${SITE_URL}/sitemaps/${c.name}.xml</loc><lastmod>${SITEMAP_LASTMOD}</lastmod></sitemap>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>`;
}
