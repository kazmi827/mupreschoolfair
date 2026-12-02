import Link from "next/link";
import { DATA_DATES, STATE_NAMES, formatNumber, getAllPrograms, jsonLdGraph, breadcrumbNodes, collectionPageNode, itemListNode, pageMeta, programUrl } from "@/lib/preschools";

const PROGRAMS = getAllPrograms();

export const metadata = pageMeta("/programs", {
  title: `Preschools by Program Type — ${formatNumber(PROGRAMS.length)} Programs | My Preschool Fair`,
  description:
    `Browse private preschools and pre-K programs by program type — Montessori, Regular, early-childhood centers and more — in ${formatNumber(PROGRAMS.length)} state program combinations.`,
});

export default function ProgramsPage() {
  const byState = {};
  for (const p of PROGRAMS) {
    (byState[p.state] = byState[p.state] || []).push(p);
  }
  const stateCodes = Object.keys(byState).sort((a, b) => a.localeCompare(b));
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by program type" }], "/programs"),
    collectionPageNode({
      pagePath: "/programs",
      name: "Preschools by program type",
      description: `${formatNumber(PROGRAMS.length)} state program-type combinations (private schools only).`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/programs#programs",
        name: `Top 100 program types by preschool count`,
        items: PROGRAMS.slice(0, 100).map((p) => ({ url: programUrl(p.program, p.state), name: `${p.program} preschools in ${STATE_NAMES[p.state] || p.state} — ${formatNumber(p.count)} preschools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / Programs</p>
          <h1>Preschools by program type</h1>
          <p className="sub">{formatNumber(PROGRAMS.length)} state program-type combinations with 3 or more private preschools, grouped by state.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} program types)
              </h2>
              <div className="chip-grid">
                {byState[st].map((p) => (
                  <Link className="chip" key={`${p.programSlug}-${p.state}`} href={programUrl(p.program, p.state)}>
                    {p.program} <small>({formatNumber(p.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            Program-type pages cover private schools only, because program
            type is recorded in the NCES Private School Universe Survey (
            {DATA_DATES.nces}). Each combination has 3 or more schools.
          </p>
        </div>
      </section>
    </>
  );
}
