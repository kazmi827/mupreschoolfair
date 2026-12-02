import Link from "next/link";
import { DATA_DATES, SITE_URL, STATE_NAMES, breadcrumbNodes, collectionPageNode, formatNumber, itemListNode, jsonLdGraph, pageMeta, titleCase } from "@/lib/preschools";
import { districtUrl, getAllDistricts } from "@/lib/districts";

const DISTRICTS = getAllDistricts(1);
const TOTAL_PREK = DISTRICTS.reduce((s, d) => s + (d.prek || 0), 0);
const ONE_SCHOOL = DISTRICTS.filter((d) => d.count === 1).length;

export const metadata = pageMeta("/districts", {
  title: `Preschools by School District — ${formatNumber(DISTRICTS.length)} | My Preschool Fair`,
  description:
    `Browse public schools with pre-K programs in ${formatNumber(DISTRICTS.length)} US school districts, grouped by state.`,
});

export default function DistrictsPage() {
  const byState = {};
  for (const d of DISTRICTS) {
    (byState[d.state] = byState[d.state] || []).push(d);
  }
  const stateCodes = Object.keys(byState).sort(
    (a, b) => byState[b].length - byState[a].length || a.localeCompare(b)
  );
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "Preschools by school district" }], "/districts"),
    collectionPageNode({
      pagePath: "/districts",
      name: "Preschools by school district",
      description: `${formatNumber(DISTRICTS.length)} school districts with public pre-K programs.`,
      itemList: itemListNode({
        id: `${SITE_URL}/districts#districts`,
        name: `Largest school districts by pre-K school count`,
        items: DISTRICTS.slice(0, 100).map((d) => ({ url: districtUrl(d), name: `${titleCase(d.name)}, ${d.state} — ${formatNumber(d.count)} schools` })),
      }),
    }),
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / School districts</p>
          <h1>Preschools by school district</h1>
          <p className="sub">{formatNumber(DISTRICTS.length)} US school districts with public pre-K programs, grouped by state.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="answer-box">
            <span className="answer-label">The short answer</span>
            <p>
              <strong>{formatNumber(DISTRICTS.length)} school districts</strong> run{" "}
              <strong>{formatNumber(TOTAL_PREK)} pre-K pupils</strong> in public
              schools in this directory. The largest is{" "}
              <Link href={districtUrl(DISTRICTS[0])}>{titleCase(DISTRICTS[0].name)}, {DISTRICTS[0].state}</Link>, with{" "}
              {formatNumber(DISTRICTS[0].count)} schools.
            </p>
            <span className="answer-src">
              Source: National Center for Education Statistics, Common Core
              of Data ({DATA_DATES.nces})
            </span>
          </div>
          {stateCodes.map((st) => (
            <div key={st} style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 20 }}>
                {STATE_NAMES[st] || st} ({formatNumber(byState[st].length)} districts)
              </h2>
              <div className="chip-grid">
                {byState[st].map((d) => (
                  <Link className="chip" key={d.slug} href={districtUrl(d)}>
                    {titleCase(d.name)}, {d.state} <small>({formatNumber(d.count)})</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <p className="data-note" style={{ marginTop: 16 }}>
            District pages cover public schools with a pre-K program only
            (National Center for Education Statistics, Common Core of Data,{" "}
            {DATA_DATES.nces}). Private schools and Head Start centers have
            no school district in the source data, so they are not listed
            here — find them on the city, ZIP and state pages instead.{" "}
            {formatNumber(ONE_SCHOOL)} of the {formatNumber(DISTRICTS.length)}{" "}
            districts have a single pre-K school in this directory.
          </p>
        </div>
      </section>
    </>
  );
}
