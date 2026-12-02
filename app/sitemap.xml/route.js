// Sitemap index — lists every chunk. Cached 24h.
import { toSitemapIndexXml } from "@/lib/sitemaps";

export const revalidate = 86400;

export async function GET() {
  return new Response(toSitemapIndexXml(), {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
