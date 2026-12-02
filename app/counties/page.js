import Link from "next/link";
import { DATA_DATES, STATE_NAMES, countyUrl, formatNumber, getAllCounties, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, titleCase } from "@/lib/preschools";

const COUNTIES = getAllCounties(2);

export const metadata = pageMeta("/counties", {
  title: `Preschools by County — ${formatNumber(COUNTIES.length)} Counties | My Preschool Fair`,
  description:
    `Browse preschools and pre-K programs in ${formatNumber(COUNTIES.length)} US counties with 2 or more preschools, grouped by state.`,
});

export default function CountiesPage() {
  const byState = {};
  for (const c of COUNTIES) {
    (byState[c.state] = byState[c.state] || []).push(c);
  }
  const stateCodes = Object.keys(byState).sort(
    (a, b) => byState[b].length - byState[a].length || a.localeCompare(b)
  );
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by county" }], "/counties"),
    collectionPageNode({
      pagePath: "/counties",
      name: "Preschools by county",
      description: `${formatNumber(COUNTIES.length)} counties with 2 or more preschools.`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/counties#counties",
        name: `Top 100 counties by preschool count`,
        items: COUNTIES.slice(0, 100).map((c) => ({ url: countyUrl(c.county, c.state), name: `${titleCase(c.county)}, ${c.state} — ${formatNumber(c.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / Counties</p>
          <h1>Preschools by county</h1>
          <p className="sub">{formatNumber(COUNTIES.length)} US counties with 2 or more preschools, grouped by state.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} counties)
              </h2>
              <div className="chip-grid">
                {byState[st].map((c) => (
                  <Link className="chip" key={c.slug} href={countyUrl(c.county, c.state)}>
                    {titleCase(c.county)}, {c.state} <small>({formatNumber(c.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            County pages cover every county with 2 or more preschools in the
            directory, and list only schools with a known county — some
            public schools have no county assigned in the source data and
            are not on county pages. Sources: National Center for Education
            Statistics, Private School Universe Survey and Common Core of
            Data ({DATA_DATES.nces}); Head Start, U.S. Department of
            Health and Human Services ({DATA_DATES.hs}).
          </p>
        </div>
      </section>
    </>
  );
}
