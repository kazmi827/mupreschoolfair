#!/usr/bin/env python3
"""Build the licensing enrichment shards from the fuzzy-match output.

Reads data/licensing/matches_<st>.json (see match_licensing.py) and
emits compact per-school licensing records, packed into shards
following the depth-shard pattern:

  site/lib/preschools-data/licensing/L-<n>.json   (each <= 90,000 bytes)
  site/lib/preschools-data/licensing-index-<ST>.json  (slug -> shard file)

Record shape (only fields the registry actually reports for that
school -- missing stays missing, never invented):
  common: s (slug), st, lic (license/operation number), typ (provider
          type label), cap (licensed capacity), asOf ("2026-12-02")
  TX:     opId, permit, issued, hours, days, web, email, sub, ages,
          def {h,mh,m,ml,l} (non-zero levels only), insp, corr/adv/closed
          (only when the state flags them "Y")
  PA:     licIss, licExp, stars, email, sub, neg (only when "Yes")
  VT:     licStart, licEnd, capAge {inf,tod,pre,sch} (non-zero only),
          stars, accred, hours, sched, preK, vac {inf,tod,pre,sch}
          (non-zero only) + vacAsOf, email

No fees/tuition anywhere -- no registry publishes them. No safety
score, grade or ranking is computed from TX deficiencies; the counts
are stored exactly as the state publishes them.

Usage: python3 scripts/build_licensing_shards.py
"""
import json
import os
import re

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIC_DIR = os.path.join(BASE, "data", "licensing")
OUT_DIR = os.path.join(BASE, "site", "lib", "preschools-data", "licensing")

AS_OF = "2026-12-02"
MAX_BYTES = 90000

SCHOOLS = {}


def load_schools():
    for st in ("VT", "TX", "PA"):
        idx = json.load(open(os.path.join(BASE, "site", "lib",
                                          "preschools-data", f"index-{st}.json")))
        for f in sorted(set(idx.values())):
            for s in json.load(open(os.path.join(BASE, "site", "lib",
                                                "preschools-data", f))):
                SCHOOLS[s["slug"]] = s


def date_only(v):
    """'2010-05-05T00:00:00.000' -> '2010-05-05'; already-date -> itself."""
    if not v:
        return None
    v = str(v).strip()
    m = re.match(r"^(\d{4}-\d{2}-\d{2})", v)
    return m.group(1) if m else None


def num(v):
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    if n != n:  # NaN
        return None
    return int(n) if n == int(n) else n


def fmt_time(v):
    """'07:00 AM' / '7:45:00 AM' -> '7:00 AM' / '7:45 AM'."""
    if not v:
        return None
    m = re.match(r"^0*(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)$",
                 str(v).strip(), re.I)
    if not m:
        return str(v).strip()
    return f"{int(m.group(1))}:{m.group(2)} {m.group(3).upper()}"


def fmt_hours_range(v):
    """'07:00 AM-05:30 PM' -> '7:00 AM-5:30 PM'."""
    if not v:
        return None
    parts = str(v).split("-")
    if len(parts) != 2:
        return str(v).strip()
    a, b = fmt_time(parts[0]), fmt_time(parts[1])
    return f"{a}–{b}" if a and b else str(v).strip()


def fmt_days(v):
    """'Mon,Tue,Wed,Thu,Fri' -> 'Mon–Fri'; anything else kept as-is."""
    if not v:
        return None
    days = [d.strip() for d in str(v).split(",")]
    if days == ["Mon", "Tue", "Wed", "Thu", "Fri"]:
        return "Mon–Fri"
    return ", ".join(days)


def clean_web(v):
    if not v:
        return None
    u = str(v).strip()
    if " " in u or "." not in u:
        return None
    return u


def clean_email(v):
    if not v:
        return None
    e = str(v).strip()
    return e if "@" in e and "." in e and " " not in e else None


def build_tx(a):
    r = a["row"]
    rec = {
        "s": a["slug"], "st": "TX",
        "lic": str(r.get("operation_number") or ""),
        "typ": r.get("operation_type") or None,
        "cap": num(r.get("total_capacity")),
        "asOf": AS_OF,
        "opId": str(r.get("operation_id") or "") or None,
        "permit": r.get("type_of_issuance") or None,
        "issued": date_only(r.get("issuance_date")),
        "hours": fmt_hours_range(r.get("hours_of_operation")),
        "days": fmt_days(r.get("days_of_operation")),
        "web": clean_web(r.get("website_address")),
        "email": clean_email(r.get("email_address")),
        "sub": True if r.get("accepts_child_care_subsidies") == "Y" else (
            False if r.get("accepts_child_care_subsidies") == "N" else None),
        "ages": r.get("licensed_to_serve_ages") or None,
        "insp": num(r.get("total_inspections")),
    }
    defs = {}
    for key, col in (("h", "deficiency_high"), ("mh", "deficiency_medium_high"),
                     ("m", "deficiency_medium"), ("ml", "deficiency_medium_low"),
                     ("l", "deficiency_low")):
        n = num(r.get(col))
        if n:
            defs[key] = n
    if defs:
        rec["def"] = defs
    for key, col in (("corr", "corrective_action"), ("adv", "adverse_action"),
                     ("closed", "temporarily_closed")):
        if r.get(col) == "Y":
            rec[key] = True
    return {k: v for k, v in rec.items() if v is not None}


def build_pa(a):
    r = a["row"]
    stars = (r.get("star_level") or "").replace("–", "-").strip()
    if stars in ("", "No STAR Level"):
        stars = None
    rec = {
        "s": a["slug"], "st": "PA",
        "lic": str(r.get("license_number") or ""),
        "typ": r.get("provider_type") or None,
        "cap": num(r.get("capacity")),
        "asOf": AS_OF,
        "licIss": date_only(r.get("license_issue_date")),
        "licExp": date_only(r.get("license_exp_date")),
        "stars": stars,
        "email": clean_email(r.get("facility_email")),
        "sub": True if r.get("subsidy_agreement") == "Yes" else (
            False if r.get("subsidy_agreement") == "No" else None),
    }
    if r.get("negative_sanctions") == "Yes":
        rec["neg"] = True
    return {k: v for k, v in rec.items() if v is not None}


def build_vt(a):
    r = a["row"]
    stars = (r.get("current_stars_level") or "").strip()
    if stars == "Not Rated":
        stars = None
    cap_age = {}
    for key, col in (("inf", "infant_licensed_capacity"),
                     ("tod", "toddler_licensed_capacity"),
                     ("pre", "preschool_licensed_capacity"),
                     ("sch", "school_age_licensed_capacity")):
        n = num(r.get(col))
        if n:
            cap_age[key] = n
    vac = {}
    for key, col in (("inf", "reported_infant_vacancies"),
                     ("tod", "reported_toddler_vacancies"),
                     ("pre", "reported_preschool_vacancies"),
                     ("sch", "reported_school_age_vacancies")):
        n = num(r.get(col))
        if n:
            vac[key] = n
    start, end = fmt_time(r.get("usual_program_start")), fmt_time(r.get("usual_program_end"))
    hours = f"{start}–{end}" if start and end else None
    pre_k = (r.get("prequalified_prekindgarten_program") or "").strip()
    pre_k = pre_k.replace("Prequalified PreK Program - ", "") or None
    rec = {
        "s": a["slug"], "st": "VT",
        "lic": str(r.get("license_id") or ""),
        "typ": r.get("license_type") or None,
        "cap": num(r.get("total_licensed_capacity")),
        "asOf": AS_OF,
        "licStart": date_only(r.get("current_license_start_date")),
        "licEnd": date_only(r.get("current_license_end_date")),
        "stars": stars,
        "accred": (r.get("accreditation") or "").strip() or None,
        "hours": hours,
        "sched": (r.get("special_schedule") or "").strip() or None,
        "preK": pre_k,
        "email": clean_email(r.get("email_address")),
    }
    if cap_age:
        rec["capAge"] = cap_age
    if vac:
        rec["vac"] = vac
        rec["vacAsOf"] = date_only(r.get("date_capacity_and_vacancies_reported"))
    return {k: v for k, v in rec.items() if v is not None}


BUILDERS = {"tx": build_tx, "pa": build_pa, "vt": build_vt}


def main():
    load_schools()
    records = []
    for st in ("VT", "TX", "PA"):
        for a in json.load(open(os.path.join(LIC_DIR, f"matches_{st.lower()}.json"))):
            records.append(BUILDERS[a["registry"]](a))
    # sort like the depth shards: state, city, name
    records.sort(key=lambda r: (
        r["st"],
        (SCHOOLS[r["s"]].get("city") or ""),
        (SCHOOLS[r["s"]].get("name") or ""),
    ))
    os.makedirs(OUT_DIR, exist_ok=True)
    # greedy pack, <= 90,000 bytes per shard
    shards, cur, cur_bytes = [], [], 2  # "[]"
    for rec in records:
        b = len(json.dumps(rec, separators=(",", ":")).encode("utf-8")) + 1
        if cur and cur_bytes + b > MAX_BYTES:
            shards.append(cur)
            cur, cur_bytes = [], 2
        cur.append(rec)
        cur_bytes += b
    if cur:
        shards.append(cur)

    index = {"VT": {}, "TX": {}, "PA": {}}
    for i, shard in enumerate(shards, 1):
        fname = f"L-{i}.json"
        with open(os.path.join(OUT_DIR, fname), "w") as fh:
            json.dump(shard, fh, separators=(",", ":"))
        for rec in shard:
            index[rec["st"]][rec["s"]] = fname
    for st, mapping in index.items():
        with open(os.path.join(BASE, "site", "lib", "preschools-data",
                               f"licensing-index-{st}.json"), "w") as fh:
            json.dump(mapping, fh, separators=(",", ":"))
    sizes = [(f"L-{i}.json", os.path.getsize(os.path.join(OUT_DIR, f"L-{i}.json")))
             for i in range(1, len(shards) + 1)]
    print(f"records: {len(records)}  shards: {len(shards)}  "
          f"max size: {max(s for _, s in sizes)} bytes (cap 90,000)")
    for st in ("VT", "TX", "PA"):
        print(f"  {st}: {len(index[st])} schools enriched")
    print("  shard sizes:", sizes)


if __name__ == "__main__":
    main()
