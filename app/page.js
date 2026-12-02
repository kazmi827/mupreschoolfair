import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import Faq from "@/components/Faq";
import Reveal from "@/components/Reveal";
import StatCounter from "@/components/StatCounter";
import InquiryForm from "@/components/InquiryForm";
import {
  DATA_DATES,
  cityUrl,
  formatNumber,
  getAggregates,
  getAllCities,
  getStateStats,
  getTopCities,
  jsonLdGraph,
  breadcrumbNodes,
  collectionPageNode,
  faqPageNode,
  itemListNode,
  pageMeta,
  titleCase,
} from "@/lib/preschools";

const AGG = getAggregates() || {};
const TOTAL = AGG.total || 55327;
const TOTAL_PREK = AGG.totalPrekPupils || 1962616;
const CENTERS = AGG.earlyChildhoodCenters || 14651;
const PREK_ONLY = AGG.prekOnly || 1513;

const CITIES_COUNT = getAllCities(2).length;

export const metadata = pageMeta("/", {
  title: "My Preschool Fair — 55,327 Preschools & Pre-K Programs in the US",
  description:
    "Search 55,327 preschools and pre-K programs across the US — 1,962,616 pre-K pupils in 51 states. Compare programs by city and state and request a tour.",
});

const FAQS = [
  {
    q: "How many preschools are listed on My Preschool Fair?",
    a: "55,327 preschools and pre-K programs across 51 states: 12,882 private schools with a pre-K program, 29,405 public schools with pre-K, and 13,040 Head Start centers, with 1,962,616 pre-K pupils in total (private + public). Head Start adds 570,646 funded slots. The private and public lists come from the National Center for Education Statistics, 2023–24 school year; Head Start centers come from the U.S. Department of Health and Human Services, December 2026.",
  },
  {
    q: "Are these all standalone preschools?",
    a: "No — and that matters. Only 1,513 of the 55,327 schools teach pre-K only, and 14,651 are dedicated early-childhood centers. Most are schools that run a pre-K program alongside kindergarten and higher grades. Each school page says honestly what kind of school it is.",
  },
  {
    q: "Does the site list public pre-K programs or daycares?",
    a: "Yes — the directory covers private schools with pre-K, public schools with pre-K enrollment, and Head Start / Early Head Start centers. Standalone licensed daycares that are not schools are not listed.",
  },
  {
    q: "Does the site show tuition, hours or ratings?",
    a: "No. The sources do not include tuition, hours, curriculum, capacity, a website, ratings or reviews, so none of those are shown anywhere on this site. Confirm them directly with the school — the tour-request form on each school page is the way to start that conversation.",
  },
  {
    q: "How do I request a tour?",
    a: "Open a school page and fill in the tour-request form with your name, phone number, your child's age and when you would like to start. The school will contact you to arrange a visit.",
  },
  {
    q: "How current is the data?",
    a: "The private and public school data is the 2023–24 school year survey, the latest available. The survey runs every two years and the next release arrives in spring 2027. Head Start center data is December 2026 and refreshes daily. Some schools may have closed since the data was collected — always confirm with the school before visiting.",
  },
];

export default function HomePage() {
  const states = getStateStats();
  const topCities = getTopCities(24);
  const topStates = states.slice(0, 12);

  const jsonLd = jsonLdGraph([
    breadcrumbNodes([{ name: "Home" }], "/"),
    collectionPageNode({
      pagePath: "/",
      name: "My Preschool Fair — Preschools & Pre-K Programs Across the US",
      description: `${formatNumber(TOTAL)} preschools and pre-K programs · ${formatNumber(TOTAL_PREK)} pre-K pupils · 51 states.`,
      itemList: itemListNode({
        id: "https://mypreschoolfair.com/#top-states",
        name: "Top states by preschool count",
        items: topStates.map((s) => ({ url: `/states/${s.state}`, name: `${s.name} — ${formatNumber(s.count)} preschools` })),
      }),
    }),
    faqPageNode(FAQS, "/"),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="hero">
        <div className="container">
          <span className="hero-eyebrow">
            <span className="dot" /> {formatNumber(TOTAL)} preschools · {formatNumber(TOTAL_PREK)} pre-K pupils · 51 states
          </span>
          <h1>
            Find the right <span className="accent">preschool</span> for your
            child
          </h1>
          <p className="hero-sub">
            Search preschools and pre-K programs across the US by
            school name, city or ZIP. Compare real enrollment numbers, then
            request a tour — free for parents, always.
          </p>
          <SearchBox />
          <div className="hero-stats">
            <div className="stat">
              <strong><StatCounter value={TOTAL} /></strong>
              <span>preschools &amp; pre-K programs</span>
            </div>
            <div className="stat">
              <strong><StatCounter value={TOTAL_PREK} /></strong>
              <span>pre-K pupils enrolled</span>
            </div>
            <div className="stat">
              <strong>51</strong>
              <span>states covered</span>
            </div>
            <div className="stat">
              <strong><StatCounter value={CENTERS} /></strong>
              <span>dedicated early-childhood centers</span>
            </div>
          </div>
          <ul className="hero-badges">
            <li>Real enrollment data, not listings</li>
            <li>Private, public &amp; Head Start programs</li>
            <li>Free tour requests for parents</li>
          </ul>
        </div>
      </section>

      <section className="section" id="states">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Browse by state</span>
            <h2>Preschools in every state</h2>
            <p className="lede">
              {states[0]?.name} leads with {formatNumber(states[0]?.count || 0)}{" "}
              preschools, followed by {states[1]?.name} and {states[2]?.name}. Pick a state to see
              its top cities and largest pre-K programs.
            </p>
          </div>
          <div className="card-grid">
            {topStates.map((s) => (
              <div className="card" key={s.state}>
                <h3>
                  <Link href={`/states/${s.state}`}>{s.name}</Link>
                </h3>
                <p>
                  <strong>{formatNumber(s.count)}</strong> preschools ·{" "}
                  {formatNumber(s.prekPupils)} pre-K pupils
                </p>
                <p>
                  Top city:{" "}
                  {s.topCities?.[0] ? (
                    <Link href={cityUrl(s.topCities[0].city, s.state)}>
                      {titleCase(s.topCities[0].city)} ({formatNumber(s.topCities[0].count)})
                    </Link>
                  ) : (
                    "—"
                  )}
                </p>
                <Link className="card-link" href={`/states/${s.state}`}>
                  Browse {s.name} →
                </Link>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 18 }}>
            <Link className="btn btn-secondary" href="/states">
              See all 51 states →
            </Link>
          </p>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Browse by city</span>
            <h2>Cities with the most preschools</h2>
            <p className="lede">
              {titleCase(topCities[0]?.city || "")} has the most preschools of any US city in this
              directory — {formatNumber(topCities[0]?.count || 0)} — followed
              by {titleCase(topCities[1]?.city || "")} and {titleCase(topCities[2]?.city || "")}.
            </p>
          </div>
          <div className="chip-grid">
            {topCities.map((c) => (
              <Link className="chip" key={c.slug} href={cityUrl(c.city, c.state)}>
                {titleCase(c.city)}, {c.state} <small>({formatNumber(c.count)})</small>
              </Link>
            ))}
            <Link className="chip" href="/cities">
              All {formatNumber(CITIES_COUNT)} cities →
            </Link>
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-head center">
            <span className="eyebrow">How it works</span>
            <h2>Three steps to a school visit</h2>
          </div>
          <div className="steps-grid">
            {[
              ["Search", "Search by school name, city or ZIP — or browse your state and city to see every program listed there."],
              ["Compare", "Compare programs on real numbers: pre-K enrollment, total enrollment, grades offered, program type and affiliation."],
              ["Request a tour", "Send a tour request from the school page. The school contacts you to arrange a visit and answer questions."],
              ["Visit & decide", "Visit in person, ask about tuition, hours and availability — none of which are published here — and decide."],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 80}>
                <div className="card">
                  <span className="step-num">{i + 1}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt" id="lead-types">
        <div className="container detail-grid">
          <article className="prose">
            <h2>What parents actually get here</h2>
            <p className="lead">
              Every school page is built from the school&apos;s own survey
              record — its address, phone, pre-K enrollment, total
              enrollment, grades, program type and affiliation. Nothing is
              invented, and nothing is hidden behind a paywall.
            </p>
            <p>
              That honesty has a limit worth knowing: most of the {formatNumber(TOTAL)}{" "}
              schools are schools that also run a pre-K, not
              standalone preschools. Only {formatNumber(PREK_ONLY)} teach pre-K only and {formatNumber(CENTERS)} are
              dedicated early-childhood centers. Each school page says which
              kind it is, so you are never misled.
            </p>
            <p>
              Tuition, hours, curriculum, capacity, websites, ratings and
              reviews are not in the source data, so they are never shown
              here. The tour request is how you get those answers — straight
              from the school.
            </p>
            <h2 id="faq">Frequently asked questions</h2>
            <Faq items={FAQS} idPrefix="home-faq" />
            <p className="data-note" style={{ marginTop: 16 }}>
              Sources: National Center for Education Statistics, Private
              School Universe Survey and Common Core of Data (
              {DATA_DATES.nces}); Head Start, U.S. Department of Health
              and Human Services ({DATA_DATES.hs}). Head Start figures are
              funded slots, not pupils.
            </p>
          </article>
          <aside>
            <div className="sticky-form">
              <Reveal aboveFold>
                <InquiryForm title="Request a tour" />
              </Reveal>
              <div className="side-card">
                <h3>Not sure where to start?</h3>
                <p>
                  Browse your state first — the state page lists its top
                  cities and its 50 largest pre-K programs by enrollment.
                </p>
                <Link href="/states">Browse all states →</Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
