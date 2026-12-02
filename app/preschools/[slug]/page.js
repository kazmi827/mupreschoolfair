import Link from "next/link";
import { notFound } from "next/navigation";
import Faq from "@/components/Faq";
import Reveal from "@/components/Reveal";
import StatCounter from "@/components/StatCounter";
import InquiryForm from "@/components/InquiryForm";
import SchoolMap from "@/components/SchoolMap";
import GuideSections from "@/components/GuideSections";
import { AreaContext, DataDepthTable } from "@/components/DepthSections";
import RaceSexSection from "@/components/RaceSexSection";
import LicenseSection from "@/components/LicenseSection";
import {
  DATA_DATES,
  SITE_URL,
  SOURCE_INFO,
  breadcrumbNodes,
  cityDisplay,
  cityUrl,
  faqPageNode,
  formatNumber,
  formatPhone,
  getAggregates,
  getAreaStats,
  getDepth,
  getPreschool,
  getPreschoolsByCity,
  getPreschoolsByState,
  jsonLdGraph,
  pageMeta,
  parsePreschoolParam,
  preschoolUrl,
  seoTitle,
  titleCase,
} from "@/lib/preschools";
import { getRaceSex } from "@/lib/raceSex";
import { getLicensing } from "@/lib/licensing";

export const revalidate = 86400;
export const dynamicParams = true;

// "Pre-K pupils" for PSS/CCD; Head Start prek is funded slots, never pupils.
function prekLabel(s) {
  return s.src === "hs" ? "funded slots" : "pre-K pupils";
}

function ccdKindLabel(programType) {
  switch (programType) {
    case "Alternative School":
      return "Alternative public school";
    case "Career And Technical School":
      return "Career and technical public school";
    case "Special Education School":
      return "Special education public school";
    default:
      return programType; // "Regular public school" / "Charter public school"
  }
}

function hsKind(programType) {
  const hasEhs = programType.includes("Early Head Start");
  const rest = programType.replace(/Early Head Start/g, "");
  const hasHs = rest.includes("Head Start");
  if (hasHs && hasEhs) return "Head Start and Early Head Start center";
  if (hasEhs) return "Early Head Start center";
  return "Head Start center";
}

function schoolKind(s) {
  if (s.src === "hs") return hsKind(s.programType);
  if (s.src === "ccd") {
    if (s.isPrekOnly) return "Pre-K-only public school";
    return `${ccdKindLabel(s.programType)} with a pre-K program`;
  }
  // PSS
  if (s.isEarlyChildhood) return "Dedicated early-childhood center";
  if (s.isPrekOnly) return "Pre-K-only private school";
  return "Private school with a pre-K program";
}

function jsonLdType(s) {
  if (s.src === "hs") return "ChildCare";
  if (s.isEarlyChildhood) return "ChildCare";
  if (s.isPrekOnly) return "Preschool";
  return "School";
}

function kindExplanation(s, agg) {
  const total = agg?.total || 55327;
  const prekOnly = agg?.prekOnly || 0;
  if (s.src === "hs") {
    return `${s.name} is a ${hsKind(s.programType).toLowerCase()} — it offers ${s.programType.toLowerCase()}, with ${formatNumber(s.prek)} funded slots. Head Start slots are funded places, not enrolled pupils, and ages served are inferred from the program type, not reported by the center.`;
  }
  if (s.src === "ccd") {
    if (s.isPrekOnly) {
      return `${s.name} teaches pre-K only: its lowest and highest grades are both prekindergarten. It is one of ${formatNumber(prekOnly)} pre-K-only schools in this directory of ${formatNumber(total)}.`;
    }
    return `${s.name} is a ${ccdKindLabel(s.programType).toLowerCase()} that also runs a pre-K program — it is not a standalone preschool. It teaches grades from ${s.lowestGrade} to ${s.highestGrade}, and its pre-K pupils are part of a larger school of ${formatNumber(s.total)} pupils in total.`;
  }
  if (s.isEarlyChildhood) {
    return `${s.name} is a dedicated early-childhood center — its program type is an early-childhood program / child care center, so pre-K is what it does, not an add-on to a K-12 school.`;
  }
  if (s.isPrekOnly) {
    return `${s.name} teaches pre-K only: its lowest and highest grades are both prekindergarten. It is one of ${formatNumber(prekOnly)} pre-K-only schools in this directory of ${formatNumber(total)}.`;
  }
  return `${s.name} is a private school that also runs a pre-K program — it is not a standalone preschool. It teaches grades from ${s.lowestGrade} to ${s.highestGrade}, and its pre-K pupils are part of a larger school of ${formatNumber(s.total)} pupils in total. Most of the ${formatNumber(total)} schools in this directory are like this: a K-12 (or K-8) school with a pre-K attached.`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const valid = parsePreschoolParam(slug);
  if (!valid) return {};
  const s = getPreschool(valid);
  if (!s) return {};
  const label = prekLabel(s);
  const title = seoTitle(
    s.name,
    `— ${cityDisplay(s.city, s.state)} | ${formatNumber(s.prek)} ${label === "funded slots" ? "Funded Slots" : "Pre-K Pupils"} | My Preschool Fair`
  );
  const desc =
    s.src === "hs"
      ? `${s.name} in ${cityDisplay(s.city, s.state)} is a ${hsKind(s.programType).toLowerCase()} with ${formatNumber(s.prek)} funded slots, ages ${s.ages}. ${schoolKind(s)}.`
      : `${s.name} in ${cityDisplay(s.city, s.state)} has ${formatNumber(s.prek)} pre-K pupils${s.total != null ? ` and ${formatNumber(s.total)} pupils in total` : ""}, grades ${s.lowestGrade}–${s.highestGrade}. ${schoolKind(s)}.`;
  return pageMeta(preschoolUrl(s), { title, description: desc.slice(0, 160) });
}

export default async function PreschoolPage({ params }) {
  const { slug } = await params;
  const valid = parsePreschoolParam(slug);
  if (!valid) notFound();
  const s = getPreschool(valid);
  if (!s) notFound();

  const agg = getAggregates();
  const kind = schoolKind(s);
  const label = prekLabel(s);
  const source = SOURCE_INFO[s.src] || SOURCE_INFO.pss;
  // Depth enrichment (v3): per-school fields + per-area medians.
  // Missing values stay missing — never invented.
  const depth = getDepth(s.slug);
  const raceSex = getRaceSex(s.slug);
  const licensing = getLicensing(s.slug);
  const areaStats = getAreaStats(s.state);
  const citySchools = getPreschoolsByCity(s.city, s.state, 50);
  const nearby = citySchools.filter((x) => x.slug !== s.slug).slice(0, 8);
  // City centroid for the map fallback: average of nearby schools that
  // have real coordinates in the depth data; null when none do.
  let cityLat = null;
  let cityLng = null;
  {
    let sumLat = 0;
    let sumLng = 0;
    let n = 0;
    for (const x of citySchools) {
      const d = getDepth(x.slug);
      if (d && d.lat != null && d.lng != null) {
        sumLat += d.lat;
        sumLng += d.lng;
        n += 1;
      }
    }
    if (n > 0) {
      cityLat = Math.round((sumLat / n) * 10000) / 10000;
      cityLng = Math.round((sumLng / n) * 10000) / 10000;
    }
  }
  const nearbySlugs = new Set(nearby.map((x) => x.slug));
  const inState = getPreschoolsByState(s.state, 50)
    .filter((x) => x.slug !== s.slug && !nearbySlugs.has(x.slug))
    .slice(0, 8);

  const faqs =
    s.src === "hs"
      ? [
          {
            q: `Does ${s.name} offer Head Start?`,
            a: `Yes. ${s.name} is a ${hsKind(s.programType).toLowerCase()} with ${formatNumber(s.prek)} funded slots, listed by the Office of Head Start in ${DATA_DATES.hs}. Funded slots are places the program is funded to fill — they are not enrolled-pupil counts.`,
          },
          {
            q: `How many funded slots does ${s.name} have?`,
            a: `${formatNumber(s.prek)} funded slots.`,
          },
          {
            q: `What ages does ${s.name} serve?`,
            a: `Ages served (by program type): ${s.ages}. Ages are inferred from the program type — Head Start serves ages 3 to 5, Early Head Start serves birth to 3 — they are not reported per center by the source.`,
          },
          {
            q: `What type of program is ${s.name}?`,
            a: `Its program type is ${s.programType}.${s.grantee ? ` The grantee is ${titleCase(s.grantee)}.` : ""}`,
          },
          {
            q: `Where is ${s.name} located?`,
            a: `${titleCase(s.address)}, ${titleCase(s.city)}, ${s.state} ${s.zip}.${s.phone ? ` Phone: ${formatPhone(s.phone)}.` : " No phone number is listed for this center."}`,
          },
          {
            q: `Does this page show tuition or hours?`,
            a: `No. Tuition, curriculum, ratings and reviews are not in the source data, so they are never shown here. Hours, capacity and a website are shown only when a state license record lists them for this center${licensing ? " — see the license section on this page" : " — no license record is shown for this center"}. Use the tour-request form on this page and ask the center directly.`,
          },
        ]
      : [
          {
            q: `Does ${s.name} offer pre-K?`,
            a: `Yes. ${s.name} enrolled ${formatNumber(s.prek)} pre-K pupils in the ${DATA_DATES.nces} survey${s.total != null ? `, out of ${formatNumber(s.total)} pupils in total` : ""}.`,
          },
          {
            q: `How many pre-K pupils does ${s.name} have?`,
            a: `${formatNumber(s.prek)} pre-K pupils${s.total != null ? `, out of ${formatNumber(s.total)} pupils in total at the school` : ""}.`,
          },
          {
            q: `What grades does ${s.name} teach?`,
            a: `Grades ${s.lowestGrade} to ${s.highestGrade}. ${kindExplanation(s, agg)}`,
          },
          {
            q: `What type of program is ${s.name}?`,
            a:
              s.src === "ccd"
                ? `Its program type is ${s.programType}.`
                : `Its program type is ${s.programType}, and its religious affiliation is ${s.religious}.`,
          },
          {
            q: `Where is ${s.name} located?`,
            a: `${titleCase(s.address)}, ${titleCase(s.city)}, ${s.state} ${s.zip}.${s.phone ? ` Phone: ${formatPhone(s.phone)}.` : " No phone number is listed for this school."}`,
          },
          {
            q: `Does this page show tuition or hours?`,
            a: `No. Tuition, curriculum, ratings and reviews are not in the survey data, so they are never shown here. Hours, capacity and a website are shown only when a state license record lists them for this school${licensing ? " — see the license section on this page" : " — no license record is shown for this school"}. Use the tour-request form on this page and ask the school directly.`,
          },
        ];

  // Data-driven FAQs only (at most 2, only when the underlying data exists).
  const cityRow = areaStats?.cities?.[s.city] || null;
  if (depth?.ratio != null) {
    faqs.push({
      q: "What is the student-teacher ratio?",
      a: `${s.name} has a student-teacher ratio of ${depth.ratio} pupils per teacher, computed from the survey's teacher count; it is pupils per full-time-equivalent teacher.`,
    });
  }
  if (cityRow) {
    const cityName = titleCase(s.city);
    let compareAnswer;
    if (s.src === "hs") {
      compareAnswer =
        `${s.name} is one of ${formatNumber(cityRow.n)} preschools in ${cityName}` +
        (cityRow.medSlots != null
          ? `, and the median Head Start center there has ${formatNumber(cityRow.medSlots)} funded slots (this center has ${formatNumber(s.prek)}).`
          : ".") +
        " Funded slots are places the program is funded to fill, not enrolled pupils, so they are not compared with pupil counts.";
    } else {
      const parts = [`${s.name} is one of ${formatNumber(cityRow.n)} preschools in ${cityName}`];
      if (cityRow.medPrek != null)
        parts.push(`the median school there has ${formatNumber(cityRow.medPrek)} pre-K pupils (this school has ${formatNumber(s.prek)})`);
      if (cityRow.medTotal != null && s.total != null)
        parts.push(`the median school has ${formatNumber(cityRow.medTotal)} pupils in total (this school has ${formatNumber(s.total)})`);
      if (cityRow.medRatio != null && depth?.ratio != null)
        parts.push(`the median student-teacher ratio is ${cityRow.medRatio} pupils per teacher (this school is ${depth.ratio})`);
      compareAnswer = `${parts.join("; ")}. Medians are computed from this directory's own data for ${cityName}.`;
    }
    faqs.push({
      q: `How does this school compare with other preschools in ${titleCase(s.city)}?`,
      a: compareAnswer,
    });
  }

  const pagePath = preschoolUrl(s);
  const type = jsonLdType(s);
  // Depth-table props, adapted to the DepthSections contract. Free and
  // reduced lunch are separate fields in the source files only as a
  // combined share (frl), so the separate fields stay null.
  const prekSharePct =
    s.src !== "hs" && s.total
      ? Math.round((s.prek / s.total) * 1000) / 10
      : null;
  const depthForTable = {
    ratio: depth?.ratio ?? null,
    grades: depth?.grades ?? null,
    freeLunchPct: null,
    reducedLunchPct: null,
    freeReducedLunchPct: depth?.frl ?? null,
    prekSharePct,
  };
  const hasDepthRows =
    depthForTable.ratio != null ||
    (depthForTable.grades && Object.keys(depthForTable.grades).length > 0) ||
    depthForTable.freeReducedLunchPct != null ||
    prekSharePct != null;
  // Area comparison: Head Start prek is funded slots, NOT pupils, so its
  // pupil medians are nulled in both the area row and the state aggregate
  // — slots are never compared with a pupil median.
  const isHs = s.src === "hs";
  const countyRow =
    s.county && areaStats?.counties?.[s.county]
      ? areaStats.counties[s.county]
      : null;
  const stateAgg = areaStats
    ? {
        state: s.state,
        schoolCount: areaStats.total.n,
        medianPrek: isHs ? null : areaStats.total.medPrek,
        medianTotal: isHs ? null : areaStats.total.medTotal,
        medianRatio: areaStats.total.medRatio,
      }
    : null;
  const areaSchool = {
    name: s.name,
    src: s.src,
    city: s.city,
    state: s.state,
    prek: s.prek,
    total: s.total,
    ratio: depth?.ratio ?? null,
  };
  const cityArea = cityRow
    ? {
        scope: "city",
        scopeName: s.city,
        schoolCount: cityRow.n,
        medianPrek: isHs ? null : cityRow.medPrek,
        medianTotal: isHs ? null : cityRow.medTotal,
        medianRatio: cityRow.medRatio,
      }
    : null;
  const countyArea = countyRow
    ? {
        scope: "county",
        scopeName: s.county,
        schoolCount: countyRow.n,
        medianPrek: isHs ? null : countyRow.medPrek,
        medianTotal: isHs ? null : countyRow.medTotal,
        medianRatio: countyRow.medRatio,
      }
    : null;
  const guideSchool = {
    name: s.name,
    src: s.src,
    city: s.city,
    state: s.state,
    programType: s.programType,
    lowestGrade: s.lowestGrade,
    highestGrade: s.highestGrade,
    prek: s.prek,
    total: s.total,
    ages: s.ages,
    grantee: s.grantee,
    ratio: depth?.ratio ?? null,
  };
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
      ...(depth?.lat != null && depth?.lng != null
        ? {
            geo: {
              "@type": "GeoCoordinates",
              latitude: depth.lat,
              longitude: depth.lng,
            },
          }
        : {}),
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
            {formatNumber(s.prek)} {label} · grades {s.lowestGrade}–
            {s.highestGrade}
          </p>
          <div className="meta-row">
            <span className="meta-chip">{kind}</span>
            <span className="meta-chip">{s.programType}</span>
            {s.src === "pss" && s.religious && <span className="meta-chip">{s.religious}</span>}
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
                {s.src === "hs" ? (
                  <>
                    is a <strong>{kind.toLowerCase()}</strong> with{" "}
                    <strong>{formatNumber(s.prek)} funded slots</strong>,
                    serving ages {s.ages}
                  </>
                ) : (
                  <>
                    enrolled <strong>{formatNumber(s.prek)} pre-K pupils</strong>{" "}
                    {s.total != null && (
                      <>out of {formatNumber(s.total)} pupils in total, </>
                    )}
                    teaching grades {s.lowestGrade} to {s.highestGrade}. It is a{" "}
                    <strong>{kind.toLowerCase()}</strong>
                  </>
                )}
                .
              </p>
              <span className="answer-src">Source: {source.citation}</span>
            </div>

            <h2>School facts</h2>
            <div className="table-wrap">
              <table>
                <tbody>
                  <tr><th>School</th><td>{s.name}</td></tr>
                  <tr><th>Address</th><td>{titleCase(s.address)}, {titleCase(s.city)}, {s.state} {s.zip}</td></tr>
                  <tr><th>Phone</th><td>{s.phone ? formatPhone(s.phone) : "Not listed"}</td></tr>
                  {s.src === "hs" ? (
                    <tr><th>Funded slots</th><td className="num">{formatNumber(s.prek)}</td></tr>
                  ) : (
                    <tr><th>Pre-K pupils</th><td className="num">{formatNumber(s.prek)}</td></tr>
                  )}
                  {s.total != null && (
                    <tr><th>Total pupils</th><td className="num">{formatNumber(s.total)}</td></tr>
                  )}
                  <tr><th>Grades</th><td>{s.lowestGrade} – {s.highestGrade}</td></tr>
                  <tr><th>Program type</th><td>{s.programType}</td></tr>
                  {s.src === "pss" && (
                    <tr><th>Religious affiliation</th><td>{s.religious}</td></tr>
                  )}
                  {s.src === "hs" && s.ages && (
                    <tr><th>Ages served (by program type)</th><td>{s.ages}</td></tr>
                  )}
                  {s.src === "hs" && s.grantee && (
                    <tr><th>Grantee</th><td>{titleCase(s.grantee)}</td></tr>
                  )}
                  <tr><th>Kind of school</th><td>{kind}</td></tr>
                </tbody>
              </table>
            </div>

            <h2>What kind of school is this?</h2>
            <p className="lead">{kindExplanation(s, agg)}</p>
            <div className="callout honest">
              <p>
                <strong>Honest note:</strong> this page shows the
                school&apos;s {s.src === "hs" ? "center record" : "survey record"}, not a live listing. Tuition,
                curriculum, ratings and reviews
                are not in the {s.src === "hs" ? "source data" : "survey data"} and are never shown here. Hours,
                capacity and a website are shown only when a state license
                record for this school lists them{licensing ? "" : " — no license record is shown for this school"}. Confirm
                current enrollment and availability directly with the {s.src === "hs" ? "center" : "school"}{" "}
                before visiting.
              </p>
            </div>

            <h2>Where is this school?</h2>
            <SchoolMap
              lat={depth?.lat ?? null}
              lng={depth?.lng ?? null}
              name={s.name}
              address={titleCase(s.address)}
              city={titleCase(s.city)}
              state={s.state}
              zip={s.zip}
              cityLat={cityLat}
              cityLng={cityLng}
            />

            {hasDepthRows && (
              <>
                <h2>Enrollment detail</h2>
                <DataDepthTable
                  school={{ src: s.src, prek: s.prek, total: s.total }}
                  depth={depthForTable}
                />
              </>
            )}

            {raceSex && (<RaceSexSection school={s} raceSex={raceSex} />)}

            {licensing && <LicenseSection licensing={licensing} />}

            {cityArea && stateAgg && (
              <>
                <h2>How does this school compare in {titleCase(s.city)}?</h2>
                <AreaContext school={areaSchool} area={cityArea} stateAgg={stateAgg} />
              </>
            )}

            {countyArea && stateAgg && (
              <>
                <h2>How does this school compare in {titleCase(s.county)}?</h2>
                <AreaContext school={areaSchool} area={countyArea} stateAgg={stateAgg} />
              </>
            )}

            <h2>Planning a visit</h2>
            <GuideSections school={guideSchool} />

            {nearby.length > 0 && (
              <>
                <h2>More preschools in {titleCase(s.city)}, {s.state}</h2>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>School</th><th className="num">Pre-K pupils / slots</th><th>Grades</th></tr>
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
                      <tr><th>School</th><th>City</th><th className="num">Pre-K pupils / slots</th></tr>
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
              Source: {source.citation}. Some schools may have closed since
              the data was collected.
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
                  Ask about tuition, availability and the daily
                  routine — none of those are published on this site
                  {licensing ? "(hours, where listed, come from the state license record on this page)" : "(hours are not published here either)"}, and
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
