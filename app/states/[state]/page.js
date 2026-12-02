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
  getAggregates,
  getPreschoolsByState,
  getStateStats,
  jsonLdGraph,
  pageMeta,
  pluralize,
  preschoolUrl,
  seoDescription,
  seoTitle,
  titleCase,
} from "@/lib/preschools";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateMetadata({ params }) {
  const { state } = await params;
  const code = String(state).toUpperCase();
  const stats = getStateStats().find((s) => s.state === code);
  if (!stats) return { robots: { index: false, follow: false } };
  const title = seoTitle(
    `Preschools in ${stats.name}`,
    `— ${formatNumber(stats.count)} ${pluralize(stats.count, "School")} | ${formatNumber(stats.prekPupils)} Pre-K Pupils | My Preschool Fair`
  );
  const desc = `${formatNumber(stats.count)} preschools and pre-K programs in ${stats.name} with ${formatNumber(stats.prekPupils)} pre-K pupils. See the top cities and the 50 largest pre-K programs.`;
  return pageMeta(`/states/${code}`, { title, description: seoDescription(desc) });
}

export default async function StatePage({ params }) {
  const { state } = await params;
  const code = String(state).toUpperCase();
  const stats = getStateStats().find((s) => s.state === code);
  if (!stats) notFound();
  const name = STATE_NAMES[code] || stats.name;
  const schools = getPreschoolsByState(code, 50);
  const ranked = getStateStats();
  const rank = ranked.findIndex((s) => s.state === code) + 1;
  const top = schools[0];
  const topCity = stats.topCities?.[0];
  const agg = getAggregates();
  const totalSchools = agg?.total || 55327;
  const prekOnly = agg?.prekOnly || 0;
  const centers = agg?.earlyChildhoodCenters || 0;
  const share = ((stats.count / totalSchools) * 100).toFixed(1);
  const topLabel = top ? (top.src === "hs" ? "funded slots" : "pre-K pupils") : "";

  const faqs = [
    {
      q: `How many preschools are in ${name}?`,
      a: `${name} has ${formatNumber(stats.count)} preschools and pre-K programs in this directory — about ${share}% of the ${formatNumber(totalSchools)} nationwide — with ${formatNumber(stats.prekPupils)} pre-K pupils in total. That puts ${name} at #${rank} of 51 states by preschool count. The breakdown is ${formatNumber(stats.pss || 0)} private schools, ${formatNumber(stats.ccd || 0)} public schools with pre-K, and ${formatNumber(stats.hs || 0)} Head Start centers.`,
    },
    {
      q: `What is the largest pre-K program in ${name}?`,
      a: top
        ? `The largest pre-K program in ${name} by enrollment is ${top.name} of ${titleCase(top.city)}, with ${formatNumber(top.prek)} ${topLabel}${top.total != null ? ` out of ${formatNumber(top.total)} pupils in total` : ""}, teaching grades ${top.lowestGrade} to ${top.highestGrade}.`
        : `Preschool listings for ${name} are loading — check back shortly.`,
    },
    {
      q: `Which city in ${name} has the most preschools?`,
      a: topCity
        ? `${titleCase(topCity.city)} leads ${name} with ${formatNumber(topCity.count)} preschools in this directory. The table below lists the top cities in ${name} by preschool count.`
        : `City-level data for ${name} is not in the top-city list.`,
    },
    {
      q: `Are these standalone preschools?`,
      a: `Most are not. Across the directory, ${formatNumber(prekOnly)} of the ${formatNumber(totalSchools)} schools teach pre-K only and ${formatNumber(centers)} are dedicated early-childhood centers; most are schools that also run a pre-K program. Each school page says honestly what kind of school it is.`,
    },
    {
      q: `Does this page show tuition or hours?`,
      a: `No. Tuition, hours, curriculum, capacity, websites, ratings and reviews are not in the survey data, so they are never shown here. Use the tour-request form on a school page and ask the school directly.`,
    },
    {
      q: `How do I request a tour at a ${name} preschool?`,
      a: `Open a school page from the table below and fill in the tour-request form with your name, phone number, your child's age and when you would like to start. The school will contact you to arrange a visit.`,
    },
  ];

  const pagePath = `/states/${code}`;
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: `Preschools in ${name}` }], pagePath),
    collectionPageNode({
      pagePath,
      name: `Preschools in ${name} (${code})`,
      description: `${formatNumber(stats.count)} preschools · ${formatNumber(stats.prekPupils)} pre-K pupils.`,
      itemList: {
        "@type": "ItemList",
        "@id": `${SITE_URL}${pagePath}#schools`,
        name: `Largest pre-K programs in ${name}`,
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
            <Link href="/">Home</Link> / <Link href="/states">States</Link> / Preschools in {name}
          </p>
          <h1>Preschools in {name} ({code})</h1>
          <p className="sub">
            {formatNumber(stats.count)} preschools in this directory ·{" "}
            {formatNumber(stats.prekPupils)} pre-K pupils · #{rank} state by
            preschool count
          </p>
        </div>
      </div>

      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <div className="answer-box">
              <span className="answer-label">The short answer</span>
              <p>
                <strong>{name}</strong> has{" "}
                <strong>{formatNumber(stats.count)} preschools</strong> in
                this directory, with{" "}
                <strong>{formatNumber(stats.prekPupils)} pre-K pupils</strong>
                {top && (
                  <>
                    . The largest pre-K program is{" "}
                    <Link href={preschoolUrl(top)}>{top.name}</Link> of{" "}
                    {titleCase(top.city)}, with {formatNumber(top.prek)} {topLabel}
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
                <strong><StatCounter value={stats.count} /></strong>
                <span>preschools in this directory</span>
              </div>
              <div className="stat-card">
                <strong><StatCounter value={stats.prekPupils} /></strong>
                <span>pre-K pupils</span>
              </div>
              <div className="stat-card">
                <strong>#{rank}</strong>
                <span>state by preschool count</span>
              </div>
              <div className="stat-card">
                <strong>{share}%</strong>
                <span>of all {formatNumber(totalSchools)} preschools</span>
              </div>
              <div className="stat-card">
                <strong>{formatNumber(stats.pss || 0)}</strong>
                <span>private schools</span>
              </div>
              <div className="stat-card">
                <strong>{formatNumber(stats.ccd || 0)}</strong>
                <span>public schools with pre-K</span>
              </div>
              <div className="stat-card">
                <strong>{formatNumber(stats.hs || 0)}</strong>
                <span>Head Start centers</span>
              </div>
            </div>

            <h2>How many preschools are in {name}?</h2>
            <p className="lead">
              {name} is home to <strong>{formatNumber(stats.count)}</strong>{" "}
              of the {formatNumber(totalSchools)} preschools in this directory, enrolling{" "}
              <strong>{formatNumber(stats.prekPupils)} pre-K pupils</strong>.
              That is about <strong>{share}% of all the preschools</strong>{" "}
              tracked here, which puts {name} at{" "}
              <strong>#{rank} of 51 states</strong> by preschool count. The
              breakdown is <strong>{formatNumber(stats.pss || 0)} private
              schools</strong>, <strong>{formatNumber(stats.ccd || 0)} public
              schools with pre-K</strong> and <strong>
              {formatNumber(stats.hs || 0)} Head Start centers</strong>.
            </p>
            <p>
              Preschools are not spread evenly across {name}.{" "}
              {topCity ? (
                <>
                  <strong>{titleCase(topCity.city)}</strong> alone holds{" "}
                  {formatNumber(topCity.count)} preschools in this directory.
                  The table below lists the top cities in {name} by
                  preschool count.
                </>
              ) : (
                <>City-level concentration data for {name} is outside the top-city list.</>
              )}
            </p>

            <h2>Top {schools.length} preschools in {name} by pre-K enrollment</h2>
            <p>
              The table below lists the {schools.length} largest pre-K
              programs in {name} by pre-K enrollment. Enrollment is the
              simplest signal of a program&apos;s size — and the school page
              for each one shows its grades, program type and affiliation.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>School</th><th>City</th><th className="num">Pre-K pupils / slots</th><th>Grades</th></tr>
                </thead>
                <tbody>
                  {schools.map((s, i) => (
                    <tr key={s.slug}>
                      <td>{i + 1}</td>
                      <td><Link href={preschoolUrl(s)}>{s.name}</Link></td>
                      <td>{titleCase(s.city)}</td>
                      <td className="num">{formatNumber(s.prek)}</td>
                      <td>{s.lowestGrade} – {s.highestGrade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Showing the {schools.length} largest pre-K programs in {name}{" "}
              by pre-K enrollment. The directory holds{" "}
              {formatNumber(stats.count)} {name} preschools in total.
            </p>

            {stats.topCities?.length > 0 && (
              <>
                <h2>Which cities in {name} have the most preschools?</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>City</th><th className="num">Preschools</th></tr>
                    </thead>
                    <tbody>
                      {stats.topCities.map((t) => (
                        <tr key={t.city}>
                          <td>
                            <Link href={cityUrl(t.city, code)}>
                              {titleCase(t.city)}
                            </Link>
                          </td>
                          <td className="num">{formatNumber(t.count)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <h2>Frequently asked questions</h2>
            <Faq items={faqs} idPrefix="state-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Sources: National Center for Education Statistics, Private
              School Universe Survey and Common Core of Data (
              {DATA_DATES.nces}); Head Start, U.S. Department of Health
              and Human Services ({DATA_DATES.hs}). Pre-K pupil counts
              cover private and public schools only; Head Start figures are
              funded slots. Some schools may have closed since the data was
              collected.
            </p>
          </article>

          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm title={`Request a tour in ${name}`} />
              </Reveal>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
