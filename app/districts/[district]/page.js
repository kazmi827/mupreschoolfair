import Link from "next/link";
import { notFound } from "next/navigation";
import Faq from "@/components/Faq";
import Reveal from "@/components/Reveal";
import StatCounter from "@/components/StatCounter";
import InquiryForm from "@/components/InquiryForm";
import {
  DATA_DATES,
  SITE_URL,
  STATE_NAMES,
  breadcrumbNodes,
  cityUrl,
  collectionPageNode,
  faqPageNode,
  formatNumber,
  jsonLdGraph,
  pageMeta,
  preschoolUrl,
  seoDescription,
  titleCase,
} from "@/lib/preschools";
import {
  districtDisplay,
  buildDistrictTitle,
  findDistrict,
  getAllDistricts,
  getDistrictCities,
  getDistrictSchools,
  parseDistrictParam,
} from "@/lib/districts";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateMetadata({ params }) {
  const { district } = await params;
  const parsed = parseDistrictParam(district);
  if (!parsed) return { robots: { index: false, follow: false } };
  const found = findDistrict(parsed.slug);
  if (!found) return { robots: { index: false, follow: false } };
  const display = districtDisplay(found);
  const title = buildDistrictTitle(found);
  // Short template (no trailing "See the schools..." clause, which was
  // what always got cut) + word-boundary truncation as a backstop.
  const desc =
    found.count === 1
      ? `1 public school with a pre-K program in ${display}, with ${formatNumber(found.prek)} pre-K pupils in total.`
      : `${formatNumber(found.count)} public schools with pre-K programs in ${display}, with ${formatNumber(found.prek)} pre-K pupils in total.`;
  return pageMeta(`/districts/${found.slug}`, { title, description: seoDescription(desc) });
}

export default async function DistrictPage({ params }) {
  const { district } = await params;
  const parsed = parseDistrictParam(district);
  if (!parsed) notFound();
  const found = findDistrict(parsed.slug);
  if (!found) notFound();
  const display = districtDisplay(found);
  const stateName = STATE_NAMES[found.state] || found.state;
  const schools = getDistrictSchools(found);
  const cities = getDistrictCities(found);
  const top = schools[0];
  const allDistricts = getAllDistricts(1);
  const rank = allDistricts.findIndex((d) => d.slug === found.slug) + 1;

  const faqs = [
    {
      q: `How many pre-K schools are in the ${display} school district?`,
      a: `The ${display} school district has ${formatNumber(found.count)} public school${found.count === 1 ? "" : "s"} with a pre-K program in this directory, enrolling ${formatNumber(found.prek)} pre-K pupils in total. The table below lists ${found.count === 1 ? "the school" : "every school"} by pre-K enrollment.`,
    },
    {
      q: `What is the largest pre-K program in the ${display} school district?`,
      a: top
        ? `The largest pre-K program in the ${display} school district by enrollment is ${top.name} in ${titleCase(top.city)}, with ${formatNumber(top.prek)} pre-K pupils${top.total != null ? ` out of ${formatNumber(top.total)} pupils in total` : ""}.`
        : `Preschool listings for the ${display} school district are loading — check back shortly.`,
    },
    {
      q: `Does this page list private schools or Head Start centers?`,
      a: `No. District pages cover public schools with a pre-K program only, from the National Center for Education Statistics, Common Core of Data (${DATA_DATES.nces}). Private schools and Head Start centers have no school district in the source data, so they are not listed here — find them on the city, ZIP and state pages instead.`,
    },
    {
      q: `Does this page show tuition or hours?`,
      a: `No. Tuition, hours, curriculum, capacity, websites, ratings and reviews are not in the source data, so they are never shown here. Use the tour-request form on a school page and ask the school directly.`,
    },
    {
      q: `How do I request a tour at a ${display} school?`,
      a: `Open a school page from the table below and fill in the tour-request form with your name, phone number, your child's age and when you would like to start. The school will contact you to arrange a visit.`,
    },
  ];

  const pagePath = `/districts/${found.slug}`;
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([
      { name: "Home", url: "/" },
      { name: "Preschools by school district", url: "/districts" },
      { name: `Preschools in ${stateName}`, url: `/states/${found.state}` },
      { name: `Pre-K programs in ${display} school district` },
    ], pagePath),
    collectionPageNode({
      pagePath,
      name: `Pre-K programs in ${display} school district`,
      description: `${formatNumber(found.count)} public schools with pre-K programs in the ${display} school district.`,
      itemList: {
        "@type": "ItemList",
        "@id": `${SITE_URL}${pagePath}#schools`,
        name: `Largest pre-K programs in the ${display} school district`,
        itemListElement: schools.map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}${preschoolUrl(s)}`,
          name: s.name,
        })),
      },
    }),
    faqPageNode(faqs, pagePath),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs">
            <Link href="/">Home</Link> / <Link href="/districts">School districts</Link> /{" "}
            <Link href={`/states/${found.state}`}>{stateName}</Link> / Pre-K programs in {display} school district
          </p>
          <h1>Pre-K programs in {display} school district</h1>
          <p className="sub">
            {formatNumber(found.count)} public {found.count === 1 ? "school" : "schools"} with a pre-K program ·{" "}
            {formatNumber(found.prek)} pre-K pupils · top
            program: {top ? `${top.name} (${formatNumber(top.prek)} pupils)` : "—"}
          </p>
        </div>
      </div>

      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <div className="answer-box">
              <span className="answer-label">The short answer</span>
              <p>
                The <strong>{display} school district</strong> has{" "}
                <strong>{formatNumber(found.count)} public {found.count === 1 ? "school" : "schools"} with a pre-K program</strong> in
                this directory, enrolling{" "}
                <strong>{formatNumber(found.prek)} pre-K pupils</strong> in total
                {top && (
                  <>
                    . The largest pre-K program is{" "}
                    <Link href={preschoolUrl(top)}>{top.name}</Link>, with{" "}
                    {formatNumber(top.prek)} pre-K pupils
                  </>
                )}
                .
              </p>
              <span className="answer-src">
                Source: National Center for Education Statistics, Common Core
                of Data ({DATA_DATES.nces})
              </span>
            </div>
            <div className="stat-grid" style={{ marginBottom: 8 }}>
              <div className="stat-card accent">
                <strong><StatCounter value={found.count} /></strong>
                <span>public {found.count === 1 ? "school" : "schools"} with a pre-K program</span>
              </div>
              <div className="stat-card">
                <strong><StatCounter value={found.prek} /></strong>
                <span>pre-K pupils in this district</span>
              </div>
              <div className="stat-card">
                <strong>#{formatNumber(rank)}</strong>
                <span>largest district by pre-K school count in the US</span>
              </div>
            </div>

            {found.types.length > 1 && (
              <>
                <h2>Schools by type</h2>
                <ul>
                  {found.types.map(([type, count]) => (
                    <li key={type}>
                      {type} — {formatNumber(count)} {count === 1 ? "school" : "schools"}
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h2>{found.count === 1 ? "School" : `All ${formatNumber(found.count)} schools`} in this district by pre-K enrollment</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>School</th><th>City</th><th>Program type</th><th className="num">Pre-K pupils</th><th className="num">Total pupils</th></tr>
                </thead>
                <tbody>
                  {schools.map((s, i) => (
                    <tr key={s.slug}>
                      <td>{i + 1}</td>
                      <td><Link href={preschoolUrl(s)}>{s.name}</Link></td>
                      <td><Link href={cityUrl(s.city, s.state)}>{titleCase(s.city)}</Link></td>
                      <td>{s.programType}</td>
                      <td className="num">{formatNumber(s.prek)}</td>
                      <td className="num">{formatNumber(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Showing all {formatNumber(found.count)} public {found.count === 1 ? "school" : "schools"} with a pre-K program in the{" "}
              {display} school district, by pre-K enrollment. Private schools
              and Head Start centers have no school district in the source
              data and are not listed here.
            </p>

            {cities.length > 0 && (
              <>
                <h2>Cities in this district</h2>
                <div className="chip-grid">
                  {cities.map((c) => (
                    <Link className="chip" key={`${c.city}-${c.state}`} href={cityUrl(c.city, c.state)}>
                      {titleCase(c.city)}, {c.state} <small>({formatNumber(c.count)})</small>
                    </Link>
                  ))}
                </div>
              </>
            )}
            <p>
              <Link href={`/states/${found.state}`}>
                See all preschools in {stateName} →
              </Link>
              {" · "}
              <Link href="/districts">
                Browse all school districts →
              </Link>
            </p>

            <h2>Frequently asked questions</h2>
            <Faq items={faqs} idPrefix="district-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Source: National Center for Education Statistics, Common Core
              of Data ({DATA_DATES.nces}). District names are shown as
              reported by NCES. Some schools may have closed since the data
              was collected.
            </p>
          </article>

          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm title={`Request a tour in the ${display} school district`} />
              </Reveal>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
