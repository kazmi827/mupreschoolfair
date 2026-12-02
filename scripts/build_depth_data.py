#!/usr/bin/env python3
"""Build depth data for My Preschool Fair school pages (v3).

Enriches every merged school with NEW per-school fields computed ONLY
from verified official sources, plus per-area aggregate stats.

Inputs (all already in the repo except the two CCD companion files,
downloaded 2026-12-02 from NCES, same 2023-24 v1a release as the
directory/membership files used in v2):
  site/lib/preschools-data/P-*.json   merged schools (source of truth:
                                      slug/id/src/city/state/county/
                                      prek/total/slots)
  data/pss2324_pu.csv                NCES PSS 2023-24 public-use file
  data/ccd_sch_052_2324_l_1a_073124.zip
                                     NCES CCD 2023-24 membership by grade
                                     ("Subtotal 4 - By Grade" rows)
  data/ccd_sch_059_2324_l_1a_073124.zip
                                     NCES CCD 2023-24 school staff (FTE)
  data/ccd_sch_033_2324_l_1a_073124.zip
                                     NCES CCD 2023-24 lunch eligibility
  data/HS_Service_Locations_raw.csv
                                     HHS/ACF Head Start service locations

Outputs (site/lib/preschools-data/):
  depth/D-<n>.json        depth records, each file <= 90,000 bytes.
                          One record per school that has ANY new field:
                            {"s": slug, "lat": 40.1234, "lng": -73.9876,
                             "fte": 12.5, "ratio": 10.6,
                             "grades": {"PK":80,"K":20,"1":15},
                             "frl": 42.3}
                          Keys are omitted when unknown -- never invented.
                            lat/lng : rounded to 4 decimals.
                            fte     : full-time-equivalent teachers.
                            ratio   : total pupils / FTE, 1 decimal,
                                      PSS/CCD only, omitted without FTE.
                            grades  : only non-zero grade enrolments.
                                      PSS keys PK,K,TK,T1,1..12; CCD keys
                                      PK,K,1..12. (TK = transitional
                                      kindergarten, T1 = transitional 1st
                                      grade -- real NCES grades, PSS only.
                                      Ungraded pupils are NOT a grade and
                                      are never included.)
                            frl     : (free + reduced-price lunch pupils)
                                      / total pupils * 100, 1 decimal,
                                      CCD only, omitted when the lunch
                                      file reports blank counts.
                          prekShare is NOT stored (the template computes
                          prek/total from the existing shard fields).
  depth-index-<ST>.json   per-state {slug: "D-<n>.json"} maps.
  area/area-<ST>.json     per-state area stats, each <= 90,000 bytes:
                            {"state": "TX",
                             "total":   [n, nPss, nCcd, nHs,
                                         medPrek, medTotal, medRatio,
                                         medSlots],
                             "cities":   {"Houston": [ ... same 8 ... ]},
                             "counties": {"Harris County": [ ... ]}}
                          Array order is fixed (see above). Cities are
                          keyed by the exact city string as in the
                          shards; counties by county name. Schools with
                          no known county are counted in the state total
                          and their city row only, never in a county row.
                          medPrek/medTotal/medRatio use PSS+CCD schools
                          only; medSlots uses Head Start schools only.
                          A median is null when no school in that area
                          has the value. Medians are computed from the
                          dataset only.

What is deliberately NOT built (no verified source in the repo):
  - CCD lat/lng: the CCD directory file (029) carries no coordinates
    (NCES publishes school coordinates separately via NCES EDGE).
  - PSS free/reduced lunch: PSS does not collect lunch eligibility.
  - Head Start FTE / grades / lunch: the Head Start location file has
    no staffing, grade enrolment or lunch fields (it has funded slots,
    already stored as `prek`/`slots` in the v2 shards).
  - Tuition, hours, website, ratings, reviews: in no source -- never
    invented (same rule as v2).

Run:  python3 scripts/build_depth_data.py
Takes a few minutes (the CCD membership zip is 2.35 GB uncompressed).
Validate with:  python3 scripts/validate_depth_data.py
"""
import csv
import hashlib
import io
import json
import os
import re
import statistics
import zipfile
from collections import Counter, defaultdict

BASE = os.path.expanduser("~/workspace/preschool-fair")
DATA = os.path.join(BASE, "data")
OUT = os.path.join(BASE, "site", "lib", "preschools-data")
DEPTH_DIR = os.path.join(OUT, "depth")
AREA_DIR = os.path.join(OUT, "area")
MAX_BYTES = 90000

STATES51 = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
    "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
    "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
    "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
    "WV", "WI", "WY",
}


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")


def title_case(s):
    s = (s or "").lower()
    return re.sub(r"(^|[\s\-/(])(\w)", lambda m: m.group(1) + m.group(2).upper(), s)


def fnum(v):
    """float or None for a CSV numeric field ('' / '.' = missing)."""
    try:
        return float(v) if v not in ("", ".", None) else None
    except (TypeError, ValueError):
        return None


def inum(v):
    f = fnum(v)
    return int(f) if f is not None else None


# ---------------------------------------------------------------- schools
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


# ---------------------------------------------------------------- PSS
# Grade enrolment columns, verified 2026-12-02: for all 12,882 union rows
# P305 (total) == sum of the grade columns == P150 (pre-K) + NUMSTUDS.
# Pairs are (offered flag, enrolment); only the enrolment column is used.
PSS_GRADES = [("PK", "P150"), ("K", "P160"), ("TK", "P170"), ("T1", "P180"),
              ("1", "P190"), ("2", "P200"), ("3", "P210"), ("4", "P220"),
              ("5", "P230"), ("6", "P240"), ("7", "P250"), ("8", "P260"),
              ("9", "P270"), ("10", "P280"), ("11", "P290"), ("12", "P300")]
PSS_GRADE_COLS = ["P140"] + [c for _k, c in PSS_GRADES]  # P140 = ungraded


def load_pss():
    """ppin -> {"lat":..,"lng":..,"fte":..,"grades":{...}} (union rows only)."""
    union = {r["ppin"] for r in
             csv.DictReader(open(os.path.join(DATA, "preschools_nces2324.csv"), newline=""))}
    out = {}
    check_bad = 0
    with open(os.path.join(DATA, "pss2324_pu.csv"), newline="",
              encoding="utf-8", errors="ignore") as f:
        for row in csv.DictReader(f):
            ppin = row["PPIN"]
            if ppin not in union:
                continue
            # sanity: grade mapping must reproduce the reported total
            if sum(inum(row[c]) or 0 for c in PSS_GRADE_COLS) != (inum(row["P305"]) or 0):
                check_bad += 1
            rec = {}
            lat, lng = fnum(row.get("LATITUDE24")), fnum(row.get("LONGITUDE24"))
            if (lat is not None and lng is not None
                    and -90 <= lat <= 90 and -180 <= lng <= 180):
                rec["lat"] = round(lat, 4)
                rec["lng"] = round(lng, 4)
            fte = fnum(row.get("NUMTEACH"))
            if fte is not None and fte > 0:
                rec["fte"] = round(fte, 2)
            grades = {}
            for key, col in PSS_GRADES:
                v = inum(row.get(col))
                if v:
                    grades[key] = v
            if grades:
                rec["grades"] = grades
            out[ppin] = rec
    print(f"PSS: {len(out)} union rows, grade-sum check failures: {check_bad}")
    return out


# ---------------------------------------------------------------- CCD
CCD_GRADEMAP = {"Pre-Kindergarten": "PK", "Kindergarten": "K",
                "Grade 1": "1", "Grade 2": "2", "Grade 3": "3",
                "Grade 4": "4", "Grade 5": "5", "Grade 6": "6",
                "Grade 7": "7", "Grade 8": "8", "Grade 9": "9",
                "Grade 10": "10", "Grade 11": "11", "Grade 12": "12"}
# "Ungraded" exists in the file but is not a grade level: never emitted.


def load_ccd_grades(merged_ids):
    """NCES ID -> {grade: count} from CCD membership 'Subtotal 4' rows."""
    grades = defaultdict(dict)
    path = os.path.join(DATA, "ccd_sch_052_2324_l_1a_073124.zip")
    z = zipfile.ZipFile(path)
    with z.open("ccd_sch_052_2324_l_1a_073124.csv") as f:
        t = io.TextIOWrapper(f, encoding="utf-8", errors="replace")
        for row in csv.DictReader(t):
            if row["TOTAL_INDICATOR"] != "Subtotal 4 - By Grade":
                continue
            nid = row["NCESSCH"]
            if nid not in merged_ids:
                continue
            g = CCD_GRADEMAP.get(row["GRADE"])
            if not g:
                continue
            c = inum(row["STUDENT_COUNT"])
            if c:
                grades[nid][g] = c
    print(f"CCD grades (052 Subtotal 4): {len(grades)} schools")
    return dict(grades)


def load_ccd_fte(merged_ids):
    """NCES ID -> FTE teachers from CCD staff file (Education Unit Total)."""
    fte = {}
    path = os.path.join(DATA, "ccd_sch_059_2324_l_1a_073124.zip")
    z = zipfile.ZipFile(path)
    with z.open("ccd_sch_059_2324_l_1a_073124.csv") as f:
        t = io.TextIOWrapper(f, encoding="utf-8", errors="replace")
        for row in csv.DictReader(t):
            if row["TOTAL_INDICATOR"] != "Education Unit Total":
                continue
            nid = row["NCESSCH"]
            if nid not in merged_ids:
                continue
            v = fnum(row["TEACHERS"])
            if v is not None and v > 0:
                fte[nid] = round(v, 2)
    print(f"CCD FTE (059): {len(fte)} schools")
    return fte


def load_ccd_lunch(merged_ids):
    """NCES ID -> (free, reduced) counts from CCD lunch file.

    Only 'Category Set A' rows are summed. A blank STUDENT_COUNT means
    NCES did not report a value for that school (not applicable /
    suppressed) -- those schools get NO frl, never a zero."""
    lunch = {}   # nid -> [free or None, reduced or None]
    path = os.path.join(DATA, "ccd_sch_033_2324_l_1a_073124.zip")
    z = zipfile.ZipFile(path)
    with z.open("ccd_sch_033_2324_l_1a_073124.csv") as f:
        t = io.TextIOWrapper(f, encoding="utf-8", errors="replace")
        for row in csv.DictReader(t):
            if row["TOTAL_INDICATOR"] != "Category Set A":
                continue
            nid = row["NCESSCH"]
            if nid not in merged_ids:
                continue
            if row["LUNCH_PROGRAM"] not in ("Free lunch qualified",
                                            "Reduced-price lunch qualified"):
                continue
            slot = 0 if row["LUNCH_PROGRAM"] == "Free lunch qualified" else 1
            lunch.setdefault(nid, [None, None])[slot] = inum(row["STUDENT_COUNT"])
    # known only when BOTH counts were reported; a blank on either side
    # means the school's lunch total is unknown, never a partial sum
    known = {k: v[0] + v[1] for k, v in lunch.items()
             if v[0] is not None and v[1] is not None}
    print(f"CCD lunch (033): {len(lunch)} schools in file, "
          f"{len(known)} with reported free+reduced counts")
    return known


# ---------------------------------------------------------------- Head Start
def load_hs_coords():
    """hs-id -> (lat, lng), most common coordinate per merged site.

    Groups rows exactly like scripts/merge_sources_50k.py (same
    (name, address, city, state) key, same sha1 id), so the join is exact.
    A site can list several program types at slightly different
    coordinates (95 sites differ only in the 4th decimal after rounding);
    the most frequently listed coordinate wins, ties broken by lat/lng."""
    groups = {}
    with open(os.path.join(DATA, "HS_Service_Locations_raw.csv"),
              newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("status") != "Open":
                continue
            state = row["state"].strip().upper()
            if state not in STATES51:
                continue
            name = title_case(row["service_location_name"].strip())
            addr = row["address_line_one"].strip()
            if row.get("address_line_two"):
                addr = addr + " " + row["address_line_two"].strip()
            city = title_case(row["city"].strip())
            key = (name, addr, city, state)
            lat, lng = fnum(row.get("latitude")), fnum(row.get("longitude"))
            if lat is None or lng is None:
                continue
            if not (-90 <= lat <= 90 and -180 <= lng <= 180):
                continue
            g = groups.setdefault(key, Counter())
            g[(round(lat, 4), round(lng, 4))] += 1
    out = {}
    for (name, addr, city, state), counter in groups.items():
        (lat, lng), _n = sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))[0]
        h = hashlib.sha1(f"{name}|{addr}|{city}|{state}".encode()).hexdigest()[:8]
        out[f"hs{h}"] = (lat, lng)
    print(f"HS coords: {len(out)} sites with coordinates")
    return out


# ---------------------------------------------------------------- build
def median_or_none(values):
    if not values:
        return None
    m = statistics.median(values)
    return int(m) if m == int(m) else round(m, 1)


def main():
    schools = load_schools()
    by_id = {s["id"]: s for s in schools}
    pss = load_pss()
    ccd_ids = {s["id"] for s in schools if s["src"] == "ccd"}
    ccd_grades = load_ccd_grades(ccd_ids)
    ccd_fte = load_ccd_fte(ccd_ids)
    ccd_lunch = load_ccd_lunch(ccd_ids)
    hs_coords = load_hs_coords()

    depth = {}   # slug -> depth record
    cov = Counter()
    frl_capped = 0
    for s in schools:
        rec = {"s": s["slug"]}
        src = s["src"]
        if src == "pss":
            p = pss.get(s["id"], {})
            if "lat" in p:
                rec["lat"], rec["lng"] = p["lat"], p["lng"]
                cov["pss_latlng"] += 1
            if "fte" in p:
                rec["fte"] = p["fte"]
                cov["pss_fte"] += 1
                total = s.get("total") or 0
                if total > 0:
                    rec["ratio"] = round(total / p["fte"], 1)
                    cov["pss_ratio"] += 1
            if "grades" in p:
                rec["grades"] = p["grades"]
                cov["pss_grades"] += 1
        elif src == "ccd":
            fte = ccd_fte.get(s["id"])
            if fte is not None:
                rec["fte"] = fte
                cov["ccd_fte"] += 1
                total = s.get("total") or 0
                if total > 0:
                    rec["ratio"] = round(total / fte, 1)
                    cov["ccd_ratio"] += 1
            g = ccd_grades.get(s["id"])
            if g:
                # fixed key order PK, K, 1..12 (UG never emitted)
                order = ["PK", "K"] + [str(i) for i in range(1, 13)]
                rec["grades"] = {k: g[k] for k in order if k in g}
                cov["ccd_grades"] += 1
            fr = ccd_lunch.get(s["id"])
            total = s.get("total") or 0
            if fr is not None and total > 0:
                frl = round(fr / total * 100, 1)
                if frl > 100.0:
                    frl = 100.0
                    frl_capped += 1
                rec["frl"] = frl
                cov["ccd_frl"] += 1
        elif src == "hs":
            c = hs_coords.get(s["id"])
            if c:
                rec["lat"], rec["lng"] = c
                cov["hs_latlng"] += 1
        if len(rec) > 1:  # more than just "s" -> has a new field
            depth[s["slug"]] = rec
    print(f"depth records: {len(depth)} / {len(schools)} schools")
    print(f"frl values capped at 100.0: {frl_capped}")
    for k in sorted(cov):
        print(f"  {k}: {cov[k]}")

    # ---- write depth shards (greedy pack, <= 90,000 bytes) ----
    os.makedirs(DEPTH_DIR, exist_ok=True)
    for name in os.listdir(DEPTH_DIR):
        if re.match(r"^D-\d+\.json$", name):
            os.remove(os.path.join(DEPTH_DIR, name))
    depth_index = defaultdict(dict)  # state -> {slug: shard file}
    ordered = [depth[s["slug"]] for s in schools if s["slug"] in depth]
    shard_n, buf, buf_bytes = 1, [], 2
    for rec in ordered:
        item = json.dumps(rec, ensure_ascii=False, separators=(",", ":"))
        add = len(item.encode("utf-8")) + (1 if buf else 0)
        if buf and buf_bytes + add > MAX_BYTES:
            fname = f"D-{shard_n}.json"
            with open(os.path.join(DEPTH_DIR, fname), "w", encoding="utf-8") as f:
                f.write(json.dumps(buf, ensure_ascii=False, separators=(",", ":")))
            for b in buf:
                depth_index[b["s"].rsplit("-", 2)[1].upper()][b["s"]] = fname
            shard_n += 1
            buf, buf_bytes = [], 2
        buf.append(rec)
        buf_bytes += add
    if buf:
        fname = f"D-{shard_n}.json"
        with open(os.path.join(DEPTH_DIR, fname), "w", encoding="utf-8") as f:
            f.write(json.dumps(buf, ensure_ascii=False, separators=(",", ":")))
        for b in buf:
            depth_index[b["s"].rsplit("-", 2)[1].upper()][b["s"]] = fname
    print(f"depth shards: {shard_n}, largest: "
          f"{max(os.path.getsize(os.path.join(DEPTH_DIR, n)) for n in os.listdir(DEPTH_DIR) if n.startswith('D-'))} bytes")
    for st in sorted(STATES51):
        idx = depth_index.get(st, {})
        with open(os.path.join(OUT, f"depth-index-{st}.json"), "w", encoding="utf-8") as f:
            json.dump(idx, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(f"depth-index files: {len(STATES51)}, "
          f"largest: {max(os.path.getsize(os.path.join(OUT, f'depth-index-{st}.json')) for st in STATES51)} bytes")

    # ---- per-state area stats ----
    # accumulators: state -> {"n":..,"pss":..,"ccd":..,"hs":..,
    #   "prek":[...], "total":[...], "ratio":[...], "slots":[...]}
    def new_acc():
        return {"n": 0, "pss": 0, "ccd": 0, "hs": 0,
                "prek": [], "total": [], "ratio": [], "slots": []}

    def add(acc, s, rec):
        acc["n"] += 1
        acc[s["src"]] += 1
        if s["src"] in ("pss", "ccd"):
            acc["prek"].append(s["prek"] or 0)
            acc["total"].append(s["total"] or 0)
            if "ratio" in rec:
                acc["ratio"].append(rec["ratio"])
        elif s["src"] == "hs":
            acc["slots"].append(s["slots"] or 0)

    def finalize(acc):
        return [acc["n"], acc["pss"], acc["ccd"], acc["hs"],
                median_or_none(acc["prek"]), median_or_none(acc["total"]),
                median_or_none(acc["ratio"]), median_or_none(acc["slots"])]

    os.makedirs(AREA_DIR, exist_ok=True)
    for st in sorted(STATES51):
        state_acc = new_acc()
        cities = defaultdict(new_acc)
        counties = defaultdict(new_acc)
        for s in schools:
            if s["state"] != st:
                continue
            rec = depth.get(s["slug"], {})
            add(state_acc, s, rec)
            add(cities[s["city"]], s, rec)
            if s.get("county"):
                add(counties[s["county"]], s, rec)
        doc = {"state": st,
               "total": finalize(state_acc),
               "cities": {c: finalize(a) for c, a in sorted(cities.items())},
               "counties": {c: finalize(a) for c, a in sorted(counties.items())}}
        with open(os.path.join(AREA_DIR, f"area-{st}.json"), "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    sizes = [(os.path.getsize(os.path.join(AREA_DIR, f"area-{st}.json")), st)
             for st in STATES51]
    print(f"area files: {len(sizes)}, largest: {max(sizes)} "
          f"(over 90,000: {[s for s in sizes if s[0] > MAX_BYTES]})")


if __name__ == "__main__":
    main()
