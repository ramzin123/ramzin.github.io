#!/usr/bin/env python3
"""Refresh a small, link-only technology headlines cache from official RSS/Atom feeds."""
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

FEEDS = [
    ("AWS News Blog", "https://aws.amazon.com/blogs/aws/feed/"),
    ("GitHub Blog", "https://github.blog/feed/"),
    ("CISA Advisories", "https://www.cisa.gov/news-events/cybersecurity-advisories.xml"),
]
OUT = Path(__file__).resolve().parents[1] / "assets" / "tech-news.json"

def local(tag):
    return tag.rsplit("}", 1)[-1].lower()

def child_text(node, names):
    for el in node.iter():
        if local(el.tag) in names and el.text and el.text.strip():
            return el.text.strip()
    return ""

def parse_feed(source, url, raw):
    root = ET.fromstring(raw)
    rows = []
    for node in root.iter():
        if local(node.tag) not in {"item", "entry"}:
            continue
        title = child_text(node, {"title"})
        link = ""
        for el in node:
            if local(el.tag) == "link":
                link = (el.attrib.get("href") or el.text or "").strip()
                if el.attrib.get("rel") in (None, "alternate"):
                    break
        date = child_text(node, {"pubdate", "published", "updated", "date"})
        if title and link.startswith("https://"):
            rows.append({"source": source, "title": re.sub(r"\s+", " ", title), "url": link, "publishedAt": date})
        if len(rows) >= 8:
            break
    return rows

items = []
for source, url in FEEDS:
    request = urllib.request.Request(url, headers={"User-Agent": "RRPG-Portfolio-News/1.0", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            items.extend(parse_feed(source, url, response.read(2_000_000)))
    except Exception as exc:
        print(f"Feed unavailable: {source}: {exc}")
items.sort(key=lambda row: row.get("publishedAt", ""), reverse=True)
OUT.write_text(json.dumps({"updatedAt": datetime.now(timezone.utc).isoformat(), "items": items[:18]}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Wrote {min(len(items), 18)} headlines to {OUT}")
