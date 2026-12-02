import Link from "next/link";
import { DATA_DATES, jsonLdGraph, breadcrumbNodes, pageMeta } from "@/lib/preschools";

export const metadata = pageMeta("/about", {
  title: "About & Methodology — How This Directory Is Built | My Preschool Fair",
  description:
    "My Preschool Fair lists 12,882 private preschools from the National Center for Education Statistics Private School Universe Survey, 2023–24. Learn what is included, what is not, and how to request a correction.",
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
              Every school on this site comes from the National Center for
              Education Statistics (NCES) Private School Universe Survey
              (PSS), 2023–24 school year — the latest survey available. The
              survey runs every two years; the next release, 2025–26, arrives
              in spring 2027.
            </p>
            <p>
              The directory includes the 12,882 private schools in the
              survey that offer nursery / pre-K or run an early-childhood
              program — 603,091 pre-K pupils in total, across 51 states.
              Of those, 1,611 are dedicated early-childhood centers and 72
              teach pre-K only. The rest are private schools that also run a
              pre-K program alongside kindergarten and higher grades.
            </p>
            <h2>What is included — and what is not</h2>
            <p>
              The survey covers private elementary and secondary schools. It
              does <strong>not</strong> include public pre-K programs or
              standalone licensed daycares that are not schools, so those
              are not listed here.
            </p>
            <p>Each school page shows only fields that exist in the survey:</p>
            <ul>
              <li>School name, address, city, state and ZIP</li>
              <li>Phone number, where the survey lists one (4 schools have none listed)</li>
              <li>Pre-K enrollment and total enrollment</li>
              <li>Grades offered, lowest to highest</li>
              <li>Program type and religious affiliation</li>
            </ul>
            <p>
              The survey does <strong>not</strong> include tuition, hours,
              curriculum, capacity, a website, ratings or reviews — so none
              of those are ever shown on this site, and none are invented.
              Confirm tuition, hours and availability directly with the
              school, using the tour-request form on its page.
            </p>
            <h2>How to read a school page honestly</h2>
            <p>
              Most of the 12,882 schools are K-12 or K-8 private schools
              with a pre-K attached — not standalone preschools. Each school
              page says which kind it is: a dedicated early-childhood
              center, a pre-K-only school, or a private school with a pre-K
              program. Enrollment figures are from the 2023–24 survey; some
              schools may have closed since then, and enrollment will have
              changed. Always confirm before visiting.
            </p>
            <h2>City and state pages</h2>
            <p>
              State pages cover all 51 states. City pages cover the top 500
              cities by preschool count (of 4,788 cities in the data). A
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
              Source: National Center for Education Statistics, Private
              School Universe Survey ({DATA_DATES.nces}). This site is a
              directory, not a school, and is not affiliated with NCES.
            </p>
          </article>
          <aside>
            <div className="sticky-form">
              <div className="side-card">
                <h3>At a glance</h3>
                <p>
                  12,882 preschools · 603,091 pre-K pupils · 51 states ·
                  1,611 early-childhood centers · 72 pre-K-only schools.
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
