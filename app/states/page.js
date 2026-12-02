import Link from "next/link";
import { DATA_DATES, formatNumber, getStateStats, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta } from "@/lib/preschools";

export const metadata = pageMeta("/states", {
  title: "Preschools by State — All 51 States | My Preschool Fair",
  description:
    "Browse 12,882 preschools and pre-K programs by state — 603,091 pre-K pupils across 51 states. California, Texas and Florida have the most preschools.",
});

export default function StatesPage() {
  const states = getStateStats();
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by state" }]),
    collectionPageNode({
      pagePath: "/states",
      name: "Preschools by state",
      description: "12,882 preschools across 51 states.",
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
          <p className="sub">12,882 preschools and pre-K programs across 51 states, ranked by count.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>State</th><th className="num">Preschools</th><th className="num">Pre-K pupils</th><th>Top city</th></tr>
              </thead>
              <tbody>
                {states.map((s, i) => (
                  <tr key={s.state}>
                    <td>{i + 1}</td>
                    <td><Link href={`/states/${s.state}`}>{s.name} ({s.state})</Link></td>
                    <td className="num">{formatNumber(s.count)}</td>
                    <td className="num">{formatNumber(s.prekPupils)}</td>
                    <td>{s.topCities?.[0] ? s.topCities[0].city : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="data-note" style={{ marginTop: 16 }}>
            Source: National Center for Education Statistics, Private School
            Universe Survey ({DATA_DATES.nces}).
          </p>
        </div>
      </section>
    </>
  );
}
