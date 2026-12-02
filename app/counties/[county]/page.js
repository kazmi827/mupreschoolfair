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
  findCounty,
  formatNumber,
  getAggregates,
  getPreschoolsByCounty,
  jsonLdGraph,
  pageMeta,
  parseCountyParam,
  pluralize,
  preschoolUrl,
  seoDescription,
  seoTitle,
  titleCase,
} from "@/lib/preschools";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateMetadata({ params }) {
  const { county } = await params;
  const parsed = parseCountyParam(county);
  if (!parsed) return { robots: { index: false, follow: false } };
  const found = findCounty(parsed.countySlug, parsed.state);
  if (!found) return { robots: { index: false, follow: false } };
  const title = seoTitle(
    `Preschools in ${titleCase(found.county)}, ${found.state}`,
    `— ${formatNumber(found.count)} ${pluralize(found.count, "School")} | My Preschool Fair`
  );
  const desc = `${formatNumber(found.count)} preschools and pre-K programs in ${titleCase(found.county)}, ${STATE_NAMES[found.state] || found.state}. See the largest pre-K programs by enrollment and request a tour.`;
  return pageMeta(`/counties/${found.slug}`, { title, description: seoDescription(desc) });
}

export default async function CountyPage({ params }) {
  const { county } = await params;
  const parsed = parseCountyParam(county);
  if (!parsed) notFound();
  const found = findCounty(parsed.countySlug, parsed.state);
  if (!found) notFound();
  const display = `${titleCase(found.county)}, ${found.state}`;
  const stateName = STATE_NAMES[found.state] || found.state;
  const schools = getPreschoolsByCounty(parsed.countySlug, found.state, 50);
  const top = schools[0];
  const topLabel = top ? (top.src === "hs" ? "funded slots" : "pre-K pupils") : "";
  const agg = getAggregates();
  const totalSchools = agg?.total || 55327;
  const prekOnly = agg?.prekOnly || 0;
  const centers = agg?.earlyChildhoodCenters || 0;

  const faqs = [
    {
      q: `How many preschools are in ${display}?`,
      a: `${display} has ${formatNumber(found.count)} preschools and pre-K programs in this directory. The table below lists the ${schools.length} largest by pre-K enrollment.`,
    },
    {
      q: `What is the largest pre-K program in ${display}?`,
      a: top
        ? `The largest pre-K program in ${display} by enrollment is ${top.name}, with ${formatNumber(top.prek)} ${topLabel}${top.total != null ? ` out of ${formatNumber(top.total)} pupils in total` : ""}, teaching grades ${top.lowestGrade} to ${top.highestGrade}.`
        : `Preschool listings for ${display} are loading — check back shortly.`,
    },
    {
      q: `Does this county page list every preschool in ${display}?`,
      a: `It lists every school in ${display} with a known county in the source data. Some public schools have no county assigned in the data — those schools still have their own school page and appear on their city and ZIP pages, just not here.`,
    },
    {
      q: `Are these standalone preschools?`,
      a: `Most are not. Across the directory, ${formatNumber(prekOnly)} of the ${formatNumber(totalSchools)} schools teach pre-K only and ${formatNumber(centers)} are dedicated early-childhood centers; most are schools that also run a pre-K program. Each school page says honestly what kind of school it is.`,
    },
    {
      q: `Does this page show tuition or hours?`,
      a: `No. Tuition, hours, curriculum, capacity, websites, ratings and reviews are not in the source data, so they are never shown here. Use the tour-request form on a school page and ask the school directly.`,
    },
    {
      q: `How do I request a tour at a ${display} preschool?`,
      a: `Open a school page from the table below and fill in the tour-request form with your name, phone number, your child's age and when you would like to start. The school will contact you to arrange a visit.`,
    },
  ];

  const pagePath = `/counties/${found.slug}`;
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([
      { name: "Home", url: "/" },
      { name: "Preschools by county", url: "/counties" },
      { name: `Preschools in ${stateName}`, url: `/states/${found.state}` },
      { name: `Preschools in ${display}` },
    ], pagePath),
    collectionPageNode({
      pagePath,
      name: `Preschools in ${display}`,
      description: `${formatNumber(found.count)} preschools in ${display}.`,
      itemList: {
        "@type": "ItemList",
        "@id": `${SITE_URL}${pagePath}#schools`,
        name: `Largest pre-K programs in ${display}`,
        itemListElement: schools.slice(0, 50).map((s, i) => ({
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
            <Link href="/">Home</Link> / <Link href="/counties">Counties</Link> /{" "}
            <Link href={`/states/${found.state}`}>{stateName}</Link> / Preschools in {display}
          </p>
          <h1>Preschools in {display}</h1>
          <p className="sub">
            {formatNumber(found.count)} preschools in this directory · top
            program: {top ? `${top.name} (${formatNumber(top.prek)} ${topLabel})` : "—"}
          </p>
        </div>
      </div>

      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <div className="answer-box">
              <span className="answer-label">The short answer</span>
              <p>
                <strong>{display}</strong> has{" "}
                <strong>{formatNumber(found.count)} preschools</strong> in
                this directory
                {top && (
                  <>
                    . The largest pre-K program is{" "}
                    <Link href={preschoolUrl(top)}>{top.name}</Link>, with{" "}
                    {formatNumber(top.prek)} {topLabel}
                  </>
                )}
                .
              </p>
              <span className="answer-src">
                Sources: National Center for Education Statistics, Private
                School Universe Survey and Common Core of Data (
                {DATA_DATES.nces}); Head Start, U.S. Department of Health
                and Human Services ({DATA_DATES.hs})
              </span>
            </div>
            <div className="stat-grid" style={{ marginBottom: 8 }}>
              <div className="stat-card accent">
                <strong><StatCounter value={found.count} /></strong>
                <span>preschools in this directory</span>
              </div>
              <div className="stat-card">
                <strong>{stateName}</strong>
                <span>state</span>
              </div>
            </div>

            <h2>Top {schools.length} preschools in {display} by pre-K enrollment</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>School</th><th>City</th><th className="num">Pre-K pupils / slots</th><th className="num">Total pupils</th><th>Grades</th></tr>
                </thead>
                <tbody>
                  {schools.map((s, i) => (
                    <tr key={s.slug}>
                      <td>{i + 1}</td>
                      <td><Link href={preschoolUrl(s)}>{s.name}</Link></td>
                      <td><Link href={cityUrl(s.city, s.state)}>{titleCase(s.city)}</Link></td>
                      <td className="num">{formatNumber(s.prek)}</td>
                      <td className="num">{formatNumber(s.total)}</td>
                      <td>{s.lowestGrade} – {s.highestGrade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Showing the {schools.length} largest pre-K programs in{" "}
              {display} by pre-K enrollment. The directory holds{" "}
              {formatNumber(found.count)} {display} preschools in total.
              County pages list only schools with a known county — some
              public schools have no county assigned in the source data and
              are not listed here.
            </p>
            <p>
              <Link href={`/states/${found.state}`}>
                See all preschools in {stateName} →
              </Link>
            </p>

            <h2>Frequently asked questions</h2>
            <Faq items={faqs} idPrefix="county-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Sources: National Center for Education Statistics, Private
              School Universe Survey and Common Core of Data (
              {DATA_DATES.nces}); Head Start, U.S. Department of Health
              and Human Services ({DATA_DATES.hs}). Head Start figures are
              funded slots, not pupils. Some schools may have closed since
              the data was collected.
            </p>
          </article>

          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm title={`Request a tour in ${display}`} />
              </Reveal>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
