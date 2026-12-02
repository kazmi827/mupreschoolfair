#!/usr/bin/env python3
"""Build race/sex enrollment data for My Preschool Fair school pages.

Race/sex breakdowns, from verified official sources already on disk.
No new download, no new page type, no URL changes.

Inputs (all already in the repo):
  site/lib/preschools-data/P-*.json   merged schools (source of truth:
                                      slug/id/src/city/state/prek/total)
  data/ccd_sch_052_2324_l_1a_073124.zip
                                     NCES CCD 2023-24 membership by
                                     race/ethnicity, sex and grade
                                     (Category Set A rows, PK grade only)
  data/pss2324_pu.csv                NCES PSS 2023-24 public-use file
                                     (race counts P310-P332, coed P335,
                                     male pupils P340)

Outputs (site/lib/preschools-data/):
  race/R-<n>.json         race/sex records, each file <= 90,000 bytes.
                          One record per school that has ANY race/sex
                          value:
                            {"s": slug, "k": "ccd",
                             "r": [aian, asian, nhpi, hisp, black,
                                   white, two, nspec],
                             "m": male, "f": female}
                          "r" is in fixed order (see RACE_ORDER below).
                          CCD "r" has 8 entries (7 races + Not Specified);
                          PSS "r" has 7 entries (no Not-Specified race
                          in PSS). A value is null when the source
                          suppressed it -- never shown as 0.
  race-index-<ST>.json    per-state {slug: "R-<n>.json"} maps, same shape
                          as depth-index-<ST>.json.

Suppression rule (NCES-style, mandatory): counts of 0 are real zeros
and are emitted as 0. A blank STUDENT_COUNT in the CCD file (or a
blank PSS cell) is a SUPPRESSED value -- the cell is emitted as null
and any total that depends on it is null too, never a partial sum.
In the CCD file there are no -1 / -2 values (verified: 0 occurrences
in all 11,209,338 rows); blank is the only suppression marker.

Coverage basis -- read this before reusing the numbers:
  CCD: PRE-KINDERGARTEN pupils only (the PK-grade slice of the 052
    cross-tab). Every merged CCD school has exactly 15 PK cross-tab
    cells (7 races x Female/Male + one Not-Specified race / Not-
    Specified sex cell). Race count = Female + Male for that race;
    the Not-Specified cell counts pupils with neither race nor sex
    reported. Sex totals sum the 7 race cells per sex (the
    Not-Specified cell belongs to neither sex total).
    Reconciliation: for the 29,302 schools with all 15 cells
    reported, the cell sum equals the shard pre-K figure exactly
    (0 mismatches); 103 schools have >=1 blank cell.
  PSS: WHOLE-SCHOOL counts for kindergarten and above (K-12), NOT
    pre-K-specific. The 7 race counts sum exactly to NUMSTUDS (the
    K-12 enrolment; pre-K pupils, P150, are NOT in these counts).
    Sex likewise: P340 is male pupils on the same K-12 basis, so
    female = NUMSTUDS - P340. Single-sex schools (P335 = 2 all
    girls / 3 all boys -- mapping verified against school names:
    code 2 names contain "girl" 63x vs "boy" 1x; code 3 contain
    "boy" 35x vs "girl" 2x) get m = 0 / f = NUMSTUDS or the reverse.
    The UI must label PSS figures as whole-school, kindergarten
    and above -- never as the pre-K classroom mix.
  Head Start: NO race/sex source exists -- no records are emitted
    and the section renders nothing for HS schools.

Run:  python3 scripts/build_race_sex_data.py
Takes ~2 minutes (the CCD membership zip is 2.35 GB uncompressed).
"""
import csv
import io
import json
import os
import re
import zipfile
from collections import Counter, defaultdict

BASE = os.path.expanduser("~/workspace/preschool-fair")
DATA = os.path.join(BASE, "data")
OUT = os.path.join(BASE, "site", "lib", "preschools-data")
RACE_DIR = os.path.join(OUT, "race")
MAX_BYTES = 90000

STATES51 = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
    "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
    "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
    "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
    "WV", "WI", "WY",
}

# Fixed race order for the "r" array (CCD adds Not Specified as 8th).
RACE_ORDER = ["AIAN", "Asian", "NHPI", "Hispanic", "Black", "White", "Two+"]

CCD_RACE_COLS = {
    "American Indian or Alaska Native": 0,
    "Asian": 1,
    "Native Hawaiian or Other Pacific Islander": 2,
    "Hispanic/Latino": 3,
    "Black or African American": 4,
    "White": 5,
    "Two or more races": 6,
}

# PSS race-count columns, verified 2026-12-02 against the composite
# percentages P_INDIAN / P_ASIAN / P_PACIFIC / P_HISP / P_BLACK /
# P_WHITE / P_TR (each matched 100% of rows in a 3,000-row sample,
# and 22,510/22,510 for P318 vs P_PACIFIC). The 7 counts sum exactly
# to NUMSTUDS (K-12 enrolment) -- pre-K pupils are not included.
PSS_RACE_COLS = [
    ("P310", 0),  # American Indian / Alaska Native
    ("P316", 1),  # Asian
    ("P318", 2),  # Native Hawaiian / Pacific Islander
    ("P320", 3),  # Hispanic
    ("P325", 4),  # Black
    ("P330", 5),  # White
    ("P332", 6),  # Two or more races
]


def fnum(v):
    """float or None for a CSV numeric field ('' / '.' = missing)."""
    try:
        return float(v) if v not in ("", ".", None) else None
    except (TypeError, ValueError):
        return None


def inum(v):
    f = fnum(v)
    return int(f) if f is not None else None


def load_schools():
    schools = []
    for name in sorted((n for n in os.listdir(OUT)
                        if re.match(r"^P-\d+\.json$", n)),
                       key=lambda n: int(n[2:-5])):
        with open(os.path.join(OUT, name), encoding="utf-8") as f:
            schools.extend(json.load(f))
    schools.sort(key=lambda s: (s["state"], s["city"], s["name"], s["src"]))
    assert len(schools) == 55327, f"expected 55327 schools, got {len(schools)}"
    return schools


# ---------------------------------------------------------------- CCD
def load_ccd_pk_cells(merged_ids):
    """NCES ID -> {(race, sex): count or None} for the PK-grade slice.

    Only 'Category Set A - By Race/Ethnicity; Sex; Grade' rows with
    GRADE = 'Pre-Kindergarten'. Blank STUDENT_COUNT = suppressed
    (None), never 0."""
    cells = defaultdict(dict)
    blank_by_cell = Counter()
    path = os.path.join(DATA, "ccd_sch_052_2324_l_1a_073124.zip")
    z = zipfile.ZipFile(path)
    with z.open("ccd_sch_052_2324_l_1a_073124.csv") as f:
        t = io.TextIOWrapper(f, encoding="utf-8", errors="replace")
        for row in csv.DictReader(t):
            if row["TOTAL_INDICATOR"] != "Category Set A - By Race/Ethnicity; Sex; Grade":
                continue
            if row["GRADE"] != "Pre-Kindergarten":
                continue
            nid = row["NCESSCH"]
            if nid not in merged_ids:
                continue
            key = (row["RACE_ETHNICITY"], row["SEX"])
            v = inum(row["STUDENT_COUNT"])
            if v is None:
                blank_by_cell[key] += 1
            cells[nid][key] = v
    print(f"CCD PK cross-tab: {len(cells)} schools, "
          f"{sum(len(c) for c in cells.values())} cells, "
          f"{sum(blank_by_cell.values())} blank (suppressed)")
    for k in sorted(blank_by_cell):
        print(f"  blank {k}: {blank_by_cell[k]}")
    return dict(cells)


def ccd_record(nid, c):
    """Build one CCD record, or None when nothing is reported."""
    races = [None] * 8
    for race, idx in CCD_RACE_COLS.items():
        f = c.get((race, "Female"))
        m = c.get((race, "Male"))
        if f is not None and m is not None:
            races[idx] = f + m
        # any missing side -> suppressed (None), never a partial sum
    races[7] = c.get(("Not Specified", "Not Specified"))
    male = female = None
    m_cells = [c.get((race, "Male")) for race in CCD_RACE_COLS]
    f_cells = [c.get((race, "Female")) for race in CCD_RACE_COLS]
    if all(v is not None for v in m_cells):
        male = sum(m_cells)
    if all(v is not None for v in f_cells):
        female = sum(f_cells)
    if all(v is None for v in races) and male is None and female is None:
        return None
    return {"r": races, "m": male, "f": female}


# ---------------------------------------------------------------- PSS
def load_pss(merged_ppins):
    """ppin -> {"r": [7 race counts or None], "m":..,"f":..} (union rows).

    Race counts are K-12 (sum to NUMSTUDS); sex is on the same basis.
    P335: 1 = coed, 2 = all girls, 3 = all boys (mapping verified
    against school names, see header). P340 = male pupils (coed
    schools only; blank for single-sex schools)."""
    out = {}
    stats = Counter()
    with open(os.path.join(DATA, "pss2324_pu.csv"), newline="",
              encoding="utf-8", errors="ignore") as f:
        for row in csv.DictReader(f):
            ppin = row["PPIN"]
            if ppin not in merged_ppins:
                continue
            races = [None] * 7
            for col, idx in PSS_RACE_COLS:
                races[idx] = inum(row.get(col))
            nstud = inum(row.get("NUMSTUDS"))
            if nstud is not None:
                s = sum(v for v in races if v is not None)
                if all(v is not None for v in races) and s != nstud:
                    stats["race_sum_mismatch"] += 1
                if any(v is None for v in races):
                    stats["race_blank_cell"] += 1
            male = female = None
            coed = row.get("P335")
            if coed == "1":
                m = inum(row.get("P340"))
                if m is not None and nstud is not None:
                    if 0 <= m <= nstud:
                        male, female = m, nstud - m
                    else:
                        stats["male_gt_total"] += 1
                elif m is None:
                    stats["coed_male_blank"] += 1
            elif coed == "2":  # all girls
                if nstud is not None:
                    male, female = 0, nstud
            elif coed == "3":  # all boys
                if nstud is not None:
                    male, female = nstud, 0
            else:
                stats["coed_blank_or_other"] += 1
            if all(v is None for v in races) and male is None and female is None:
                stats["no_data"] += 1
                continue
            out[ppin] = {"r": races, "m": male, "f": female}
    print(f"PSS: {len(out)} union rows with race/sex data")
    for k in sorted(stats):
        print(f"  PSS {k}: {stats[k]}")
    return out


# ---------------------------------------------------------------- build
def main():
    schools = load_schools()
    by_id = {s["id"]: s for s in schools}
    ccd_ids = {s["id"] for s in schools if s["src"] == "ccd"}
    pss_ids = {s["id"] for s in schools if s["src"] == "pss"}

    ccd_cells = load_ccd_pk_cells(ccd_ids)
    pss = load_pss(pss_ids)

    records = {}  # slug -> record
    cov = Counter()
    recon_ok = recon_bad = recon_partial = 0
    for s in schools:
        rec = None
        if s["src"] == "ccd":
            c = ccd_cells.get(s["id"])
            if c:
                rec = ccd_record(s["id"], c)
                if rec:
                    cov["ccd_with_record"] += 1
                    # reconciliation: all 15 cells reported -> sum == prek
                    vals = list(c.values())
                    if all(v is not None for v in vals):
                        if sum(vals) == (s.get("prek") or 0):
                            recon_ok += 1
                        else:
                            recon_bad += 1
                    else:
                        recon_partial += 1
        elif s["src"] == "pss":
            p = pss.get(s["id"])
            if p:
                rec = {"r": p["r"], "m": p["m"], "f": p["f"]}
                cov["pss_with_record"] += 1
        # hs: no source -- no record, never invented
        if rec is not None:
            records[s["slug"]] = {"s": s["slug"],
                                  "k": s["src"],
                                  "r": rec["r"],
                                  "m": rec["m"],
                                  "f": rec["f"]}
    print(f"race/sex records: {len(records)} / {len(schools)} schools")
    print(f"  CCD with record: {cov['ccd_with_record']} / {len(ccd_ids)}")
    print(f"  PSS with record: {cov['pss_with_record']} / {len(pss_ids)}")
    print(f"  HS with record: 0 / {len(schools) - len(ccd_ids) - len(pss_ids)} (no source)")
    print(f"CCD reconciliation (cell sum == shard pre-K pupils): "
          f"exact {recon_ok}, mismatch {recon_bad}, "
          f"partially suppressed {recon_partial}")
    assert recon_bad == 0, f"{recon_bad} CCD schools fail reconciliation!"

    # ---- write race shards (greedy pack, <= 90,000 bytes) ----
    os.makedirs(RACE_DIR, exist_ok=True)
    for name in os.listdir(RACE_DIR):
        if re.match(r"^R-\d+\.json$", name):
            os.remove(os.path.join(RACE_DIR, name))
    race_index = defaultdict(dict)  # state -> {slug: shard file}
    ordered = [records[s["slug"]] for s in schools if s["slug"] in records]
    shard_n, buf, buf_bytes = 1, [], 2
    for rec in ordered:
        item = json.dumps(rec, ensure_ascii=False, separators=(",", ":"))
        add = len(item.encode("utf-8")) + (1 if buf else 0)
        if buf and buf_bytes + add > MAX_BYTES:
            fname = f"R-{shard_n}.json"
            with open(os.path.join(RACE_DIR, fname), "w", encoding="utf-8") as f:
                f.write(json.dumps(buf, ensure_ascii=False, separators=(",", ":")))
            for b in buf:
                race_index[b["s"].rsplit("-", 2)[1].upper()][b["s"]] = fname
            shard_n += 1
            buf, buf_bytes = [], 2
        buf.append(rec)
        buf_bytes += add
    if buf:
        fname = f"R-{shard_n}.json"
        with open(os.path.join(RACE_DIR, fname), "w", encoding="utf-8") as f:
            f.write(json.dumps(buf, ensure_ascii=False, separators=(",", ":")))
        for b in buf:
            race_index[b["s"].rsplit("-", 2)[1].upper()][b["s"]] = fname
    sizes = [os.path.getsize(os.path.join(RACE_DIR, n))
             for n in os.listdir(RACE_DIR) if n.startswith("R-")]
    print(f"race shards: {shard_n}, largest: {max(sizes)} bytes "
          f"(over 90,000: {[s for s in sizes if s > MAX_BYTES]})")
    for st in sorted(STATES51):
        idx = race_index.get(st, {})
        with open(os.path.join(OUT, f"race-index-{st}.json"), "w", encoding="utf-8") as f:
            json.dump(idx, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(f"race-index files: {len(STATES51)}, "
          f"largest: {max(os.path.getsize(os.path.join(OUT, f'race-index-{st}.json')) for st in STATES51)} bytes")

    # ---- spot checks (values copied from source, not from shards) ----
    print("spot checks (source values):")
    for nid in ["020000300216", "010000501616"]:
        s = by_id.get(nid)
        if not s:
            print(f"  {nid}: not in merged set")
            continue
        rec = records.get(s["slug"])
        print(f"  CCD {s['name']} ({s['slug']}), shard prek={s['prek']}: "
              f"r={rec['r']} m={rec['m']} f={rec['f']} "
              f"sum_reported={sum(v for v in rec['r'] if v is not None)}")
    for ppin in ["02001352"]:
        s = by_id.get(ppin)
        rec = records.get(s["slug"])
        print(f"  PSS {s['name']} ({s['slug']}), total={s['total']} prek={s['prek']}: "
              f"r={rec['r']} m={rec['m']} f={rec['f']} "
              f"race_sum={sum(v for v in rec['r'] if v is not None)}")


if __name__ == "__main__":
    main()
