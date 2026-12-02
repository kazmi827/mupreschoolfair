import Link from "next/link";
import { DATA_DATES, cityUrl, formatNumber, getTopCities, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, titleCase } from "@/lib/preschools";

export const metadata = pageMeta("/cities", {
  title: "Preschools by City — Top 500 Cities | My Preschool Fair",
  description:
    "Browse preschools and pre-K programs in the top 500 US cities by count — Chicago, Houston, Brooklyn, Miami and more. 12,882 preschools in total.",
});

export default function CitiesPage() {
  const cities = getTopCities(500);
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by city" }]),
    collectionPageNode({
      pagePath: "/cities",
      name: "Preschools by city",
      description: "Top 500 cities by preschool count.",
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/cities#cities",
        name: "Top 500 cities",
        items: cities.map((c) => ({ url: cityUrl(c.city, c.state), name: `${titleCase(c.city)}, ${c.state} — ${formatNumber(c.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / Cities</p>
          <h1>Preschools by city</h1>
          <p className="sub">The top 500 US cities by preschool count. Chicago leads with {formatNumber(cities[0]?.count || 0)} preschools.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="chip-grid">
            {cities.map((c) => (
              <Link className="chip" key={c.slug} href={cityUrl(c.city, c.state)}>
                {titleCase(c.city)}, {c.state} <small>({formatNumber(c.count)})</small>
              </Link>
            ))}
          </div>
          <p className="data-note" style={{ marginTop: 16 }}>
            City pages cover the top 500 cities by preschool count. Source:
            National Center for Education Statistics, Private School
            Universe Survey ({DATA_DATES.nces}).
          </p>
        </div>
      </section>
    </>
  );
}
