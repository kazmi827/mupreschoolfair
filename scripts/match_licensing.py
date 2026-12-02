#!/usr/bin/env python3
"""Fuzzy-match the VT + TX + PA licensing registries against the site's
existing schools (NCES PSS / CCD / Head Start, 55,327 pages).

Join is FUZZY ONLY -- no registry carries an NCES ID. Match key:
normalized name + street address + city + ZIP5 (+ phone as tie-breaker).

ACCEPT RULE (both must hold):
  * ZIP5 equal AND city (slugified) equal AND street number equal AND
    street-name token overlap >= 0.8 of the shorter token set, AND
  * name agreement: normalized-name similarity >= 0.85 (Tier A), OR
    >= 0.70 with an exact phone match (Tier B, phone as tie-breaker).

REJECT when: phones are both present and differ (unless name + address
are exactly equal after normalisation), or two candidates tie within
0.05 (ambiguous -- flagged for manual review, never attached).

One-to-one: a registry row matches at most one school and vice versa;
the highest-scoring pair wins, the loser is re-offered to its next
best candidate.

Inputs : data/licensing/{vt,tx,pa}_raw.json (see download_licensing.py)
         site/lib/preschools-data/index-<ST>.json + P-<n>.json shards
Outputs: data/licensing/matches_<st>.json   (matched pairs, with the
           registry row's display fields + match score/tier)
         data/licensing/match_stats.json    (per-state match rates)
         data/licensing/ambiguous_<st>.json (near-ties held for review)

Usage: python3 scripts/match_licensing.py
"""
import json
import os
import re
import difflib
from collections import defaultdict, Counter

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIC_DIR = os.path.join(BASE, "data", "licensing")
DATA_DIR = os.path.join(BASE, "site", "lib", "preschools-data")

# ---------------------------------------------------------------- normalise

SUFFIX_WORDS = {
    "street": "st", "avenue": "ave", "drive": "dr", "boulevard": "blvd",
    "road": "rd", "lane": "ln", "court": "ct", "place": "pl",
    "highway": "hwy", "parkway": "pkwy", "circle": "cir", "trail": "trl",
    "north": "n", "south": "s", "east": "e", "west": "w",
}
LEGAL_SUFFIX = {"llc", "inc", "corp", "corporation", "ltd", "co", "company", "dba"}
GENERIC_NAME_WORDS = {
    "childcare", "child", "care", "daycare", "day", "preschool", "pre",
    "school", "learning", "center", "centre", "academy", "early",
    "childhood", "education", "educational", "kids", "kid", "children",
    "little", "the", "of", "and", "at", "for",
}

UNIT_RE = re.compile(
    r"\b(apt|apartment|suite|ste|unit|bldg|building|room|rm|fl|floor|lot|#)\b.*$",
    re.I,
)
POBOX_RE = re.compile(r"p\.?\s*o\.?\s*box", re.I)


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")


def digits(s):
    return re.sub(r"\D", "", str(s or ""))


def zip5(s):
    d = digits(s)
    return d[:5] if len(d) >= 5 else ""


def norm_street(addr):
    """Return (number, frozenset of street-name tokens) or (None, frozenset())."""
    a = (addr or "").strip()
    if not a or POBOX_RE.search(a):
        return None, frozenset()
    a = UNIT_RE.sub("", a)  # drop "Apt 307" etc.
    a = re.sub(r"[^a-z0-9 ]", " ", a.lower())
    toks = [SUFFIX_WORDS.get(t, t) for t in a.split() if t]
    if not toks:
        return None, frozenset()
    num = toks[0] if toks[0].isdigit() else None
    # street name tokens: everything after the number, minus the
    # trailing suffix word (st/ave/dr/...) and directionals kept as tokens
    core = toks[1:] if num else toks
    if core and core[-1] in {"st", "ave", "dr", "blvd", "rd", "ln", "ct",
                             "pl", "hwy", "pkwy", "cir", "trl", "way"}:
        core = core[:-1]
    return num, frozenset(core)


def norm_name(name):
    n = re.sub(r"[^a-z0-9 ]", " ", (name or "").lower())
    toks = [t for t in n.split() if t and t not in LEGAL_SUFFIX]
    return " ".join(toks), set(toks)


def name_sim(a_toks, b_toks, a_str, b_str):
    """Best of: difflib ratio on full strings, token Jaccard, and
    distinctive-token overlap (generic words ignored)."""
    ratio = difflib.SequenceMatcher(None, a_str, b_str).ratio()
    jac = len(a_toks & b_toks) / max(1, len(a_toks | b_toks))
    a_d = {t for t in a_toks if t not in GENERIC_NAME_WORDS}
    b_d = {t for t in b_toks if t not in GENERIC_NAME_WORDS}
    if a_d and b_d:
        dist = len(a_d & b_d) / max(1, min(len(a_d), len(b_d)))
    else:
        dist = 0.0
    return max(ratio, jac, dist)


def street_sim(a_num, a_core, b_num, b_core):
    if not a_num or not b_num or a_num != b_num:
        return 0.0
    if not a_core or not b_core:
        return 0.0
    return len(a_core & b_core) / max(1, min(len(a_core), len(b_core)))


# ---------------------------------------------------------------- registries

def tx_street(raw_addr, city):
    """TX location_address is 'STREET  CITY TX- ZIP+4' -- strip the tail."""
    a = raw_addr or ""
    if city:
        idx = a.upper().rfind(city.upper())
        if idx > 0:
            a = a[:idx]
    return a.strip()


def load_registry(state):
    rows = json.load(open(os.path.join(LIC_DIR, f"{state.lower()}_raw.json")))
    out = []
    for r in rows:
        if state == "TX":
            if r.get("operation_status") != "Y":
                continue
            if r.get("operation_type") not in (
                "Licensed Center", "Licensed Child-Care Home",
                "Registered Child-Care Home", "Listed Family Home",
            ):
                continue  # excludes General Residential Operation + Child Placing Agency
            name = r.get("operation_name") or ""
            addr = tx_street(r.get("location_address"), r.get("city"))
            city = r.get("city") or ""
            z = zip5(r.get("zipcode"))
            phone = digits(r.get("phone_number"))
            key = str(r.get("operation_number") or "")
            rec = {"registry": "tx", "key": key, "row": r}
        elif state == "PA":
            if r.get("provider_type") == "Other":
                continue  # 933 non-child-care rows
            name = r.get("facility_name") or ""
            addr = r.get("facility_address") or ""
            city = r.get("facility_city") or ""
            z = zip5(r.get("facility_zip_code"))
            phone = digits(r.get("facility_phone"))
            key = str(r.get("license_number") or "")
            rec = {"registry": "pa", "key": key, "row": r}
        else:  # VT
            name = r.get("provider_name") or ""
            addr = r.get("address_1") or ""
            city = r.get("provider_town") or ""
            z = zip5(r.get("zip_code"))
            phone = digits(r.get("phone_number"))
            key = str(r.get("license_id") or "")
            rec = {"registry": "vt", "key": key, "row": r}
        num, core = norm_street(addr)
        nstr, ntoks = norm_name(name)
        rec.update({
            "name": name, "nstr": nstr, "ntoks": ntoks,
            "addr_num": num, "addr_core": core,
            "city_slug": slugify(city), "zip": z, "phone": phone,
        })
        if num and z:
            out.append(rec)
    return out


def load_schools(state):
    idx = json.load(open(os.path.join(DATA_DIR, f"index-{state}.json")))
    files = sorted(set(idx.values()))
    schools = []
    for f in files:
        for s in json.load(open(os.path.join(DATA_DIR, f))):
            if s.get("state") != state:
                continue
            num, core = norm_street(s.get("address"))
            nstr, ntoks = norm_name(s.get("name"))
            schools.append({
                "slug": s["slug"], "src": s.get("src"),
                "name": s.get("name"), "nstr": nstr, "ntoks": ntoks,
                "addr_num": num, "addr_core": core,
                "city_slug": slugify(s.get("city")),
                "zip": zip5(s.get("zip")), "phone": digits(s.get("phone")),
            })
    return schools


# ---------------------------------------------------------------- matching

def match_state(state):
    reg = load_registry(state)
    schools = load_schools(state)
    # candidate index: (zip5, street number) -> registry rows
    by_key = defaultdict(list)
    for r in reg:
        by_key[(r["zip"], r["addr_num"])].append(r)

    # score every (school, candidate) pair that shares zip + street no.
    pairs = []  # (score, tier, school, reg_row)
    for s in schools:
        if not s["addr_num"] or not s["zip"]:
            continue
        for r in by_key.get((s["zip"], s["addr_num"]), []):
            if s["city_slug"] != r["city_slug"]:
                continue
            ss = street_sim(s["addr_num"], s["addr_core"],
                            r["addr_num"], r["addr_core"])
            if ss < 0.8:
                continue
            ns = name_sim(s["ntoks"], r["ntoks"], s["nstr"], r["nstr"])
            phone_eq = bool(s["phone"] and r["phone"] and s["phone"] == r["phone"])
            phone_conflict = bool(s["phone"] and r["phone"] and s["phone"] != r["phone"])
            exact = (s["nstr"] == r["nstr"] and s["addr_core"] == r["addr_core"])
            if phone_conflict and not exact:
                continue  # different phone at same address = different site
            if ns >= 0.85:
                tier = "A"
            elif ns >= 0.70 and phone_eq:
                tier = "B"
            else:
                continue
            score = round(0.6 * ns + 0.4 * ss + (0.05 if phone_eq else 0.0), 4)
            pairs.append((score, tier, s, r, ns, ss))

    # greedy one-to-one by score desc; near-ties (<0.05 apart for the
    # same school or the same registry row) go to ambiguous review.
    pairs.sort(key=lambda p: -p[0])
    used_school, used_reg = set(), set()
    accepted, ambiguous = [], []
    by_school = defaultdict(list)
    by_reg = defaultdict(list)
    for p in pairs:
        by_school[p[2]["slug"]].append(p)
        by_reg[p[3]["key"]].append(p)
    for p in pairs:
        slug, key = p[2]["slug"], p[3]["key"]
        if slug in used_school or key in used_reg:
            continue
        best_s = by_school[slug][0]
        best_r = by_reg[key][0]
        # ambiguous if another candidate for the same school/row is
        # within 0.05 of the best score
        alt_s = [q for q in by_school[slug] if q is not best_s]
        alt_r = [q for q in by_reg[key] if q is not best_r]
        if (alt_s and best_s[0] - alt_s[0][0] < 0.05) or \
           (alt_r and best_r[0] - alt_r[0][0] < 0.05):
            ambiguous.append({
                "school_slug": slug, "school_name": p[2]["name"],
                "candidates": [
                    {"key": q[3]["key"], "name": q[3]["name"],
                     "score": q[0], "tier": q[1]}
                    for q in sorted(by_school[slug], key=lambda q: -q[0])[:3]
                ],
            })
            used_school.add(slug)
            used_reg.add(key)
            continue
        used_school.add(slug)
        used_reg.add(key)
        accepted.append({
            "slug": slug, "src": p[2]["src"],
            "school_name": p[2]["name"],
            "registry": p[3]["registry"], "key": key,
            "registry_name": p[3]["name"],
            "score": p[0], "tier": p[1],
            "name_sim": round(p[4], 3), "street_sim": round(p[5], 3),
            "row": p[3]["row"],
        })

    stats = {
        "state": state,
        "registry_rows_gross": len(json.load(open(os.path.join(LIC_DIR, f"{state.lower()}_raw.json")))),
        "registry_rows_eligible": len(reg),
        "schools_in_state": len(schools),
        "schools_with_address": sum(1 for s in schools if s["addr_num"] and s["zip"]),
        "candidate_pairs": len(pairs),
        "matched": len(accepted),
        "ambiguous_held": len(ambiguous),
        "match_rate_of_eligible_registry": round(len(accepted) / max(1, len(reg)), 4),
        "match_rate_of_schools": round(len(accepted) / max(1, len(schools)), 4),
        "by_src": dict(Counter(a["src"] for a in accepted)),
        "by_tier": dict(Counter(a["tier"] for a in accepted)),
    }
    return accepted, ambiguous, stats


def main():
    all_stats = {}
    for state in ("VT", "TX", "PA"):
        accepted, ambiguous, stats = match_state(state)
        with open(os.path.join(LIC_DIR, f"matches_{state.lower()}.json"), "w") as fh:
            json.dump(accepted, fh)
        with open(os.path.join(LIC_DIR, f"ambiguous_{state.lower()}.json"), "w") as fh:
            json.dump(ambiguous, fh)
        all_stats[state] = stats
        print(f"{state}: matched {stats['matched']} of {stats['registry_rows_eligible']} eligible "
              f"registry rows ({stats['match_rate_of_eligible_registry']*100:.1f}%) and "
              f"{stats['schools_in_state']} schools ({stats['match_rate_of_schools']*100:.1f}%); "
              f"ambiguous held: {stats['ambiguous_held']}; by src {stats['by_src']}; tiers {stats['by_tier']}")
    with open(os.path.join(LIC_DIR, "match_stats.json"), "w") as fh:
        json.dump(all_stats, fh, indent=2)


if __name__ == "__main__":
    main()
