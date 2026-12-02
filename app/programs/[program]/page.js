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
  findProgram,
  formatNumber,
  getAggregates,
  getPreschoolsByProgram,
  jsonLdGraph,
  pageMeta,
  parseProgramParam,
  pluralize,
  preschoolUrl,
  seoDescription,
  seoTitle,
  titleCase,
} from "@/lib/preschools";

export const revalidate = 86400;
export const dynamicParams = true;

// Title-only short labels: the full NCES label ("Early childhood
// program/child care center", 41 chars) + " Preschools in <State>" runs
// past 65 chars, and seoTitle's word-boundary cut then strips the state
// name entirely. The page heading and body keep the full label; only
// the <title> uses the short form, so the state is always visible.
const PROGRAM_SHORT_LABELS = {
  "Early childhood program/child care center": "Early Childhood",
  "Special program emphasis": "Special Program",
};

// Description label: sentence-case, proper nouns kept ("Montessori").
function programDescLabel(program) {
  const short = PROGRAM_SHORT_LABELS[program] || program;
  return short === "Montessori" ? short : short.toLowerCase();
}

export async function generateMetadata({ params }) {
  const { program } = await params;
  const parsed = parseProgramParam(program);
  if (!parsed) return { robots: { index: false, follow: false } };
  const found = findProgram(parsed.programSlug, parsed.state);
  if (!found) return { robots: { index: false, follow: false } };
  const stateName = STATE_NAMES[found.state] || found.state;
  const label = PROGRAM_SHORT_LABELS[found.program] || found.program;
  const title = seoTitle(
    `${label} Preschools in ${stateName}`,
    `— ${formatNumber(found.count)} ${pluralize(found.count, "School")} | My Preschool Fair`
  );
  const desc = `${formatNumber(found.count)} private ${programDescLabel(found.program)} preschools and pre-K programs in ${stateName}. See the largest pre-K programs by enrollment and request a tour.`;
  return pageMeta(`/programs/${found.programSlug}-${found.state.toLowerCase()}`, { title, description: seoDescription(desc) });
}

export default async function ProgramPage({ params }) {
  const { program } = await params;
  const parsed = parseProgramParam(program);
  if (!parsed) notFound();
  const found = findProgram(parsed.programSlug, parsed.state);
  if (!found) notFound();
  const stateName = STATE_NAMES[found.state] || found.state;
  const display = `${found.program} preschools in ${stateName}`;
  const schools = getPreschoolsByProgram(parsed.programSlug, found.state, 50);
  const top = schools[0];
  const agg = getAggregates();
  const totalSchools = agg?.total || 55327;

  const faqs = [
    {
      q: `How many ${found.program.toLowerCase()} preschools are in ${stateName}?`,
      a: `${stateName} has ${formatNumber(found.count)} private ${found.program.toLowerCase()} preschools and pre-K programs in this directory. The table below lists the ${schools.length} largest by pre-K enrollment.`,
    },
    {
      q: `What is the largest ${found.program.toLowerCase()} pre-K program in ${stateName}?`,
      a: top
        ? `The largest ${found.program.toLowerCase()} pre-K program in ${stateName} by enrollment is ${top.name} of ${titleCase(top.city)}, with ${formatNumber(top.prek)} pre-K pupils out of ${formatNumber(top.total)} pupils in total, teaching grades ${top.lowestGrade} to ${top.highestGrade}.`
        : `Preschool listings for ${display} are loading — check back shortly.`,
    },
    {
      q: `Does this page include public schools or Head Start centers?`,
      a: `No. Program-type pages cover private schools only, because program type is recorded in the NCES Private School Universe Survey. Public schools and Head Start centers have their own school pages and appear on state, city, ZIP and county pages.`,
    },
    {
      q: `Does this page show tuition or hours?`,
      a: `No. Tuition, hours, curriculum, capacity, websites, ratings and reviews are not in the survey data, so they are never shown here. Use the tour-request form on a school page and ask the school directly.`,
    },
    {
      q: `How do I request a tour at a ${display} preschool?`,
      a: `Open a school page from the table below and fill in the tour-request form with your name, phone number, your child's age and when you would like to start. The school will contact you to arrange a visit.`,
    },
  ];

  const pagePath = `/programs/${found.programSlug}-${found.state.toLowerCase()}`;
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([
      { name: "Home", url: "/" },
      { name: "Preschools by program type", url: "/programs" },
      { name: `Preschools in ${stateName}`, url: `/states/${found.state}` },
      { name: display },
    ], pagePath),
    collectionPageNode({
      pagePath,
      name: display,
      description: `${formatNumber(found.count)} ${found.program.toLowerCase()} preschools in ${stateName}.`,
      itemList: {
        "@type": "ItemList",
        "@id": `${SITE_URL}${pagePath}#schools`,
        name: `Largest ${found.program.toLowerCase()} pre-K programs in ${stateName}`,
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
            <Link href="/">Home</Link> / <Link href="/programs">Programs</Link> /{" "}
            <Link href={`/states/${found.state}`}>{stateName}</Link> / {display}
          </p>
          <h1>{display}</h1>
          <p className="sub">
            {formatNumber(found.count)} private {found.program.toLowerCase()} preschools in this directory · top
            program: {top ? `${top.name} (${formatNumber(top.prek)} pre-K pupils)` : "—"}
          </p>
        </div>
      </div>

      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <div className="answer-box">
              <span className="answer-label">The short answer</span>
              <p>
                <strong>{stateName}</strong> has{" "}
                <strong>{formatNumber(found.count)} private {found.program.toLowerCase()} preschools</strong>{" "}
                in this directory
                {top && (
                  <>
                    . The largest pre-K program is{" "}
                    <Link href={preschoolUrl(top)}>{top.name}</Link> of{" "}
                    {titleCase(top.city)}, with {formatNumber(top.prek)} pre-K
                    pupils
                  </>
                )}
                .
              </p>
              <span className="answer-src">
                Source: National Center for Education Statistics, Private
                School Universe Survey ({DATA_DATES.nces})
              </span>
            </div>
            <div className="stat-grid" style={{ marginBottom: 8 }}>
              <div className="stat-card accent">
                <strong><StatCounter value={found.count} /></strong>
                <span>private {found.program.toLowerCase()} preschools in {stateName}</span>
              </div>
              <div className="stat-card">
                <strong>{formatNumber(totalSchools)}</strong>
                <span>preschools in the full directory</span>
              </div>
            </div>

            <h2>Top {schools.length} {found.program.toLowerCase()} preschools in {stateName} by pre-K enrollment</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>School</th><th>City</th><th className="num">Pre-K pupils</th><th className="num">Total pupils</th><th>Grades</th></tr>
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
              Showing the {schools.length} largest {found.program.toLowerCase()}{" "}
              pre-K programs in {stateName} by pre-K enrollment. The
              directory holds {formatNumber(found.count)} such schools in{" "}
              {stateName} in total.
            </p>
            <p>
              <Link href={`/states/${found.state}`}>
                See all preschools in {stateName} →
              </Link>
            </p>

            <h2>Frequently asked questions</h2>
            <Faq items={faqs} idPrefix="program-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Source: National Center for Education Statistics, Private
              School Universe Survey ({DATA_DATES.nces}). Private schools
              only. Some schools may have closed since the survey.
            </p>
          </article>

          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm title={`Request a tour — ${display}`} />
              </Reveal>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
