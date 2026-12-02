// RaceSexSection — presentational only, renders a race/sex
// enrollment breakdown for one school page. It RENDERS ONLY: every
// number arrives as a prop, already computed by
// scripts/build_race_sex_data.py. It never fetches, looks up or
// computes directory data, and it never invents a value.
//
// PROP CONTRACT
//
// RaceSexSection({ school, raceSex })
//   school: {
//     src: "pss" | "ccd" | "hs",
//     prek: number|null,   // pre-K pupils (CCD) / total pupils basis (PSS)
//     total: number|null,  // total pupils (null for Head Start)
//   }
//   raceSex: {
//     k: "ccd" | "pss",
//     r: [aian, asian, nhpi, hisp, black, white, two, nspec?],
//        // fixed order (RACE_LABELS in lib/raceSex.js). CCD has 8
//        // entries (7 races + Not Specified); PSS has 7. A null entry
//        // is a SUPPRESSED source value -- shown as "Not reported",
//        // never as 0.
//     m: number|null,      // male pupils (same basis as "r")
//     f: number|null,      // female pupils (same basis as "r")
//   }
//
// Renders null when there is nothing to show (no record, Head Start
// schools -- which have no race/sex source -- or a record with no
// reported value at all). Counts of 0 are real reported zeros and
// ARE shown as 0.
//
// Coverage basis, labelled on the page so it cannot be misread:
//   CCD = PRE-KINDERGARTEN pupils only (PK-grade slice of the NCES
//     CCD 052 cross-tab, 2023-24).
//   PSS = WHOLE SCHOOL, kindergarten and above. The survey reports
//     race/sex for K-12 pupils only (the counts sum to the K-12
//     enrolment); pre-K pupils are NOT in these counts, so this is
//     never the pre-K classroom mix.
import { RACE_LABELS } from "@/lib/raceSex";

function fmtNum(n) {
  return n == null ? null : Number(n).toLocaleString("en-US");
}

function fmtPct(n) {
  return n == null ? null : `${Number(n).toFixed(1)}%`;
}

export default function RaceSexSection({ school, raceSex }) {
  const s = school || {};
  const rec = raceSex || {};

  // Head Start has no race/sex source; a missing or empty record
  // means there is nothing honest to show.
  if (s.src === "hs") return null;
  if (!rec || !Array.isArray(rec.r)) return null;
  const hasAnyValue =
    rec.r.some((v) => v != null) || rec.m != null || rec.f != null;
  if (!hasAnyValue) return null;

  const isCcd = rec.k === "ccd" || s.src === "ccd";
  const races = rec.r;

  // Percentages are shares of pupils with a REPORTED value, so
  // suppressed (null) cells never dilute or inflate them. The
  // "Not specified" race (CCD only) is pupils with neither race nor
  // sex reported, so it is shown as a count with no percentage.
  const reportedRaceTotal = races
    .slice(0, 7)
    .reduce((sum, v) => sum + (v != null ? v : 0), 0);
  const reportedRaceCount = races.slice(0, 7).filter((v) => v != null).length;
  const sexTotal =
    rec.m != null && rec.f != null ? rec.m + rec.f : null;

  const raceRows = RACE_LABELS.slice(0, races.length).map((label, i) => {
    const v = races[i];
    const isNotSpecified = i === 7;
    return {
      label,
      value: v == null ? "Not reported" : fmtNum(v),
      pct:
        v == null || isNotSpecified || reportedRaceTotal === 0
          ? null
          : fmtPct((v / reportedRaceTotal) * 100),
      numeric: v != null,
    };
  });
  // A "Not specified: 0" row adds nothing -- hide it when it is a
  // reported zero, keep it when it is a real count or not reported.
  const visibleRaceRows = raceRows.filter((row, i) => {
    if (i !== 7) return true;
    const v = races[7];
    return v == null || v > 0;
  });

  const sexRows = [
    {
      label: "Female",
      value: rec.f == null ? "Not reported" : fmtNum(rec.f),
      pct:
        rec.f == null || sexTotal == null || sexTotal === 0
          ? null
          : fmtPct((rec.f / sexTotal) * 100),
      numeric: rec.f != null,
    },
    {
      label: "Male",
      value: rec.m == null ? "Not reported" : fmtNum(rec.m),
      pct:
        rec.m == null || sexTotal == null || sexTotal === 0
          ? null
          : fmtPct((rec.m / sexTotal) * 100),
      numeric: rec.m != null,
    },
  ];

  const heading = isCcd
    ? "Pre-K enrollment by race and sex"
    : "Enrollment by race and sex";

  return (
    <>
      <h2>{heading}</h2>
      <p className="lead">
        {isCcd
          ? "Pre-kindergarten pupils only, as reported in the 2023–24 survey."
          : "Whole school — kindergarten and above. These counts cover pupils in kindergarten through grade 12; pre-K pupils are not included, so this is not the pre-K classroom mix."}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{isCcd ? "Pre-K pupils by race" : "Pupils by race"}</th>
              <th className="num">Pupils</th>
              <th className="num">Share</th>
            </tr>
          </thead>
          <tbody>
            {visibleRaceRows.map((row) => (
              <tr key={row.label}>
                <th>{row.label}</th>
                <td className="num">{row.value}</td>
                <td className="num">{row.pct == null ? "—" : row.pct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{isCcd ? "Pre-K pupils by sex" : "Pupils by sex"}</th>
              <th className="num">Pupils</th>
              <th className="num">Share</th>
            </tr>
          </thead>
          <tbody>
            {sexRows.map((row) => (
              <tr key={row.label}>
                <th>{row.label}</th>
                <td className="num">{row.value}</td>
                <td className="num">{row.pct == null ? "—" : row.pct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="data-note">
        Source:{" "}
        {isCcd
          ? "National Center for Education Statistics, Common Core of Data (2023–24 school year), enrollment by race/ethnicity, sex and grade."
          : "National Center for Education Statistics, Private School Universe Survey (2023–24 school year)."}
        {reportedRaceCount < 7 || rec.m == null || rec.f == null
          ? " Some values are not shown because the survey suppressed them — a suppressed value is never shown as 0."
          : " Counts of 0 are reported zeros, not missing data."}{" "}
        Percentages are shares of pupils with a reported race (or sex);
        {isCcd
          ? " the “Not specified” row counts pre-K pupils whose race was not reported."
          : " race and sex counts cover kindergarten and above only."}
      </p>
    </>
  );
}
