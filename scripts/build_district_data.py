#!/usr/bin/env python3
"""Build district hub data for My Preschool Fair (CCD school districts).

Joins every CCD school in the merged shards to its school district
using the NCES CCD 2023-24 directory file (029), which carries LEAID +
LEA_NAME per school (12-digit NCES ID join). CCD-ONLY: PSS and Head
Start schools have no district field, so they never appear on district
pages -- no district assignment is invented for them.

Inputs (all already in the repo, verified official sources):
  data/ccd_sch_029_2324_w_1a_073124.csv   NCES CCD 2023-24 directory
                                          (NCESSCH, LEAID, LEA_NAME)
  site/lib/preschools-data/P-*.json       merged schools (source of truth:
                                          slug/id/src/city/state/county/
                                          prek/total/programType)

Outputs (site/lib/preschools-data/districts/):
  district-stats-<ST>.json   one row per district in that state:
    {"s": slug, "n": LEA_NAME (original case, title-cased at render),
     "l": LEAID (7-digit string, leading zeros preserved),
     "c": school count, "p": total pre-K pupils,
     "t": [[programType, count], ...] sorted count desc,
     "f": "DS-<n>.json"}   shard file holding the district's school list
  DS-<n>.json   greedy-packed, each file <= 90,000 bytes:
    {"<district-slug>": [[schoolSlug, name, city, prek, total,
                          programType], ...]}   schools sorted by pre-K
                          enrollment desc, then name asc.

Slug scheme (exact): slugify(LEA_NAME) + "-" + state.lower() + "-" +
LEAID. The LEAID suffix guarantees uniqueness.

Validation (printed at the end, non-zero exit on failure):
  district count, join coverage (every CCD school in exactly one
  district), slug uniqueness / collisions, LEAID consistency
  (one LEA_NAME per LEAID, one state per LEAID), file-size cap,
  spot-checks (Chicago + top districts), 1-school district count.
"""
import csv
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "site", "lib", "preschools-data")
OUT_DIR = os.path.join(DATA_DIR, "districts")
CCD_029 = os.path.join(ROOT, "data", "ccd_sch_029_2324_w_1a_073124.csv")
MAX_FILE_BYTES = 90000

FAILURES = []


def fail(msg):
    FAILURES.append(msg)
    print("FAIL:", msg)


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    # --- 1. Load the 029 directory: NCESSCH -> (LEAID, LEA_NAME) ---
    lea_by_nces = {}
    lea_names = {}   # LEAID -> set of LEA_NAME spellings
    lea_states = {}  # LEAID -> set of ST codes (from the 029 file)
    with open(CCD_029, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            nces = (row.get("NCESSCH") or "").strip()
            leaid = (row.get("LEAID") or "").strip()
            name = (row.get("LEA_NAME") or "").strip()
            st = (row.get("ST") or "").strip()
            if not nces or not leaid:
                continue
            lea_by_nces[nces] = (leaid, name)
            lea_names.setdefault(leaid, set()).add(name)
            lea_states.setdefault(leaid, set()).add(st)
    print(f"029 directory rows loaded: {len(lea_by_nces):,} NCES IDs, "
          f"{len(lea_names):,} LEAIDs")

    # --- 2. Load CCD schools from the merged shards ---
    ccd = []
    for path in sorted(glob.glob(os.path.join(DATA_DIR, "P-*.json"))):
        with open(path, encoding="utf-8") as f:
            for s in json.load(f):
                if s.get("src") == "ccd":
                    ccd.append(s)
    print(f"CCD schools in shards: {len(ccd):,}")

    # --- 3. Join + group by LEAID ---
    districts = {}  # LEAID -> {"name":, "state":, "schools": [...]}
    unjoined = []
    for s in ccd:
        hit = lea_by_nces.get(s["id"])
        if not hit:
            unjoined.append(s["slug"])
            continue
        leaid, lea_name = hit
        if not lea_name:
            unjoined.append(s["slug"])
            continue
        d = districts.setdefault(leaid, {"name": lea_name,
                                         "state": s["state"],
                                         "schools": []})
        if d["state"] != s["state"]:
            fail(f"LEAID {leaid} spans states: {d['state']} vs "
                 f"{s['state']} ({s['slug']})")
        if d["name"] != lea_name:
            fail(f"LEAID {leaid} has two LEA_NAMEs: {d['name']!r} vs "
                 f"{lea_name!r}")
        d["schools"].append(s)
    print(f"Districts found: {len(districts):,}  unjoined CCD schools: "
          f"{len(unjoined)}")
    if unjoined:
        fail(f"{len(unjoined)} CCD schools have no LEAID/LEA_NAME "
             f"(first 5: {unjoined[:5]})")

    multi_name = {k: v for k, v in lea_names.items() if len(v) > 1}
    if multi_name:
        fail(f"{len(multi_name)} LEAIDs have >1 LEA_NAME spelling: "
             f"{list(multi_name.items())[:3]}")
    multi_state = {k: v for k, v in lea_states.items() if len(v) > 1}
    if multi_state:
        fail(f"{len(multi_state)} LEAIDs span >1 state in the 029 file: "
             f"{list(multi_state.items())[:3]}")

    # --- 4. Build district records + slugs ---
    records = []
    for leaid, d in districts.items():
        slug = f"{slugify(d['name'])}-{d['state'].lower()}-{leaid}"
        if not slugify(d["name"]):
            fail(f"LEAID {leaid} slugifies to empty name: "
                 f"{d['name']!r}")
        schools = sorted(d["schools"],
                         key=lambda x: (-(x.get("prek") or 0), x["name"]))
        type_counts = {}
        for s in schools:
            type_counts[s.get("programType") or ""] = \
                type_counts.get(s.get("programType") or "", 0) + 1
        types = sorted(type_counts.items(), key=lambda kv: (-kv[1], kv[0]))
        records.append({
            "slug": slug,
            "name": d["name"],
            "leaid": leaid,
            "state": d["state"],
            "count": len(schools),
            "prek": sum(s.get("prek") or 0 for s in schools),
            "types": types,
            "schools": [[s["slug"], s["name"], s["city"],
                         s.get("prek") or 0,
                         s.get("total") if s.get("total") is not None else None,
                         s.get("programType") or ""]
                        for s in schools],
        })
    slugs = [r["slug"] for r in records]
    if len(set(slugs)) != len(slugs):
        seen = {}
        for r in records:
            if r["slug"] in seen:
                fail(f"slug collision: {r['slug']} for LEAID "
                     f"{seen[r['slug']]} and {r['leaid']}")
            seen[r["slug"]] = r["leaid"]
    print(f"Unique district slugs: {len(set(slugs)):,} "
          f"(collisions: {len(slugs) - len(set(slugs))})")

    # Coverage: every CCD school in exactly one district.
    total_listed = sum(r["count"] for r in records)
    print(f"Schools listed across districts: {total_listed:,} "
          f"(CCD total {len(ccd):,})")
    if total_listed != len(ccd):
        fail(f"coverage mismatch: {total_listed} listed vs {len(ccd)} CCD")

    # --- 5. Pack school lists into DS-<n>.json shards (<= 90,000 bytes) ---
    # Greedy in count-desc order so the biggest districts pack first and
    # shard boundaries are deterministic.
    records.sort(key=lambda r: (-r["count"], r["state"], r["name"]))
    shards = []          # list of dicts {slug: [[...], ...]}
    current = {}
    current_size = len(b"{}")
    for r in records:
        entry = json.dumps({r["slug"]: r["schools"]},
                           separators=(",", ":"), ensure_ascii=False)
        entry_size = len(entry.encode("utf-8")) + (1 if current else 0)
        if current and current_size + entry_size > MAX_FILE_BYTES:
            shards.append(current)
            current = {}
            current_size = len(b"{}")
        current[r["slug"]] = r["schools"]
        # Recompute exact size to stay honest about the cap.
        current_size = len(json.dumps(
            current, separators=(",", ":"), ensure_ascii=False
        ).encode("utf-8"))
    if current:
        shards.append(current)
    print(f"DS shards: {len(shards)}")
    for i, shard in enumerate(shards, 1):
        fname = f"DS-{i}.json"
        payload = json.dumps(shard, separators=(",", ":"),
                             ensure_ascii=False)
        size = len(payload.encode("utf-8"))
        if size > MAX_FILE_BYTES:
            fail(f"{fname} is {size} bytes, over the 90,000 cap")
        with open(os.path.join(OUT_DIR, fname), "w", encoding="utf-8") as f:
            f.write(payload)
        for r in records:
            if r["slug"] in shard:
                r["shard"] = fname
    missing_shard = [r["slug"] for r in records if "shard" not in r]
    if missing_shard:
        fail(f"{len(missing_shard)} districts got no shard assigned")

    # --- 6. Per-state stats files (chunked when a state exceeds the cap) ---
    by_state = {}
    for r in records:
        by_state.setdefault(r["state"], []).append(r)
    for st in sorted(by_state):
        rows = [{
            "s": r["slug"], "n": r["name"], "l": r["leaid"],
            "c": r["count"], "p": r["prek"], "t": r["types"],
            "f": r["shard"],
        } for r in sorted(by_state[st],
                          key=lambda x: (-x["count"], x["name"]))]
        # Greedy-pack rows into <= 90,000-byte chunks. One chunk keeps
        # the plain district-stats-<ST>.json name; more chunks get
        # district-stats-<ST>-<n>.json (the loader tries the plain name
        # first, then -1, -2, ... until a file is missing).
        chunks = []
        cur, cur_size = [], len(b"[]")
        for row in rows:
            blob = json.dumps(row, separators=(",", ":"),
                              ensure_ascii=False)
            add = len(blob.encode("utf-8")) + (1 if cur else 0)
            if cur and cur_size + add > MAX_FILE_BYTES:
                chunks.append(cur)
                cur, cur_size = [], len(b"[]")
            cur.append(row)
            cur_size = len(json.dumps(cur, separators=(",", ":"),
                                      ensure_ascii=False).encode("utf-8"))
        if cur:
            chunks.append(cur)
        for i, chunk in enumerate(chunks, 1):
            fname = (f"district-stats-{st}.json" if len(chunks) == 1
                     else f"district-stats-{st}-{i}.json")
            payload = json.dumps(chunk, separators=(",", ":"),
                                 ensure_ascii=False)
            size = len(payload.encode("utf-8"))
            if size > MAX_FILE_BYTES:
                fail(f"{fname} is {size} bytes, over cap")
            with open(os.path.join(OUT_DIR, fname), "w",
                      encoding="utf-8") as f:
                f.write(payload)
            print(f"  {fname}: {len(chunk)} districts, {size:,} bytes")

    # --- 7. Report ---
    one_school = [r for r in records if r["count"] == 1]
    two_plus = [r for r in records if r["count"] >= 2]
    three_plus = [r for r in records if r["count"] >= 3]
    print(f"\nDistricts total: {len(records):,}")
    print(f"  exactly 1 pre-K school: {len(one_school):,} "
          f"({100.0 * len(one_school) / len(records):.1f}%)")
    print(f"  >= 2 schools: {len(two_plus):,}   >= 3 schools: "
          f"{len(three_plus):,}")
    print("Top 10 districts:")
    for r in records[:10]:
        print(f"  {r['name']} ({r['state']}, {r['leaid']}): "
              f"{r['count']} schools, {r['prek']:,} pre-K pupils "
              f"-> /districts/{r['slug']}")
    chi = next((r for r in records if r["leaid"] == "1709930"), None)
    if chi:
        print(f"\nSpot-check Chicago: {chi['slug']} count={chi['count']} "
              f"prek={chi['prek']:,}")
        if chi["count"] != 371:
            fail(f"Chicago expected 371 schools, got {chi['count']}")
    else:
        fail("Chicago district LEAID 1709930 not found")
    for leaid, want in [("3200060", 228), ("1200390", 218),
                        ("4823640", 175)]:
        got = next((r for r in records if r["leaid"] == leaid), None)
        if not got or got["count"] != want:
            fail(f"LEAID {leaid}: expected {want} schools, got "
                 f"{got['count'] if got else 'MISSING'}")

    if FAILURES:
        print(f"\n{len(FAILURES)} FAILURE(S) — see above")
        sys.exit(1)
    print("\nAll checks passed.")


if __name__ == "__main__":
    main()
