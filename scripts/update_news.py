"""Collect a small, headline-only Danish news briefing for the static site."""

from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from html import unescape
import json
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "news.json"
FEEDS = [
    ("DR", "https://www.dr.dk/nyheder/service/feeds/allenyheder", "society"),
    ("Børsen", "https://borsen.dk/rss?feeder_proxy=1", None),
    ("Version2", "https://www.version2.dk/rss", "technology"),
]

TERMS = {
    "economy": re.compile(r"økonom|inflation|rente|aktie|børs|skat|finans|budget|virksomhed|marked|løn|bank|priser|erhverv", re.I),
    "leadership": re.compile(r"ledelse|leder|topchef|chef|direktør|medarbejder|arbejdsliv|arbejdsplads|bestyrelse|\bceo\b|organisation|team", re.I),
    "technology": re.compile(r"teknologi|tech|digital|software|computer|it-|kunstig intelligens|\bai\b|data|robot|cyber|internet|app", re.I),
}

STOCKS = [
    {
        "company": "Novo Nordisk",
        "ticker": "NOVO B",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"novo nordisk|wegovy|ozempic", re.I),
        "theme": re.compile(r"fedme|overvægt|diabetes|glp[- ]?1|lægemiddel|medicin|biotek", re.I),
        "reason": "Lægemidler og metabolisk sundhed",
    },
    {
        "company": "DSV",
        "ticker": "DSV",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"\bdsv\b", re.I),
        "theme": re.compile(r"logistik|fragt|forsyningskæde|supply chain|distribution", re.I),
        "reason": "Logistik og fragt",
    },
    {
        "company": "A.P. Møller–Mærsk",
        "ticker": "MAERSK B",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"m[aæ]rsk|maersk|a\.p\. m[oø]ller", re.I),
        "theme": re.compile(r"container|skibsfart|fragtrater|havne|shipping", re.I),
        "reason": "Containerfragt og skibsfart",
    },
    {
        "company": "Vestas",
        "ticker": "VWS",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"\bvestas\b", re.I),
        "theme": re.compile(r"vindm[oø]lle|vindenergi|vindkraft|vindpark|havvind", re.I),
        "reason": "Vindmøller og vindenergi",
    },
    {
        "company": "Ørsted",
        "ticker": "ORSTED",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"[oø]rsted", re.I),
        "theme": re.compile(r"havvind|offshore vind|havvindm[oø]lle", re.I),
        "reason": "Havvind og energiprojekter",
    },
    {
        "company": "Danske Bank",
        "ticker": "DANSKE",
        "exchange": "Nasdaq Copenhagen",
        "direct": re.compile(r"danske bank", re.I),
        "theme": re.compile(r"rente|bank|udl[aå]n|kredit|centralbank|indl[aå]nsrente", re.I),
        "reason": "Banker, renter og kredit",
    },
    {
        "company": "NVIDIA",
        "ticker": "NVDA",
        "exchange": "Nasdaq",
        "direct": re.compile(r"nvidia", re.I),
        "theme": re.compile(r"halvleder|grafikkort|gpu|datacenter|kunstig intelligens|\bai\b", re.I),
        "reason": "AI-chips og datacentre",
    },
]


def match_stocks(text):
    matches = []
    for kind in ("direct", "theme"):
        for stock in STOCKS:
            if stock["direct"].search(text):
                reason = "Selskabet nævnes i nyheden"
                matched = kind == "direct"
            elif stock["theme"].search(text):
                reason = stock["reason"]
                matched = kind == "theme"
            else:
                continue
            if matched and not any(item["ticker"] == stock["ticker"] for item in matches):
                matches.append({
                    "company": stock["company"],
                    "ticker": stock["ticker"],
                    "exchange": stock["exchange"],
                    "reason": reason,
                    "kind": kind,
                })
        if len(matches) >= 3:
            break
    return matches[:3]


def local_name(tag):
    return tag.rsplit("}", 1)[-1].lower()


def first_text(element, names):
    for child in element.iter():
        if local_name(child.tag) in names and child.text and child.text.strip():
            return child.text.strip()
    return ""


def parse_date(value):
    if not value:
        return ""
    try:
        parsed = parsedate_to_datetime(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    except (TypeError, ValueError, OverflowError):
        return ""


def read_feed(source, url, default_category):
    request = urllib.request.Request(url, headers={"User-Agent": "Morgenbrief/1.0 (headline links)"})
    with urllib.request.urlopen(request, timeout=25) as response:
        root = ET.fromstring(response.read())

    articles = []
    for entry in root.iter():
        if local_name(entry.tag) not in {"item", "entry"}:
            continue
        title = unescape(first_text(entry, {"title"})).strip()
        link = first_text(entry, {"link"})
        if not link:
            link_element = next((part for part in entry.iter() if local_name(part.tag) == "link" and part.attrib.get("href")), None)
            link = link_element.attrib["href"] if link_element is not None else ""
        if not title or not link or not link.startswith(("https://", "http://")):
            continue

        published = parse_date(first_text(entry, {"pubdate", "published", "updated", "date"}))
        summary = first_text(entry, {"description", "summary"})
        article = {
            "title": title,
            "url": link,
            "source": source,
            "published": published,
            "stocks": match_stocks(f"{title} {summary}"),
        }
        categories = {default_category} if default_category else set()
        searchable = f"{title} {summary}"
        categories.update(name for name, pattern in TERMS.items() if pattern.search(searchable))
        for category in categories:
            articles.append((category, article))
    return articles


def main():
    categories = {"economy": [], "leadership": [], "technology": [], "society": []}
    seen = {name: set() for name in categories}

    for source, url, default_category in FEEDS:
        try:
            articles = read_feed(source, url, default_category)
        except Exception as error:  # A single source outage should not hide the other feeds.
            print(f"Could not read {source}: {error}")
            continue
        for category, article in articles:
            key = article["url"].split("#", 1)[0]
            if key not in seen[category]:
                seen[category].add(key)
                categories[category].append(article)

    for articles in categories.values():
        articles.sort(key=lambda item: item["published"], reverse=True)
        del articles[12:]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    if OUTPUT.exists():
        try:
            previous = json.loads(OUTPUT.read_text(encoding="utf-8"))
            if previous.get("categories") == categories and previous.get("updated"):
                print("News headlines are unchanged.")
                return
        except (OSError, ValueError, AttributeError):
            pass
    OUTPUT.write_text(
        json.dumps({"updated": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"), "categories": categories}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print("Updated news JSON:", ", ".join(f"{key}={len(value)}" for key, value in categories.items()))


if __name__ == "__main__":
    main()
