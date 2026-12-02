#!/usr/bin/env python3
"""Validate the licensing enrichment shards (see build_licensing_shards.py).

Checks:
  1. every L-<n>.json is <= 90,000 bytes and valid JSON
  2. every matched slug is in exactly one licensing-index-<ST>.json and
     the shard it points to actually contains that slug
  3. every licensing record's slug exists in the site's own per-state
     index (i.e. the school page exists -- zero URL changes)
  4. field sanity: license number present, capacity numeric, dates
     YYYY-MM-DD, TX deficiency counts are ints, no fee/tuition keys
  5. spot-check: 2 records per state re-derived from the raw registry
     row and compared field by field

Usage: python3 scripts/validate_licensing.py
"""
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIC_DIR = os.path.join(BASE, "data", "licensing")
DATA_DIR = os.path.join(BASE, "site", "lib", "preschools-data")
LIC_SHARD_DIR = os.path.join(DATA_DIR, "licensing")

FORBIDDEN_KEYS = {"fee", "fees", "tuition", "price", "cost", "rating",
                  "score", "grade", "review", "reviews"}
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

errors, warnings = [], []


def fail(msg):
    errors.append(msg)
    print("FAIL:", msg)


def main():
    # 1. shard sizes + JSON validity
    shard_files = sorted(
        (f for f in os.listdir(LIC_SHARD_DIR) if re.match(r"^L-\d+\.json$", f)),
        key=lambda f: int(f[2:-5]),
    )
    all_recs, seen = [], {}
    for f in shard_files:
        path = os.path.join(LIC_SHARD_DIR, f)
        size = os.path.getsize(path)
        if size > 90000:
            fail(f"{f} is {size} bytes (> 90,000)")
        try:
            rows = json.load(open(path))
        except Exception as e:
            fail(f"{f} is not valid JSON: {e}")
            continue
        for r in rows:
            all_recs.append((f, r))
            if r["s"] in seen:
                fail(f"slug {r['s']} in two shards ({seen[r['s']]} and {f})")
            seen[r["s"]] = f
    print(f"shards: {len(shard_files)}  records: {len(all_recs)}  "
          f"max size: {max(os.path.getsize(os.path.join(LIC_SHARD_DIR, f)) for f in shard_files)} bytes")

    # 2. index coverage: matched slugs <-> index <-> shard
    matched = {}
    for st in ("VT", "TX", "PA"):
        for a in json.load(open(os.path.join(LIC_DIR, f"matches_{st.lower()}.json"))):
            matched[a["slug"]] = st
    for st in ("VT", "TX", "PA"):
        idx = json.load(open(os.path.join(DATA_DIR, f"licensing-index-{st}.json")))
        for slug, f in idx.items():
            if matched.get(slug) != st:
                fail(f"licensing-index-{st} has unexpected slug {slug}")
            rows = json.load(open(os.path.join(LIC_SHARD_DIR, f)))
            if not any(r["s"] == slug for r in rows):
                fail(f"licensing-index-{st} points {slug} at {f} but the shard lacks it")
        for slug, s in matched.items():
            if s == st and slug not in idx:
                fail(f"matched slug {slug} missing from licensing-index-{st}")
    print(f"index coverage: {len(matched)} matched slugs, all indexed and resolvable")

    # 3. every licensing slug exists as a site school (URL unchanged)
    site_slugs = set()
    for st in ("VT", "TX", "PA"):
        site_slugs.update(json.load(open(os.path.join(DATA_DIR, f"index-{st}.json"))).keys())
    for slug in matched:
        if slug not in site_slugs:
            fail(f"licensing slug {slug} is not a site school")
    print("all licensing slugs resolve to existing school pages (zero URL changes)")

    # 4. field sanity
    for f, r in all_recs:
        if not r.get("lic"):
            fail(f"{r['s']}: missing license number")
        if r.get("cap") is not None and not isinstance(r["cap"], (int, float)):
            fail(f"{r['s']}: capacity is not numeric: {r['cap']!r}")
        for k in ("licIss", "licExp", "licStart", "licEnd", "issued", "vacAsOf"):
            if r.get(k) and not DATE_RE.match(str(r[k])):
                fail(f"{r['s']}: bad date {k}={r[k]!r}")
        if set(map(str.lower, r.keys())) & FORBIDDEN_KEYS:
            fail(f"{r['s']}: forbidden key present: {sorted(set(r) & FORBIDDEN_KEYS)}")
        if r.get("def"):
            if not all(isinstance(v, int) and v > 0 for v in r["def"].values()):
                fail(f"{r['s']}: deficiency counts must be positive ints: {r['def']}")
            if set(r["def"]) - {"h", "mh", "m", "ml", "l"}:
                fail(f"{r['s']}: unknown deficiency level: {sorted(r['def'])}")
    print("field sanity: license present, capacities numeric, dates valid, "
          "no fee/rating/score keys, deficiency counts are positive ints")

    # 5. spot-check 2 records per state against the raw registry row
    raw = {st: json.load(open(os.path.join(LIC_DIR, f"{st.lower()}_raw.json")))
           for st in ("VT", "TX", "PA")}
    checks = {"VT": ("license_id", "total_licensed_capacity", "current_stars_level"),
              "TX": ("operation_number", "total_capacity", "deficiency_high"),
              "PA": ("license_number", "capacity", "star_level")}
    n_checked = 0
    for st, cols in checks.items():
        idx = json.load(open(os.path.join(DATA_DIR, f"licensing-index-{st}.json")))
        slugs = sorted(idx)[:2]
        for slug in slugs:
            shard = json.load(open(os.path.join(LIC_SHARD_DIR, idx[slug])))
            rec = next(r for r in shard if r["s"] == slug)
            match = next(a for a in json.load(
                open(os.path.join(LIC_DIR, f"matches_{st.lower()}.json")))
                if a["slug"] == slug)
            row = match["row"]
            ok = True
            for col in cols:
                raw_v = row.get(col)
                if col in ("total_capacity", "total_licensed_capacity", "capacity"):
                    ok &= (rec.get("cap") == (int(float(raw_v)) if raw_v not in (None, "") else None))
                elif col in ("operation_number", "license_number", "license_id"):
                    ok &= (rec.get("lic") == str(raw_v))
                elif col == "current_stars_level":
                    ok &= (rec.get("stars") == (raw_v if raw_v != "Not Rated" else None))
                elif col == "star_level":
                    ok &= (rec.get("stars") == (str(raw_v).replace("–", "-")
                                                 if raw_v not in (None, "No STAR Level") else None))
                elif col == "deficiency_high":
                    ok &= ((rec.get("def") or {}).get("h") ==
                           (int(float(raw_v)) if raw_v not in (None, "", "0") else None))
            n_checked += 1
            print(f"  spot-check {st} {slug}: {'OK' if ok else 'MISMATCH'} "
                  f"(lic {rec.get('lic')}, cap {rec.get('cap')}, stars {rec.get('stars')})")
            if not ok:
                fail(f"spot-check mismatch for {slug}")
    print(f"spot-checks: {n_checked} records re-derived from raw registry rows")

    if errors:
        print(f"\n{len(errors)} FAILURES")
        sys.exit(1)
    print("\nALL LICENSING CHECKS PASS")


if __name__ == "__main__":
    main()
