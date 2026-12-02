import re, html, urllib.request, sys

BASE = "http://localhost:3210"
URLS = [
    "/", "/about",
    "/states", "/states/CA", "/states/TX",
    "/cities", "/cities/chicago-il",
    "/zips", "/zips/60608",
    "/counties", "/counties/cook-county-il",
    "/programs", "/programs/montessori-il",
    "/religious", "/religious/roman-catholic-il",
    "/districts",
    "/preschools/anchor-lutheran-school-anchorage-ak-02001352",
    "/preschools/academy-of-accelerated-learning-houston-tx-480003208585",
    "/preschools/acres-homes-houston-tx-hs57342198",
    "/preschools/primrose-school-of-shady-hollow-austin-tx-01912639",
    "/llms.txt", "/robots.txt", "/sitemap.xml",
    "/states/california",  # expected 404
    "/preschools/does-not-exist-xyz",  # expected 404
]
BANNED = [
    r"\bNCES\b", r"National Center for Education", r"Health and Human Services",
    r"\bHHS\b", r"Private School Universe", r"Common Core of Data",
    r"Office of Head Start", r"Administration for Children and Families",
    r"Source:", r"\bsources\b", r"survey", r"provided by", r"citation",
    r"\bAPI\b", r"U\.S\. Department of",
]
fails = 0
for path in URLS:
    url = BASE + path
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "smoke"})
        with urllib.request.urlopen(req, timeout=30) as r:
            status, body = r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        status, body = e.code, e.read().decode("utf-8", "replace")
    except Exception as e:
        print(f"FAIL {path}: {e}"); fails += 1; continue
    # visible text: strip scripts/styles, then tags
    text = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", body)
    text = re.sub(r"(?s)<[^>]+>", " ", text)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text)
    pats = [p for p in BANNED if not (path in ("/robots.txt", "/sitemap.xml") and p == r"\bAPI\b")]
    hits = [p for p in pats if re.search(p, text, re.I)]
    # title / description / canonical checks (html pages only)
    extra = ""
    if "text/html" in body or "<title>" in body:
        m = re.search(r"<title>(.*?)</title>", body, re.S)
        title = html.unescape(m.group(1)).strip() if m else ""
        d = re.search(r'<meta name="description" content="([^"]*)"', body)
        desc = html.unescape(d.group(1)) if d else ""
        c = re.search(r'<link rel="canonical" href="([^"]*)"', body)
        og = re.search(r'<meta property="og:url" content="([^"]*)"', body)
        graphs = len(re.findall(r'"@graph"', body))
        if len(title) > 65: extra += f" TITLE_LEN={len(title)}"
        if len(desc) > 160: extra += f" DESC_LEN={len(desc)}"
        if status == 200 and not c: extra += " NO_CANONICAL"
        if status == 200 and c and og and c.group(1) != og.group(1): extra += " OG!=CANON"
        if status == 200 and graphs != 1: extra += f" GRAPH={graphs}"
        if status == 404 and c: extra += " 404_HAS_CANONICAL"
    flag = "OK " if (not hits and not extra) else "FAIL"
    if hits or extra: fails += 1
    print(f"{flag} {status} {path} hits={hits}{extra}")

print("TOTAL_FAILS:", fails)
sys.exit(1 if fails else 0)
