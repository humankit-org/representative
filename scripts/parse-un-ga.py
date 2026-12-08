# Builds the country-level UN General Assembly vote snapshot.
#
#   python scripts/parse-un-ga.py
#
# Source: UN Dag Hammarskjöld Library, "United Nations General Assembly Voting
# Data: resolutions 1 (11 December 1946) to 81/1 (17 September 2026)", version 6
# (15 October 2026), https://digitallibrary.un.org/record/4060887.
# Terms: non-commercial use, with attribution. This file records that licence.
#
# The UN records votes by member state, not by individual officials. The site
# therefore shows these in a separate country-level view, not on a person's card.

import csv
import json
import os
import urllib.request

CSV_URL = (
    "https://digitallibrary.un.org/record/4060887/files/2026_10_15_votes_ga.csv"
)
CSV_PATH = "scripts/.cache/misc/un-ga.csv"
OUT_PATH = "src/data/un-votes.json"
SINCE = "2023-01-01"
LIMIT = 30

TARGETS = {
    "at": ("AUT", "Austria"),
    "au": ("AUS", "Australia"),
    "br": ("BRA", "Brazil"),
    "ca": ("CAN", "Canada"),
    "ch": ("CHE", "Switzerland"),
    "cn": ("CHN", "China"),
    "de": ("DEU", "Germany"),
    "dk": ("DNK", "Denmark"),
    "es": ("ESP", "Spain"),
    "fr": ("FRA", "France"),
    "gb": ("GBR", "United Kingdom"),
    "hu": ("HUN", "Hungary"),
    "id": ("IDN", "Indonesia"),
    "in": ("IND", "India"),
    "it": ("ITA", "Italy"),
    "jp": ("JPN", "Japan"),
    "kr": ("KOR", "South Korea"),
    "mx": ("MEX", "Mexico"),
    "my": ("MYS", "Malaysia"),
    "nl": ("NLD", "Netherlands"),
    "no": ("NOR", "Norway"),
    "pk": ("PAK", "Pakistan"),
    "pl": ("POL", "Poland"),
    "pt": ("PRT", "Portugal"),
    "se": ("SWE", "Sweden"),
    "sg": ("SGP", "Singapore"),
    "th": ("THA", "Thailand"),
    "us": ("USA", "United States"),
    "vn": ("VNM", "Vietnam"),
    "za": ("ZAF", "South Africa"),
}

SITE_BY_ISO = {iso: code for code, (iso, _) in TARGETS.items()}
VOTE_MAP = {"Y": "yes", "N": "no", "A": "abstain", "X": "absent"}


def number(value):
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def main():
    if not os.path.exists(CSV_PATH):
        os.makedirs(os.path.dirname(CSV_PATH), exist_ok=True)
        print("downloading the UN General Assembly voting data")
        urllib.request.urlretrieve(CSV_URL, CSV_PATH)

    votes = {}
    seen = set()
    with open(CSV_PATH, encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            code = SITE_BY_ISO.get(row["ms_code"])
            if not code or row["date"] < SINCE:
                continue
            key = (code, row["undl_id"])
            if key in seen:
                continue
            seen.add(key)
            votes.setdefault(code, []).append(
                {
                    "id": row["undl_id"],
                    "date": row["date"],
                    "resolution": row["resolution"],
                    "title": row["title"].strip(),
                    "vote": VOTE_MAP.get(row["ms_vote"], "unknown"),
                    "ayes": number(row["total_yes"]),
                    "noes": number(row["total_no"]),
                    "abstentions": number(row["total_abstentions"]),
                    "sourceUrl": row["undl_link"],
                }
            )

    countries = {}
    for code, (iso, name) in TARGETS.items():
        entries = votes.get(code, [])
        entries.sort(key=lambda item: (item["date"], item["resolution"]), reverse=True)
        entries = entries[:LIMIT]
        if entries:
            countries[code] = {"name": name, "unCode": iso, "votes": entries}

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(
            {
                "generatedAt": "2026-12-07",
                "source": (
                    "UN Dag Hammarskjöld Library, United Nations General Assembly "
                    "Voting Data (version 6, 15 October 2026)"
                ),
                "note": (
                    "UN General Assembly votes are cast by member states, not by "
                    "individual officials. Non-commercial use, with attribution."
                ),
                "countries": countries,
            },
            handle,
            ensure_ascii=False,
            indent=1,
        )
        handle.write("\n")

    print(
        "wrote",
        len(countries),
        "countries,",
        sum(len(entry["votes"]) for entry in countries.values()),
        "recent votes",
    )


if __name__ == "__main__":
    main()
