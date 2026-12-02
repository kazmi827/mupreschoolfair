import Link from "next/link";
import { DATA_DATES, formatNumber, getAllCities, jsonLdGraph, breadcrumbNodes, pageMeta } from "@/lib/preschools";

const CITIES_COUNT = getAllCities(2).length;

export const metadata = pageMeta("/about", {
  title: "About & Methodology — How This Directory Is Built | My Preschool Fair",
  description:
    "My Preschool Fair lists 55,327 preschools and pre-K programs — private schools, public schools with pre-K, and Head Start centers — from the National Center for Education Statistics, 2023–24, and the U.S. Department of Health and Human Services, December 2026. Learn what is included, what is not, and how to request a correction.",
});

export default function AboutPage() {
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "About & methodology" }]),
    {
      "@type": "AboutPage",
      "@id": "https://mypreschoolfair.com/about#about",
      url: "https://mypreschoolfair.com/about",
      name: "About & methodology — My Preschool Fair",
    },
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="page-head">
        <div className="container">
          <p className="breadcrumbs"><Link href="/">Home</Link> / About</p>
          <h1>About &amp; methodology</h1>
          <p className="sub">How this directory is built, what it covers — and what it honestly does not.</p>
        </div>
      </div>
      <section className="section">
        <div className="container detail-grid">
          <article className="prose">
            <h2>Where the data comes from</h2>
            <p className="lead">
              Every school on this site comes from one of three national
              sources: the National Center for Education Statistics (NCES)
              Private School Universe Survey (PSS), 2023–24 school year;
              the NCES Common Core of Data (CCD), 2023–24 school year, for
              public schools with pre-K enrollment; and the Head Start /
              Early Head Start center list from the U.S. Department of
              Health and Human Services, Administration for Children and
              Families, Office of Head Start, December 2026 (refreshed
              daily). The NCES surveys run every two years; the next
              release, 2025–26, arrives in spring 2027.
            </p>
            <p>
              The directory includes 55,327 schools and centers: 12,882
              private schools in the survey that offer nursery / pre-K or
              run an early-childhood program, 29,405 public schools with
              pre-K enrollment, and 13,040 Head Start centers — 1,962,616
              pre-K pupils in total (private + public) plus 570,646 Head
              Start funded slots, across 51 states. Of the total, 14,651
              are dedicated early-childhood centers and 1,513 teach pre-K
              only. The rest are schools that also run a pre-K program
              alongside kindergarten and higher grades.
            </p>
            <h2>What is included — and what is not</h2>
            <p>
              The directory covers private schools with a pre-K program,
              public schools with pre-K enrollment, and Head Start / Early
              Head Start centers. It does <strong>not</strong> include
              standalone licensed daycares that are not schools, so those
              are not listed here. Note that the CCD data has no public
              schools with pre-K enrollment in California, Michigan or
              Oregon for 2023–24 — a reporting quirk in the survey, not a
              gap in coverage: those states are still covered by private
              schools and Head Start centers.
            </p>
            <p>Each school page shows only fields that exist in its source:</p>
            <ul>
              <li>School name, address, city, state and ZIP</li>
              <li>Phone number, where the source lists one</li>
              <li>Pre-K enrollment and total enrollment (private and public schools); funded slots for Head Start centers</li>
              <li>Grades offered, lowest to highest</li>
              <li>Program type and, for private schools, religious affiliation</li>
              <li>Head Start grantee and ages served (inferred from program type)</li>
            </ul>
            <p>
              The sources do <strong>not</strong> include tuition, hours,
              curriculum, capacity, a website, ratings or reviews — so none
              of those are ever shown on this site, and none are invented.
              Confirm tuition, hours and availability directly with the
              school, using the tour-request form on its page.
            </p>
            <h2>How to read a school page honestly</h2>
            <p>
              Most of the 55,327 schools are K-12 or K-8 schools
              with a pre-K attached — not standalone preschools. Each school
              page says which kind it is: a dedicated early-childhood
              center, a pre-K-only school, a private or public school with a
              pre-K program, or a Head Start center. Enrollment figures are
              from the 2023–24 surveys (Head Start: December 2026); some
              schools may have closed since then, and enrollment will have
              changed. Always confirm before visiting.
            </p>
            <h2>City, ZIP, county, program and state pages</h2>
            <p>
              State pages cover all 51 states. City pages cover every city
              with 2 or more preschools ({formatNumber(CITIES_COUNT)} cities
              in the data). ZIP pages cover every ZIP code with 2 or more schools,
              county pages cover every county with 2 or more schools with a
              known county, and program-type and religious-affiliation pages
              cover private-school combinations with 3 or more schools. A
              smaller city may still have schools in the directory — use
              search to find them by name or ZIP.
            </p>
            <h2>Request a correction</h2>
            <p>
              If a school has closed, moved, or its details have changed,
              use the tour-request form on its page and mention the
              correction in the message, or write to the site owner through
              the contact details in the footer. Corrections are checked
              against the survey record and updated when the next survey
              release arrives.
            </p>
            <p className="data-note">
              Sources: National Center for Education Statistics, Private
              School Universe Survey and Common Core of Data (
              {DATA_DATES.nces}); Head Start, U.S. Department of Health
              and Human Services ({DATA_DATES.hs}). This site is a
              directory, not a school, and is not affiliated with NCES or
              HHS.
            </p>
          </article>
          <aside>
            <div className="sticky-form">
              <div className="side-card">
                <h3>At a glance</h3>
                <p>
                  55,327 preschools · 1,962,616 pre-K pupils · 51 states ·
                  14,651 early-childhood centers · 1,513 pre-K-only schools.
                </p>
                <p>
                  <Link href="/states">Browse by state →</Link>
                  <br />
                  <Link href="/cities">Browse by city →</Link>
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
