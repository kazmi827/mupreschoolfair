// LicenseSection — presentational only. Renders the matched state
// licensing record for a school, or NOTHING when the school has no
// verified registry match (licensing === null).
//
// PROP CONTRACT
//
// LicenseSection({ licensing })
//   licensing: a record from getLicensing(slug) in lib/licensing.js, or
//   null. Shape (only fields the registry reports for that school are
//   present -- missing stays missing, never shown as 0 or guessed):
//     {
//       s, st: "TX" | "PA" | "VT", lic, typ, cap, asOf,
//       // TX: opId, permit, issued, hours, days, web, email, sub,
//       //     ages, def {h,mh,m,ml,l} (non-zero levels only), insp,
//       //     corr/adv/closed (only when the state flags them "Y")
//       // PA: licIss, licExp, stars, email, sub, neg (only when "Yes")
//       // VT: licStart, licEnd, capAge {inf,tod,pre,sch}, stars,
//       //     accred, hours, sched, preK, vac {inf,tod,pre,sch} + vacAsOf,
//       //     email
//     }
//
// FAIR-PRESENTATION RULES (baked into this component, not the data):
//  - TX deficiency counts are shown exactly as the state publishes
//    them (counts + the state's own risk words), with a link to the
//    state's inspection history. NO safety score, grade or ranking is
//    ever computed from them.
//  - PA Keystone STARS STAR 1 means "participating", not "low
//    quality": the level is labelled with the system name and never
//    presented as a quality judgement. A school with no star level is
//    not rated -- never shown as zero.
//  - "Licensed" means the state issued a license; it is not an
//    endorsement. The section says "Licensed by <agency>, license
//    <number>, as of <date>" -- never "safe", "trusted" or "approved".
//  - No fees or tuition appear anywhere: no licensing registry
//    publishes them.

import { LICENSING_SOURCES, licensingInspectionsUrl, licensingRecordUrl } from "@/lib/licensing";

const DEF_LEVELS = [
  ["h", "High"],
  ["mh", "Medium-High"],
  ["m", "Medium"],
  ["ml", "Medium-Low"],
  ["l", "Low"],
];

const AGE_BANDS = [
  ["inf", "Infants"],
  ["tod", "Toddlers"],
  ["pre", "Preschool"],
  ["sch", "School-age"],
];

function fmtNum(n) {
  return n == null ? null : Number(n).toLocaleString("en-US");
}

function fmtDate(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).split("-");
  if (!y || !m || !d) return String(iso);
  return `${Number(m)}/${Number(d)}/${y}`;
}

function webHref(web) {
  if (!web) return null;
  return /^https?:\/\//i.test(web) ? web : `https://${web}`;
}

function row(label, value) {
  if (value == null || value === "") return null;
  return (
    <tr key={label}>
      <th>{label}</th>
      <td>{value}</td>
    </tr>
  );
}

export default function LicenseSection({ licensing }) {
  if (!licensing) return null;
  const lic = licensing;
  const src = LICENSING_SOURCES[lic.st];
  const recordUrl = licensingRecordUrl(lic);
  const inspectionsUrl = licensingInspectionsUrl(lic);

  const rows = [];

  rows.push(
    row(
      "License status",
      lic.st === "TX"
        ? `Licensed — ${lic.permit || "active license"}${lic.issued ? `, issued ${fmtDate(lic.issued)}` : ""}`
        : lic.st === "PA"
          ? `Licensed${lic.licIss ? `, issued ${fmtDate(lic.licIss)}` : ""}${lic.licExp ? `, expires ${fmtDate(lic.licExp)}` : ""}`
          : `Licensed${lic.licStart ? `, current license ${fmtDate(lic.licStart)}` : ""}${lic.licEnd ? ` to ${fmtDate(lic.licEnd)}` : ""}`
    )
  );
  rows.push(row("License number", lic.lic));
  rows.push(row("License type", lic.typ));
  rows.push(row("Licensed capacity", lic.cap != null ? `${fmtNum(lic.cap)} children` : null));
  if (lic.capAge) {
    const parts = AGE_BANDS.filter(([k]) => lic.capAge[k] != null).map(
      ([k, label]) => `${label}: ${fmtNum(lic.capAge[k])}`
    );
    if (parts.length) rows.push(row("Capacity by age", parts.join(" · ")));
  }
  rows.push(row("Ages served", lic.ages || null));
  rows.push(
    row(
      "Hours",
      lic.hours ? `${lic.hours}${lic.days ? ` (${lic.days})` : ""}` : null
    )
  );
  rows.push(row("Schedule note", lic.sched || null));
  if (lic.web) {
    rows.push(
      row(
        "Website",
        <a href={webHref(lic.web)} target="_blank" rel="noopener noreferrer">
          {lic.web}
        </a>
      )
    );
  }
  if (lic.email) {
    rows.push(
      row(
        "Email",
        <a href={`mailto:${lic.email}`}>{lic.email}</a>
      )
    );
  }
  if (lic.sub != null) {
    rows.push(
      row(
        "Child care subsidy",
        lic.st === "PA"
          ? lic.sub
            ? "Yes — this provider has a subsidy agreement with the state"
            : "No subsidy agreement listed"
          : lic.sub
            ? "Yes — this operation accepts child care subsidies"
            : "No — this operation does not list subsidy acceptance"
      )
    );
  }
  if (lic.preK) {
    rows.push(row("Pre-K program", `Prequalified PreK Program — ${lic.preK}`));
  }
  if (lic.stars) {
    rows.push(
      row(
        lic.st === "PA" ? "Keystone STARS" : "Vermont STARS",
        lic.st === "PA"
          ? `${lic.stars} — participating in Keystone STARS, Pennsylvania's quality rating program`
          : `${lic.stars} — Vermont STARS quality recognition level`
      )
    );
  }
  rows.push(row("Accreditation", lic.accred || null));
  if (lic.vac) {
    const parts = AGE_BANDS.filter(([k]) => lic.vac[k] != null).map(
      ([k, label]) => `${label}: ${fmtNum(lic.vac[k])}`
    );
    if (parts.length) {
      rows.push(
        row(
          "Reported vacancies",
          `${parts.join(" · ")}${lic.vacAsOf ? ` (as reported ${fmtDate(lic.vacAsOf)})` : ""}`
        )
      );
    }
  }
  if (lic.neg) {
    rows.push(row("Negative sanctions", "Yes — as listed by the state"));
  }
  if (lic.corr) rows.push(row("Corrective action", "Yes — as listed by the state"));
  if (lic.adv) rows.push(row("Adverse action", "Yes — as listed by the state"));
  if (lic.closed) rows.push(row("Temporarily closed", "Yes — as listed by the state"));

  const defEntries = lic.def
    ? DEF_LEVELS.filter(([k]) => lic.def[k] != null)
    : [];

  return (
    <>
      <h2>State license record</h2>
      <div className="table-wrap">
        <table>
          <tbody>{rows.filter(Boolean)}</tbody>
        </table>
      </div>

      {defEntries.length > 0 && (
        <>
          <h3>Deficiencies cited, as published by the state</h3>
          <p>
            The Texas Health and Human Services Commission publishes a
            count of deficiencies cited at each inspection, grouped by
            the risk level the state assigns. These counts are shown
            exactly as the state publishes them; they are not a score,
            grade or ranking, and a count alone does not say how serious
            an individual citation was.
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Risk level (state&apos;s words)</th>
                  <th className="num">Deficiencies cited</th>
                </tr>
              </thead>
              <tbody>
                {defEntries.map(([key, label]) => (
                  <tr key={key}>
                    <td>{label}</td>
                    <td className="num">{fmtNum(lic.def[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {lic.insp != null && (
              <>Total inspections on record: {fmtNum(lic.insp)}. </>
            )}
            {inspectionsUrl && (
              <a href={inspectionsUrl} target="_blank" rel="noopener noreferrer">
                See the full inspection and compliance history on the state record →
              </a>
            )}
          </p>
        </>
      )}

      {lic.stars && lic.st === "PA" && (
        <p>
          Keystone STARS is Pennsylvania&apos;s quality rating program.
          STAR 1 means the program is participating in Keystone STARS;
          it is not a low-quality mark. A program with no star level
          listed is not rated, not low quality.
        </p>
      )}

      <p className="data-note">
        Source: {src ? `${src.agency}, ${src.dataset}` : "state licensing registry"}
        , data downloaded {lic.asOf ? fmtDate(lic.asOf) : "December 2026"}.
        License status can change —{" "}
        {recordUrl ? (
          <a href={recordUrl} target="_blank" rel="noopener noreferrer">
            verify the current license on the state record →
          </a>
        ) : (
          "verify the current license with the state."
        )}
      </p>
    </>
  );
}
