# Builds the Norwegian Storting vote snapshot.
#
#   python scripts/parse-no-votes.py
#
# Source: Stortinget open data export API, current session 2026-2027.
#   saker?sesjonid=...       -> cases
#   voteringer?sakid=...     -> votes in a case
#   voteringsresultat?voteringid=... -> per-representative result
#
# Vote codes: 3 = for, 2 = mot, 1 = ikke til stede.
# The site keeps the most recent recorded personal votes in a checked-in
# snapshot so the detail page does not fan out to dozens of API calls.

import json
import os
import re
import time
import urllib.error
import urllib.request

BASE = "https://data.stortinget.no/eksport"
SESSIONS = ["2026-2027"]
OUT_PATH = "src/countries/no/data/votes.json"
LIMIT = 8

VOTE_MAP = {3: "yes", 2: "no", 1: "absent"}


def get_json(path):
    request = urllib.request.Request(
        f"{BASE}/{path}",
        headers={"User-Agent": "representative-refresh/1.0"},
    )
    for attempt in range(6):
        try:
            time.sleep(0.2)
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            if error.code == 429:
                time.sleep(2 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"rate limited: {path}")


def date_from(value):
    match = re.search(r"/Date\((\d+)", value or "")
    if not match:
        return ""
    from datetime import datetime, timezone

    return datetime.fromtimestamp(int(match.group(1)) / 1000, timezone.utc).date().isoformat()


def main():
    cases = []
    for session in SESSIONS:
        cases.extend(
            get_json(f"saker?sesjonid={session}&format=json").get("saker_liste", [])
        )
    cases.sort(key=lambda case: case.get("sist_oppdatert_dato", ""), reverse=True)

    votes = []
    for case in cases:
        if len(votes) >= LIMIT:
            break
        case_id = case.get("id")
        if not case_id:
            continue
        title = case.get("korttittel") or case.get("tittel") or f"Sak {case_id}"
        try:
            voteringer = get_json(
                f"voteringer?sakid={case_id}&format=json"
            ).get("sak_votering_liste", [])
        except Exception:
            continue
        for votering in voteringer:
            if len(votes) >= LIMIT:
                break
            if not votering.get("personlig_votering"):
                continue
            vote_id = votering.get("alternativ_votering_id")
            if not vote_id:
                continue
            try:
                result = get_json(
                    f"voteringsresultat?voteringid={vote_id}&format=json"
                )
            except Exception:
                continue
            positions = {}
            for entry in result.get("voteringsresultat_liste", []):
                representative = entry.get("representant") or {}
                member_id = representative.get("id")
                if member_id:
                    positions[member_id] = VOTE_MAP.get(entry.get("votering"), "unknown")
            if not positions:
                continue
            theme = votering.get("votering_tema") or ""
            votes.append(
                {
                    "id": f"no:storting:{vote_id}",
                    "date": date_from(votering.get("votering_tid"))
                    or date_from(case.get("sist_oppdatert_dato")),
                    "title": f"{title}: {theme}".strip(": "),
                    "result": "passed" if votering.get("vedtatt") else "failed",
                    "ayes": votering.get("antall_for"),
                    "noes": votering.get("antall_mot"),
                    "sourceUrl": f"{BASE}/voteringsresultat?voteringid={vote_id}",
                    "positions": positions,
                }
            )

    if len(votes) < 8:
        raise SystemExit(f"expected at least 8 votes, got {len(votes)}")

    votes.sort(key=lambda item: (item["date"], item["id"]), reverse=True)
    votes = votes[:LIMIT]
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(
            {
                "generatedAt": "2026-12-08",
                "source": (
                    "Stortinget open data export (session 2026-2027)"
                ),
                "note": (
                    "The 60 most recent recorded personal votes. Positions are keyed "
                    "by Stortinget representative id."
                ),
                "votes": votes,
            },
            handle,
            ensure_ascii=False,
            indent=1,
        )
        handle.write("\n")

    print(
        "wrote",
        len(votes),
        "votes,",
        len(votes[0]["positions"]),
        "positions in the latest",
    )


if __name__ == "__main__":
    main()
