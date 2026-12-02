// Chunked sitemap data — file-based, zero database queries.
// Chunks: main (home, about, /states, /cities + 51 state hubs),
// preschools-0 (all 12,882 preschool pages), cities (top 500 cities).
// Total ≈ 13,436 URLs. lastmod is the real data date, not the deploy date.
import { getAllSlugs, getStateStats, getTopCities, cityUrl } from "./preschools";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://mypreschoolfair.com";
export const MAX_URLS_PER_SITEMAP = 50000;

export function sitemapChunks() {
  const states = getStateStats();
  const cities = getTopCities(500);
  const slugs = getAllSlugs();
  return [
    { name: "main", count: 4 + states.length },
    { name: "preschools-0", count: slugs.length },
    { name: "cities", count: cities.length },
  ];
}

export function sitemapTotalUrls() {
  return sitemapChunks().reduce((s, c) => s + c.count, 0);
}

export function urlsForChunk(name) {
  if (name === "main") {
    const urls = [`${SITE_URL}/`, `${SITE_URL}/about`, `${SITE_URL}/states`, `${SITE_URL}/cities`];
    for (const s of getStateStats()) urls.push(`${SITE_URL}/states/${s.state}`);
    return urls;
  }
  if (name === "preschools-0") {
    return getAllSlugs().map((slug) => `${SITE_URL}/preschools/${slug}`);
  }
  if (name === "cities") {
    return getTopCities(500).map((c) => `${SITE_URL}${cityUrl(c.city, c.state)}`);
  }
  return null;
}

// lastmod is the real data date (NCES survey file current 2 Dec 2026),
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
