import Link from "next/link";
import { DATA_DATES, STATE_NAMES, formatNumber, getAllZips, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, zipUrl } from "@/lib/preschools";

const ZIPS = getAllZips(2);

export const metadata = pageMeta("/zips", {
  title: `Preschools by ZIP Code — ${formatNumber(ZIPS.length)} ZIP Codes | My Preschool Fair`,
  description:
    `Browse preschools and pre-K programs in ${formatNumber(ZIPS.length)} US ZIP codes with 2 or more preschools, grouped by state.`,
});

export default function ZipsPage() {
  const byState = {};
  for (const z of ZIPS) {
    (byState[z.state] = byState[z.state] || []).push(z);
  }
  const stateCodes = Object.keys(byState).sort(
    (a, b) => byState[b].length - byState[a].length || a.localeCompare(b)
  );
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by ZIP code" }], "/zips"),
    collectionPageNode({
      pagePath: "/zips",
      name: "Preschools by ZIP code",
      description: `${formatNumber(ZIPS.length)} ZIP codes with 2 or more preschools.`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/zips#zips",
        name: `Top 100 ZIP codes by preschool count`,
        items: ZIPS.slice(0, 100).map((z) => ({ url: zipUrl(z.zip), name: `ZIP ${z.zip}, ${z.state} — ${formatNumber(z.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / ZIP Codes</p>
          <h1>Preschools by ZIP code</h1>
          <p className="sub">{formatNumber(ZIPS.length)} US ZIP codes with 2 or more preschools, grouped by state.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} ZIP codes)
              </h2>
              <div className="chip-grid">
                {byState[st].map((z) => (
                  <Link className="chip" key={`${z.zip}-${z.state}`} href={zipUrl(z.zip)}>
                    {z.zip} <small>({formatNumber(z.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            ZIP pages cover every ZIP code with 2 or more preschools in the
            directory. A ZIP code that spans states is listed under the state
            holding the most schools in it. Sources: National Center for
            Education Statistics, Private School Universe Survey and Common
            Core of Data ({DATA_DATES.nces}); Head Start, U.S. Department
            of Health and Human Services ({DATA_DATES.hs}).
          </p>
        </div>
      </section>
    </>
  );
}
