import Link from "next/link";
import { notFound } from "next/navigation";
import Faq from "@/components/Faq";
import Reveal from "@/components/Reveal";
import StatCounter from "@/components/StatCounter";
import InquiryForm from "@/components/InquiryForm";
import {
  DATA_DATES,
  SITE_URL,
  breadcrumbNodes,
  cityDisplay,
  cityUrl,
  collectionPageNode,
  faqPageNode,
  formatNumber,
  formatPhone,
  getPreschool,
  getPreschoolsByCity,
  getPreschoolsByState,
  getStateStats,
  jsonLdGraph,
  pageMeta,
  parsePreschoolParam,
  preschoolUrl,
  seoTitle,
  titleCase,
} from "@/lib/preschools";

export const revalidate = 86400;
export const dynamicParams = true;

function schoolKind(s) {
  if (s.isEarlyChildhood) return "Dedicated early-childhood center";
  if (s.isPrekOnly) return "Pre-K-only school";
  return "Private school with a pre-K program";
}

function jsonLdType(s) {
  if (s.isEarlyChildhood) return "ChildCare";
  if (s.isPrekOnly) return "Preschool";
  return "School";
}

function kindExplanation(s) {
  if (s.isEarlyChildhood) {
    return `${s.name} is a dedicated early-childhood center — its program type is an early-childhood program / child care center, so pre-K is what it does, not an add-on to a K-12 school.`;
  }
  if (s.isPrekOnly) {
    return `${s.name} teaches pre-K only: its lowest and highest grades are both prekindergarten. It is one of only 72 pre-K-only schools in this directory of 12,882.`;
  }
  return `${s.name} is a private school that also runs a pre-K program — it is not a standalone preschool. It teaches grades from ${s.lowestGrade} to ${s.highestGrade}, and its pre-K pupils are part of a larger school of ${formatNumber(s.total)} pupils in total. Most of the 12,882 schools in this directory are like this: a K-12 (or K-8) private school with a pre-K attached.`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const valid = parsePreschoolParam(slug);
  if (!valid) return {};
  const s = getPreschool(valid);
  if (!s) return {};
  const title = seoTitle(
    s.name,
    `— ${cityDisplay(s.city, s.state)} | ${formatNumber(s.prek)} Pre-K Pupils | My Preschool Fair`
  );
  const desc = `${s.name} in ${cityDisplay(s.city, s.state)} has ${formatNumber(s.prek)} pre-K pupils and ${formatNumber(s.total)} pupils in total, grades ${s.lowestGrade}–${s.highestGrade}. ${schoolKind(s)}.`;
  return pageMeta(preschoolUrl(s), { title, description: desc.slice(0, 160) });
}

export default async function PreschoolPage({ params }) {
  const { slug } = await params;
  const valid = parsePreschoolParam(slug);
  if (!valid) notFound();
  const s = getPreschool(valid);
  if (!s) notFound();

  const kind = schoolKind(s);
  const nearby = getPreschoolsByCity(s.city, s.state, 50).filter((x) => x.slug !== s.slug).slice(0, 8);
  const nearbySlugs = new Set(nearby.map((x) => x.slug));
  const inState = getPreschoolsByState(s.state, 50)
    .filter((x) => x.slug !== s.slug && !nearbySlugs.has(x.slug))
    .slice(0, 8);

  const faqs = [
    {
      q: `Does ${s.name} offer pre-K?`,
      a: `Yes. ${s.name} enrolled ${formatNumber(s.prek)} pre-K pupils in the ${DATA_DATES.nces} survey, out of ${formatNumber(s.total)} pupils in total.`,
    },
    {
      q: `How many pre-K pupils does ${s.name} have?`,
      a: `${formatNumber(s.prek)} pre-K pupils, out of ${formatNumber(s.total)} pupils in total at the school.`,
    },
    {
      q: `What grades does ${s.name} teach?`,
      a: `Grades ${s.lowestGrade} to ${s.highestGrade}. ${kindExplanation(s)}`,
    },
    {
      q: `What type of program is ${s.name}?`,
      a: `Its program type is ${s.programType}, and its religious affiliation is ${s.religious}.`,
    },
    {
      q: `Where is ${s.name} located?`,
      a: `${titleCase(s.address)}, ${titleCase(s.city)}, ${s.state} ${s.zip}.${s.phone ? ` Phone: ${formatPhone(s.phone)}.` : " No phone number is listed for this school."}`,
    },
    {
      q: "Does this page show tuition or hours?",
      a: "No. Tuition, hours, curriculum, capacity, a website, ratings and reviews are not in the survey data, so they are never shown here. Use the tour-request form on this page and ask the school directly.",
    },
  ];

  const pagePath = preschoolUrl(s);
  const type = jsonLdType(s);
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([
      { name: "Home", url: "/" },
      { name: `Preschools in ${s.state}`, url: `/states/${s.state}` },
      { name: s.name },
    ]),
    {
      "@type": type,
      "@id": `${SITE_URL}${pagePath}#school`,
      name: s.name,
      url: `${SITE_URL}${pagePath}`,
      address: {
        "@type": "PostalAddress",
        streetAddress: titleCase(s.address),
        addressLocality: titleCase(s.city),
        addressRegion: s.state,
        postalCode: s.zip,
        addressCountry: "US",
      },
      ...(s.phone ? { telephone: formatPhone(s.phone) } : {}),
    },
    faqPageNode(faqs),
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
            <Link href="/">Home</Link> /{" "}
            <Link href={`/states/${s.state}`}>{s.state}</Link> /{" "}
            <Link href={cityUrl(s.city, s.state)}>{titleCase(s.city)}</Link> / {s.name}
          </p>
          <h1>{s.name}</h1>
          <p className="sub">
            {kind} in {cityDisplay(s.city, s.state)} ·{" "}
            {formatNumber(s.prek)} pre-K pupils · grades {s.lowestGrade}–
            {s.highestGrade}
          </p>
          <div className="meta-row">
            <span className="meta-chip">{kind}</span>
            <span className="meta-chip">{s.programType}</span>
            <span className="meta-chip">{s.religious}</span>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <div className="answer-box">
              <span className="answer-label">The short answer</span>
              <p>
                <strong>{s.name}</strong> in {cityDisplay(s.city, s.state)}{" "}
                enrolled <strong>{formatNumber(s.prek)} pre-K pupils</strong>{" "}
                out of {formatNumber(s.total)} pupils in total, teaching
                grades {s.lowestGrade} to {s.highestGrade}. It is a{" "}
                <strong>{kind.toLowerCase()}</strong>.
              </p>
              <span className="answer-src">
                Source: National Center for Education Statistics, Private
                School Universe Survey ({DATA_DATES.nces})
              </span>
            </div>

            <h2>School facts</h2>
            <div className="table-wrap">
              <table>
                <tbody>
                  <tr><th>School</th><td>{s.name}</td></tr>
                  <tr><th>Address</th><td>{titleCase(s.address)}, {titleCase(s.city)}, {s.state} {s.zip}</td></tr>
                  <tr><th>Phone</th><td>{s.phone ? formatPhone(s.phone) : "Not listed"}</td></tr>
                  <tr><th>Pre-K pupils</th><td className="num">{formatNumber(s.prek)}</td></tr>
                  <tr><th>Total pupils</th><td className="num">{formatNumber(s.total)}</td></tr>
                  <tr><th>Grades</th><td>{s.lowestGrade} – {s.highestGrade}</td></tr>
                  <tr><th>Program type</th><td>{s.programType}</td></tr>
                  <tr><th>Religious affiliation</th><td>{s.religious}</td></tr>
                  <tr><th>Kind of school</th><td>{kind}</td></tr>
                </tbody>
              </table>
            </div>

            <h2>What kind of school is this?</h2>
            <p className="lead">{kindExplanation(s)}</p>
            <div className="callout honest">
              <p>
                <strong>Honest note:</strong> this page shows the
                school&apos;s survey record, not a live listing. Tuition,
                hours, curriculum, capacity, a website, ratings and reviews
                are not in the survey data and are never shown here. Confirm
                current enrollment and availability directly with the school
                before visiting.
              </p>
            </div>

            {nearby.length > 0 && (
              <>
                <h2>More preschools in {titleCase(s.city)}, {s.state}</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>School</th><th className="num">Pre-K pupils</th><th>Grades</th></tr>
                    </thead>
                    <tbody>
                      {nearby.map((x) => (
                        <tr key={x.slug}>
                          <td><Link href={preschoolUrl(x)}>{x.name}</Link></td>
                          <td className="num">{formatNumber(x.prek)}</td>
                          <td>{x.lowestGrade} – {x.highestGrade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  <Link href={cityUrl(s.city, s.state)}>
                    See all preschools in {titleCase(s.city)} →
                  </Link>
                </p>
              </>
            )}

            {inState.length > 0 && (
              <>
                <h2>More preschools in {s.state}</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>School</th><th>City</th><th className="num">Pre-K pupils</th></tr>
                    </thead>
                    <tbody>
                      {inState.map((x) => (
                        <tr key={x.slug}>
                          <td><Link href={preschoolUrl(x)}>{x.name}</Link></td>
                          <td>{titleCase(x.city)}</td>
                          <td className="num">{formatNumber(x.prek)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  <Link href={`/states/${s.state}`}>
                    See all preschools in {s.state} →
                  </Link>
                </p>
              </>
            )}

            <h2>Frequently asked questions</h2>
            <Faq items={faqs} idPrefix="school-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Source: National Center for Education Statistics, Private
              School Universe Survey ({DATA_DATES.nces}). Private schools
              only. Some schools may have closed since the survey.
            </p>
          </article>

          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm preschool={s} title={`Request a tour — ${s.name}`} />
              </Reveal>
              <div className="side-card">
                <h3>Visit first, decide after</h3>
                <p>
                  Ask about tuition, hours, availability and the daily
                  routine — none of those are published on this site, and
                  only the school can answer them.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
