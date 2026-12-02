import Link from "next/link";
import { DATA_DATES, STATE_NAMES, formatNumber, getAllReligious, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, religiousUrl } from "@/lib/preschools";

const RELIGIOUS = getAllReligious();

export const metadata = pageMeta("/religious", {
  title: `Preschools by Religious Affiliation — ${formatNumber(RELIGIOUS.length)} | My Preschool Fair`,
  description:
    `Browse private preschools and pre-K programs by religious affiliation — Roman Catholic, Nonsectarian, Lutheran and more — in ${formatNumber(RELIGIOUS.length)} state affiliation combinations.`,
});

export default function ReligiousPage() {
  const byState = {};
  for (const r of RELIGIOUS) {
    (byState[r.state] = byState[r.state] || []).push(r);
  }
  const stateCodes = Object.keys(byState).sort((a, b) => a.localeCompare(b));
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by religious affiliation" }], "/religious"),
    collectionPageNode({
      pagePath: "/religious",
      name: "Preschools by religious affiliation",
      description: `${formatNumber(RELIGIOUS.length)} state affiliation combinations (private schools only).`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/religious#religious",
        name: `Top 100 affiliations by preschool count`,
        items: RELIGIOUS.slice(0, 100).map((r) => ({ url: religiousUrl(r.religious, r.state), name: `${r.religious} preschools in ${STATE_NAMES[r.state] || r.state} — ${formatNumber(r.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / Religious Affiliation</p>
          <h1>Preschools by religious affiliation</h1>
          <p className="sub">{formatNumber(RELIGIOUS.length)} state affiliation combinations with 3 or more private preschools, grouped by state.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} affiliations)
              </h2>
              <div className="chip-grid">
                {byState[st].map((r) => (
                  <Link className="chip" key={`${r.religiousSlug}-${r.state}`} href={religiousUrl(r.religious, r.state)}>
                    {r.religious} <small>({formatNumber(r.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            Religious-affiliation pages cover private schools only, because
            affiliation is recorded in the NCES Private School Universe
            Survey ({DATA_DATES.nces}). Each combination has 3 or more
            schools.
          </p>
        </div>
      </section>
    </>
  );
}
