import Link from "next/link";
import { DATA_DATES, formatNumber, getAggregates, getStateStats, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta } from "@/lib/preschools";

const AGG = getAggregates() || {};
const TOTAL = AGG.total || 55327;
const TOTAL_PREK = AGG.totalPrekPupils || 1962616;

export const metadata = pageMeta("/states", {
  title: "Preschools by State — All 51 States | My Preschool Fair",
  description:
    `Browse ${formatNumber(TOTAL)} preschools and pre-K programs by state — ${formatNumber(TOTAL_PREK)} pre-K pupils across 51 states. Texas, Florida and California have the most preschools.`,
});

export default function StatesPage() {
  const states = getStateStats();
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by state" }], "/states"),
    collectionPageNode({
      pagePath: "/states",
      name: "Preschools by state",
      description: `${formatNumber(TOTAL)} preschools across 51 states.`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/states#states",
        name: "All 51 states",
        items: states.map((s) => ({ url: `/states/${s.state}`, name: `${s.name} — ${formatNumber(s.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / States</p>
          <h1>Preschools by state</h1>
          <p className="sub">{formatNumber(TOTAL)} preschools and pre-K programs across 51 states, ranked by count.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>State</th><th className="num">Preschools</th><th className="num">Private</th><th className="num">Public</th><th className="num">Head Start</th><th className="num">Pre-K pupils</th><th>Top city</th></tr>
              </thead>
              <tbody>
                {states.map((s, i) => (
                  <tr key={s.state}>
                    <td>{i + 1}</td>
                    <td><Link href={`/states/${s.state}`}>{s.name} ({s.state})</Link></td>
                    <td className="num">{formatNumber(s.count)}</td>
                    <td className="num">{formatNumber(s.pss || 0)}</td>
                    <td className="num">{formatNumber(s.ccd || 0)}</td>
                    <td className="num">{formatNumber(s.hs || 0)}</td>
                    <td className="num">{formatNumber(s.prekPupils)}</td>
                    <td>{s.topCities?.[0] ? s.topCities[0].city : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="data-note" style={{ marginTop: 16 }}>
            Sources: National Center for Education Statistics, Private
            School Universe Survey and Common Core of Data (
            {DATA_DATES.nces}); Head Start, U.S. Department of Health
            and Human Services ({DATA_DATES.hs}). Pre-K pupil counts cover
            private and public schools only; Head Start figures are funded
            slots.
          </p>
        </div>
      </section>
    </>
  );
}
