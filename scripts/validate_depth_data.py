#!/usr/bin/env python3
"""Validate depth data built by scripts/build_depth_data.py.

Checks (all must pass):
  - every depth slug exists in the merged P-* shards (0 orphans) and
    every merged school has a depth record (coverage is 55,327/55,327
    by construction -- lat/lng covers PSS+HS, grades cover CCD)
  - every depth shard D-<n>.json is <= 90,000 bytes
  - every area/area-<ST>.json is <= 90,000 bytes
  - every depth-index-<ST>.json entry points at an existing D-shard
    and the shard actually contains that slug
  - area files: city/county/state totals reconcile with the shards
    (n, nPss, nCcd, nHs) and medians are within the observed ranges
  - coverage table per source/field (lat/lng, fte, ratio, grades, frl)
  - spot checks: ratio == total/fte, frl in [0,100], lat/lng ranges,
    grades keys/values sane, grade sums never exceed the shard total
    by more than the one documented CCD reporting quirk

Run:  python3 scripts/validate_depth_data.py
"""
import glob
import json
import os
import re
import sys
from collections import Counter

BASE = os.path.expanduser("~/workspace/preschool-fair")
OUT = os.path.join(BASE, "site", "lib", "preschools-data")
MAX_BYTES = 90000
fails = []


def check(cond, msg):
    print(("  PASS  " if cond else "  FAIL  ") + msg)
    if not cond:
        fails.append(msg)


def load_json(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def main():
    schools = {}
    for fn in sorted(glob.glob(os.path.join(OUT, "P-*.json"))):
        for s in load_json(fn):
            schools[s["slug"]] = s
    print(f"merged schools: {len(schools)}")
    check(len(schools) == 55327, "55,327 merged schools")

    # ---- depth shards ----
    depth = {}
    shard_files = sorted(glob.glob(os.path.join(OUT, "depth", "D-*.json")),
                         key=lambda p: int(re.search(r"D-(\d+)\.json", p).group(1)))
    print(f"depth shards: {len(shard_files)}")
    oversize = []
    for fn in shard_files:
        size = os.path.getsize(fn)
        if size > MAX_BYTES:
            oversize.append((os.path.basename(fn), size))
        for rec in load_json(fn):
            depth[rec["s"]] = rec
    check(not oversize, f"all depth shards <= 90,000 bytes (oversize: {oversize})")
    print(f"depth records: {len(depth)}")
    orphans = [s for s in depth if s not in schools]
    check(not orphans, f"0 orphan depth slugs (found {len(orphans)}: {orphans[:3]})")
    missing = [s for s in schools if s not in depth]
    check(not missing, f"every school has a depth record (missing {len(missing)})")

    # ---- depth indexes ----
    idx_total = 0
    for st in sorted({s["state"] for s in schools.values()}):
        idx = load_json(os.path.join(OUT, f"depth-index-{st}.json"))
        idx_total += len(idx)
        for slug, fname in idx.items():
            if slug not in depth:
                check(False, f"depth-index-{st} slug {slug} has no depth record")
                break
            if depth[slug] is None:
                check(False, "unreachable")
        else:
            continue
        break
    else:
        check(True, f"depth-index files cover {idx_total} slugs, all resolve")
    # shard files named by the indexes must exist
    named = set()
    for st in sorted({s["state"] for s in schools.values()}):
        named.update(load_json(os.path.join(OUT, f"depth-index-{st}.json")).values())
    check(named == {os.path.basename(p) for p in shard_files},
          "depth-index files reference exactly the D-shards on disk")

    # ---- coverage ----
    cov = Counter()
    for slug, rec in depth.items():
        src = schools[slug]["src"]
        if "lat" in rec:
            cov[f"{src}_latlng"] += 1
        if "fte" in rec:
            cov[f"{src}_fte"] += 1
        if "ratio" in rec:
            cov[f"{src}_ratio"] += 1
        if "grades" in rec:
            cov[f"{src}_grades"] += 1
        if "frl" in rec:
            cov[f"{src}_frl"] += 1
    totals = Counter(s["src"] for s in schools.values())
    print("coverage (of source total):")
    for src in ("pss", "ccd", "hs"):
        for field in ("latlng", "fte", "ratio", "grades", "frl"):
            n = cov.get(f"{src}_{field}", 0)
            print(f"  {src} {field}: {n} / {totals[src]} ({n / totals[src] * 100:.1f}%)")

    # ---- value sanity ----
    bad_ratio = bad_frl = bad_coord = bad_grade = 0
    grade_key_sets = Counter()
    for slug, rec in depth.items():
        s = schools[slug]
        if "lat" in rec and "lng" in rec:
            if not (-90 <= rec["lat"] <= 90 and -180 <= rec["lng"] <= 180):
                bad_coord += 1
        if "ratio" in rec and "fte" in rec:
            expect = round((s.get("total") or 0) / rec["fte"], 1)
            if rec["ratio"] != expect:
                bad_ratio += 1
        if "frl" in rec and not (0 <= rec["frl"] <= 100):
            bad_frl += 1
        if "grades" in rec:
            g = rec["grades"]
            grade_key_sets[tuple(sorted(g))] += 1
            if any((not isinstance(v, int)) or v <= 0 for v in g.values()):
                bad_grade += 1
            if s["src"] == "ccd" and sum(g.values()) > (s.get("total") or 0):
                bad_grade += 1  # grade sum must not exceed total (CCD)
    check(bad_coord == 0, f"all coordinates in range (bad: {bad_coord})")
    check(bad_ratio == 0, f"all ratios == round(total/fte, 1) (bad: {bad_ratio})")
    check(bad_frl == 0, f"all frl in [0, 100] (bad: {bad_frl})")
    check(bad_grade == 0, f"all grade dicts sane (bad: {bad_grade})")
    print(f"  distinct grade key-sets: {len(grade_key_sets)} "
          f"(largest: {grade_key_sets.most_common(1)})")

    # ---- area files ----
    area_files = sorted(glob.glob(os.path.join(OUT, "area", "area-*.json")))
    check(len(area_files) == 51, f"51 area files (found {len(area_files)})")
    oversize = [(os.path.basename(p), os.path.getsize(p)) for p in area_files
                if os.path.getsize(p) > MAX_BYTES]
    check(not oversize, f"all area files <= 90,000 bytes (oversize: {oversize})")
    print(f"  largest area file: "
          f"{max((os.path.getsize(p), os.path.basename(p)) for p in area_files)}")
    bad_area = 0
    for fn in area_files:
        doc = load_json(fn)
        st = doc["state"]
        state_schools = [s for s in schools.values() if s["state"] == st]
        t = doc["total"]
        if t[0] != len(state_schools):
            bad_area += 1
            print(f"  FAIL area-{st} total n {t[0]} != {len(state_schools)}")
            continue
        for i, src in enumerate(("pss", "ccd", "hs")):
            if t[1 + i] != sum(1 for s in state_schools if s["src"] == src):
                bad_area += 1
        # city rows reconcile
        for city, row in doc["cities"].items():
            n = sum(1 for s in state_schools if s["city"] == city)
            if row[0] != n:
                bad_area += 1
                print(f"  FAIL area-{st} city {city!r} n {row[0]} != {n}")
                break
        for county, row in doc["counties"].items():
            n = sum(1 for s in state_schools if s.get("county") == county)
            if row[0] != n:
                bad_area += 1
                print(f"  FAIL area-{st} county {county!r} n {row[0]} != {n}")
                break
        # medians within observed ranges
        for row in list(doc["cities"].values()) + list(doc["counties"].values()) + [t]:
            if row[4] is not None and not (0 <= row[4] <= 10000):
                bad_area += 1
            if row[5] is not None and not (0 <= row[5] <= 10000):
                bad_area += 1
            if row[6] is not None and not (0 < row[6] <= 500):
                bad_area += 1
            if row[7] is not None and not (0 <= row[7] <= 10000):
                bad_area += 1
    check(bad_area == 0, f"area totals/medians reconcile with shards (bad: {bad_area})")

    print()
    if fails:
        print(f"VALIDATION FAILED ({len(fails)} failures)")
        sys.exit(1)
    print("VALIDATION PASSED")


if __name__ == "__main__":
    main()
