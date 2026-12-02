// DepthSections — presentational helpers for deeper school pages.
// These components RENDER ONLY. They never fetch, look up or compute
// directory data: every number arrives as a prop, already computed by
// the integrator (page.js). A row whose value is null/undefined is
// omitted — never shown as 0, never guessed.
//
// PROP CONTRACTS
//
// DataDepthTable({ school, depth })
//   school: {
//     src: "pss" | "ccd" | "hs",   // "hs" -> "funded slots" wording
//     prek: number|null,           // pre-K pupils (or funded slots, hs)
//     total: number|null,          // total pupils (null for Head Start)
//   }
//   depth: {
//     ratio: number|null,          // pupils per teacher, e.g. 12.4
//     grades: { [gradeLabel]: number|null } | null,
//                                 // e.g. { "Pre-K": 24, "K": 30, "1": 28 }
//                                 // one row per grade with a value
//     freeLunchPct: number|null,        // % pupils on free lunch, 0-100
//     reducedLunchPct: number|null,     // % pupils on reduced-price lunch
//     freeReducedLunchPct: number|null, // % on free OR reduced lunch
//     prekSharePct: number|null,        // pre-K pupils as % of total
//   }
//   Renders null when depth has no present value at all.
//
// AreaContext({ school, area, stateAgg })
//   school: {
//     name: string,
//     src: "pss" | "ccd" | "hs",
//     city: string, state: string,   // e.g. "Austin", "TX"
//     prek: number|null,
//     total: number|null,
//     ratio: number|null,
//   }
//   area: {
//     scope: "city" | "county",      // which area the medians cover
//     scopeName: string,             // e.g. "Austin" or "Travis County"
//     schoolCount: number,           // preschools in this area (the "Y")
//     medianPrek: number|null,
//     medianTotal: number|null,
//     medianRatio: number|null,
//   }
//   stateAgg: {
//     state: string,                 // e.g. "TX"
//     schoolCount: number,           // preschools in the state
//     medianPrek: number|null,
//     medianTotal: number|null,
//     medianRatio: number|null,
//   }
//   A comparison row renders when at least one of its three cells has a
//   value; missing cells show an em dash. Medians are computed from this
//   directory's own data — the caption says so.

function fmtNum(n) {
  return n == null ? null : Number(n).toLocaleString("en-US");
}

function fmtPct(n) {
  return n == null ? null : `${Number(n).toFixed(1)}%`;
}

function fmtRatio(n) {
  return n == null ? null : `${Number(n).toFixed(1)} : 1`;
}

function cell(value) {
  return value == null ? "—" : value;
}

export function DataDepthTable({ school, depth }) {
  const s = school || {};
  const d = depth || {};
  const isHs = s.src === "hs";
  const prekWord = isHs ? "funded slots" : "pre-K pupils";

  const rows = [];

  if (d.ratio != null) {
    rows.push({
      label: "Student-teacher ratio",
      value: `${fmtRatio(d.ratio)} (${fmtNum(d.ratio)} pupils per teacher)`,
    });
  }

  const grades = d.grades || {};
  Object.entries(grades).forEach(([grade, count]) => {
    if (count != null) {
      rows.push({
        label: `Pupils in ${grade}`,
        value: fmtNum(count),
        numeric: true,
      });
    }
  });

  if (d.freeLunchPct != null) {
    rows.push({
      label: "Pupils on free lunch",
      value: fmtPct(d.freeLunchPct),
      numeric: true,
    });
  }
  if (d.reducedLunchPct != null) {
    rows.push({
      label: "Pupils on reduced-price lunch",
      value: fmtPct(d.reducedLunchPct),
      numeric: true,
    });
  }
  if (d.freeReducedLunchPct != null) {
    rows.push({
      label: "Pupils on free or reduced-price lunch",
      value: fmtPct(d.freeReducedLunchPct),
      numeric: true,
    });
  }
  if (d.prekSharePct != null) {
    rows.push({
      label: `Pre-K share of total pupils`,
      value: fmtPct(d.prekSharePct),
      numeric: true,
    });
  }

  // Nothing to show: render nothing rather than an empty table.
  if (rows.length === 0) return null;

  return (
    <div className="depth-table">
      <div className="table-wrap">
        <table>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th>{row.label}</th>
                <td className={row.numeric ? "num" : ""}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="data-note">
        Figures on this page describe the same school as the facts table
        above. {isHs && `${prekWord} are funded places, not enrolled pupils. `}
        Percentages are shares of the school&apos;s total pupils.
      </p>
    </div>
  );
}

export function AreaContext({ school, area, stateAgg }) {
  const s = school || {};
  const a = area || {};
  const st = stateAgg || {};
  const isHs = s.src === "hs";
  const prekWord = isHs ? "funded slots" : "Pre-K pupils";
  const scopeWord = a.scope === "county" ? "county" : "city";

  const compareRows = [
    {
      label: prekWord,
      mine: fmtNum(s.prek),
      area: fmtNum(a.medianPrek),
      state: fmtNum(st.medianPrek),
    },
    {
      label: "Total pupils",
      mine: fmtNum(s.total),
      area: fmtNum(a.medianTotal),
      state: fmtNum(st.medianTotal),
    },
    {
      label: "Student-teacher ratio",
      mine: fmtRatio(s.ratio),
      area: fmtRatio(a.medianRatio),
      state: fmtRatio(st.medianRatio),
    },
  ].filter((row) => row.mine != null || row.area != null || row.state != null);

  if (compareRows.length === 0 && a.schoolCount == null && st.schoolCount == null) {
    return null;
  }

  const areaLabel = a.scopeName
    ? `${a.scopeName} ${scopeWord}`
    : `this ${scopeWord}`;

  return (
    <div className="area-context">
      {a.schoolCount != null && (
        <p className="lead">
          {s.name ? <strong>{s.name}</strong> : "This school"} is one of{" "}
          <strong>{fmtNum(a.schoolCount)}</strong> preschools in{" "}
          {a.scopeName || `this ${scopeWord}`}
          {st.schoolCount != null && (
            <>
              {" "}and one of <strong>{fmtNum(st.schoolCount)}</strong> in{" "}
              {st.state || s.state}
            </>
          )}
          .
        </p>
      )}

      {compareRows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>How this school compares</th>
                <th className="num">This school</th>
                <th className="num">{a.scopeName ? `${a.scopeName} median` : "Area median"}</th>
                <th className="num">{st.state ? `${st.state} median` : "State median"}</th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map((row) => (
                <tr key={row.label}>
                  <th>{row.label}</th>
                  <td className="num" data-label="This school">{cell(row.mine)}</td>
                  <td className="num" data-label={a.scopeName ? `${a.scopeName} median` : "Area median"}>{cell(row.area)}</td>
                  <td className="num" data-label={st.state ? `${st.state} median` : "State median"}>{cell(row.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="data-note">
        Medians are computed from this directory&apos;s own data
        {a.scopeName ? ` for ${areaLabel}` : ""} and the state — they are
        not national benchmarks. A median is the middle school when all
        schools are lined up by size, so half the schools are bigger and
        half are smaller.
      </p>
    </div>
  );
}
