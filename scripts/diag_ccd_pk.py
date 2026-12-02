#!/usr/bin/env python3
"""Diagnostic: CCD 052 PK-grade Category Set A cross-tab structure.

Prints: row counts, (race, sex) combos, schools covered, blank cells,
per-school row-count distribution, and reconciliation of race sums
against the Subtotal-4 PK grade count already on the site.
"""
import csv
import io
import json
import os
import zipfile
from collections import Counter, defaultdict

BASE = os.path.expanduser("~/workspace/preschool-fair")
DATA = os.path.join(BASE, "data")

# merged CCD ids + shard prek, from live shards
ids = {}
for name in sorted(os.listdir(os.path.join(BASE, "site", "lib", "preschools-data"))):
    if name.startswith("P-") and name.endswith(".json"):
        with open(os.path.join(BASE, "site", "lib", "preschools-data", name)) as f:
            for s in json.load(f):
                if s["src"] == "ccd":
                    ids[s["id"]] = s["prek"]
print("merged CCD schools:", len(ids))

CAT_A = "Category Set A - By Race/Ethnicity; Sex; Grade"
combo = Counter()
per_school_rows = Counter()
blank_cells = 0
total_cells = 0
cells = defaultdict(dict)  # nid -> {(race, sex): count or None}
with zipfile.ZipFile(os.path.join(DATA, "ccd_sch_052_2324_l_1a_073124.zip")) as z:
    with z.open("ccd_sch_052_2324_l_1a_073124.csv") as f:
        t = io.TextIOWrapper(f, encoding="utf-8", errors="replace")
        for row in csv.DictReader(t):
            if row["TOTAL_INDICATOR"] != CAT_A:
                continue
            if row["GRADE"] != "Pre-Kindergarten":
                continue
            nid = row["NCESSCH"]
            if nid not in ids:
                continue
            key = (row["RACE_ETHNICITY"], row["SEX"])
            combo[key] += 1
            per_school_rows[nid] += 1
            total_cells += 1
            v = row["STUDENT_COUNT"]
            if v == "" or v is None:
                blank_cells += 1
                cells[nid][key] = None
            else:
                cells[nid][key] = int(float(v))
print("PK Cat-A rows (merged schools):", total_cells)
print("blank cells:", blank_cells, f"({100*blank_cells/total_cells:.2f}%)")
print("schools with >=1 PK Cat-A row:", len(per_school_rows))
print("per-school row-count distribution:", Counter(per_school_rows.values()))
print("(race, sex) combos:")
for k in sorted(combo):
    print("  ", k, combo[k])
json.dump({k: {"|".join(k2): v2 for k2, v2 in v.items()} for k, v in cells.items()},
          open("/tmp/ccd_pk_cells.json", "w"))
print("cells dumped to /tmp/ccd_pk_cells.json")

# reconciliation: sum of all non-blank cells per school vs shard prek
RACES7 = ["American Indian or Alaska Native", "Asian",
          "Native Hawaiian or Other Pacific Islander", "Hispanic/Latino",
          "Black or African American", "White", "Two or more races"]
mismatch = []
nomismatch = 0
partial = 0  # schools with any blank cell
for nid, prek in ids.items():
    c = cells.get(nid, {})
    if not c:
        mismatch.append((nid, "no rows", prek))
        continue
    vals = list(c.values())
    if any(v is None for v in vals):
        partial += 1
    s = sum(v for v in vals if v is not None)
    if any(v is None for v in vals):
        # cannot reconcile exactly when cells are suppressed
        continue
    if s == prek:
        nomismatch += 1
    else:
        mismatch.append((nid, s, prek))
print("schools with any blank PK cell:", partial)
print("fully-reported schools reconciling exactly (sum == shard prek):", nomismatch)
print("fully-reported schools NOT reconciling:", len(mismatch))
for m in mismatch[:15]:
    print("  mismatch:", m)
