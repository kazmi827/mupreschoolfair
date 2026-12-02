// One sitemap chunk: /sitemaps/main.xml, /sitemaps/preschools-0.xml,
// /sitemaps/cities.xml. Each chunk is max 50,000 URLs, served from
// static data (no database query), cached 24h.
import { toUrlsetXml, urlsForChunk } from "@/lib/sitemaps";

export const revalidate = 86400;
export const dynamicParams = true;

export async function GET(request, { params }) {
  const { chunk } = await params;
  const name = String(chunk).replace(/\.xml$/, "");
  const urls = urlsForChunk(name);
  if (!urls) {
    return new Response("Sitemap chunk not found", { status: 404 });
  }
  return new Response(toUrlsetXml(urls), {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
