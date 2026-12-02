#!/usr/bin/env python3
"""Download the three Wave-1 licensing registries (VT + TX + PA) from
their official Socrata open-data APIs and store the raw JSON locally.

Free sources only, bulk API downloads -- no scraping of search portals.

  VT: data.vermont.gov  dataset ctdw-tmfz (Child Care Licensing)
  TX: data.texas.gov    dataset bc5r-88dy (Child Care Operations)
  PA: data.pa.gov       dataset ajn5-kaxt (Child Care Providers)

Output: data/licensing/<state>_raw.json  (full Socrata rows, as returned)
        data/licensing/download_log.json (row counts + fetch date)

Usage: python3 scripts/download_licensing.py
"""
import json
import os
import time
import urllib.request

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(BASE, "data", "licensing")

DATASETS = {
    "VT": ("data.vermont.gov", "ctdw-tmfz"),
    "TX": ("data.texas.gov", "bc5r-88dy"),
    "PA": ("data.pa.gov", "ajn5-kaxt"),
}

PAGE = 50000  # Socrata $limit per request


def fetch_all(domain, dataset_id):
    rows = []
    offset = 0
    while True:
        url = (
            f"https://{domain}/resource/{dataset_id}.json"
            f"?$limit={PAGE}&$offset={offset}&$order=:id"
        )
        req = urllib.request.Request(url, headers={"User-Agent": "MyPreschoolFair licensing pilot"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            batch = json.load(resp)
        rows.extend(batch)
        if len(batch) < PAGE:
            break
        offset += PAGE
    return rows


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    log = {"fetched": time.strftime("%Y-%m-%d"), "states": {}}
    for state, (domain, dsid) in DATASETS.items():
        rows = fetch_all(domain, dsid)
        path = os.path.join(OUT_DIR, f"{state.lower()}_raw.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(rows, fh)
        log["states"][state] = {
            "domain": domain,
            "dataset": dsid,
            "rows": len(rows),
            "bytes": os.path.getsize(path),
        }
        print(f"{state}: {len(rows)} rows -> {path}")
    with open(os.path.join(OUT_DIR, "download_log.json"), "w", encoding="utf-8") as fh:
        json.dump(log, fh, indent=2)
    print("done")


if __name__ == "__main__":
    main()
