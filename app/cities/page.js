import Link from "next/link";
import { DATA_DATES, STATE_NAMES, cityUrl, formatNumber, getAggregates, getAllCities, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, titleCase } from "@/lib/preschools";

const AGG = getAggregates() || {};
const TOTAL = AGG.total || 55327;
const CITIES = getAllCities(2);

export const metadata = pageMeta("/cities", {
  title: `Preschools by City — ${formatNumber(CITIES.length)} Cities | My Preschool Fair`,
  description:
    `Browse preschools and pre-K programs in ${formatNumber(CITIES.length)} US cities with 2 or more preschools — Chicago, Houston, San Antonio, Brooklyn, Miami and more. ${formatNumber(TOTAL)} preschools in total.`,
});

export default function CitiesPage() {
  const cities = CITIES;
  const byState = {};
  for (const c of cities) {
    (byState[c.state] = byState[c.state] || []).push(c);
  }
  const stateCodes = Object.keys(byState).sort(
    (a, b) => byState[b].length - byState[a].length || a.localeCompare(b)
  );
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by city" }]),
    collectionPageNode({
      pagePath: "/cities",
      name: "Preschools by city",
      description: `${formatNumber(cities.length)} cities with 2 or more preschools.`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/cities#cities",
        name: `${formatNumber(cities.length)} cities`,
        items: cities.slice(0, 100).map((c) => ({ url: cityUrl(c.city, c.state), name: `${titleCase(c.city)}, ${c.state} — ${formatNumber(c.count)} preschools` })),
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
          <p className="sub">{formatNumber(cities.length)} US cities with 2 or more preschools, grouped by state. Chicago leads with {formatNumber(cities[0]?.count || 0)} preschools.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} cities)
              </h2>
              <div className="chip-grid">
                {byState[st].map((c) => (
                  <Link className="chip" key={c.slug} href={cityUrl(c.city, c.state)}>
                    {titleCase(c.city)}, {c.state} <small>({formatNumber(c.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            City pages cover every city with 2 or more preschools in the
            directory ({formatNumber(cities.length)} cities). Sources:
            National Center for Education Statistics, Private School
            Universe Survey and Common Core of Data ({DATA_DATES.nces});
            Head Start, U.S. Department of Health and Human Services (
            {DATA_DATES.hs}).
          </p>
        </div>
      </section>
    </>
  );
}
