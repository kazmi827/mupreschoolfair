import Link from "next/link";
import { formatNumber, getAllCities, jsonLdGraph, breadcrumbNodes, pageMeta } from "@/lib/preschools";

const CITIES_COUNT = getAllCities(2).length;

export const metadata = pageMeta("/about", {
  title: "About & Methodology — How It's Built | My Preschool Fair",
  description:
    "My Preschool Fair lists 55,327 preschools and pre-K programs — private, public and Head Start — across 51 states. Compare programs and request a tour.",
});

export default function AboutPage() {
  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home", url: "/" }, { name: "About & methodology" }], "/about"),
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
            <h2>What this directory lists</h2>
            <p className="lead">
              My Preschool Fair is a directory of preschools and pre-K
              programs across the US. It lists private schools with a
              pre-K program, public schools with pre-K enrollment, and
              Head Start / Early Head Start centers — 55,327 schools and
              centers in total across 51 states.
            </p>
            <p>
              The directory includes 55,327 schools and centers: 12,882
              private schools that offer nursery / pre-K or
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
              are not listed here. Note that no public schools with pre-K
              enrollment are listed in California, Michigan or Oregon for
              2023–24 — those states are still covered by private
              schools and Head Start centers.
            </p>
            <p>Each school page shows only the fields listed for that school:</p>
            <ul>
              <li>School name, address, city, state and ZIP</li>
              <li>Phone number, where one is listed</li>
              <li>Pre-K enrollment and total enrollment (private and public schools); funded slots for Head Start centers</li>
              <li>Grades offered, lowest to highest</li>
              <li>Program type and, for private schools, religious affiliation</li>
              <li>Head Start grantee and ages served (inferred from program type)</li>
            </ul>
            <p>
              This directory does <strong>not</strong> include tuition, hours,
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
              pre-K program, or a Head Start center. Enrollment changes
              over time, and some schools may have closed — always confirm
              before visiting.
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
              and listings are updated when a change is confirmed.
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
