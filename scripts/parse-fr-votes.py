# Builds the French National Assembly vote snapshot.
#
#   python scripts/parse-fr-votes.py
#
# Source: AssemblÃ©e nationale open data, 17th legislature scrutin archive
# (one JSON per scrutin). Each scrutin's ventilationVotes carries the
# decompteNominatif with the acteurRef (PA id) of every Pour/Contre/
# Abstention/Non-votant.
#
# The site keeps The 200 most recent recorded-vote scrutins. The provider reads
# this snapshot; it does not download the 31.9 MB archive per request.

import json
import os
import urllib.request
import zipfile

ZIP_URL = (
    "https://data.assemblee-nationale.fr/static/openData/repository/17/loi/"
    "scrutins/Scrutins.json.zip"
)
ZIP_PATH = "scripts/.cache/misc/fr-scrutins.zip"
OUT_PATH = "src/countries/fr/data/votes.json"
LIMIT = 200


def voters(node):
    if not node:
        return []
    votants = node.get("votant")
    if isinstance(votants, dict):
        votants = [votants]
    return [entry["acteurRef"] for entry in votants or []]


def main():
    if not os.path.exists(ZIP_PATH):
        os.makedirs(os.path.dirname(ZIP_PATH), exist_ok=True)
        print("downloading the AssemblÃ©e nationale scrutin archive")
        urllib.request.urlretrieve(ZIP_URL, ZIP_PATH)

    votes = []
    with zipfile.ZipFile(ZIP_PATH) as archive:
        for name in archive.namelist():
            if not name.endswith(".json"):
                continue
            try:
                scrutin = json.loads(archive.read(name))["scrutin"]
            except (KeyError, ValueError):
                continue
            if scrutin.get("modePublicationDesVotes") != "DecompteNominatif":
                continue
            positions = {}
            for group in (
                scrutin.get("ventilationVotes", {})
                .get("organe", {})
                .get("groupes", {})
                .get("groupe", [])
            ):
                decompte = group.get("vote", {}).get("decompteNominatif") or {}
                for acteur in voters(decompte.get("pours")):
                    positions[acteur] = "yes"
                for acteur in voters(decompte.get("contres")):
                    positions[acteur] = "no"
                for acteur in voters(decompte.get("abstentions")):
                    positions[acteur] = "abstain"
                for acteur in voters(decompte.get("nonVotants")):
                    positions[acteur] = "absent"
            if not positions:
                continue
            counts = scrutin.get("syntheseVote", {}).get("decompte", {})
            sort_code = scrutin.get("sort", {}).get("code", "")
            result = (
                "passed"
                if "adopt" in sort_code
                else "failed"
                if "rejet" in sort_code
                else "unknown"
            )
            votes.append(
                {
                    "id": f"fr:an:{scrutin['uid']}",
                    "date": scrutin["dateScrutin"],
                    "title": scrutin.get("titre")
                    or scrutin.get("objet", {}).get("libelle", ""),
                    "result": result,
                    "ayes": int(float(counts.get("pour", 0) or 0)),
                    "noes": int(float(counts.get("contre", 0) or 0)),
                    "sourceUrl": (
                        "https://www.assemblee-nationale.fr/dyn/17/scrutins/"
                        f"{scrutin['numero']}"
                    ),
                    "positions": positions,
                }
            )

    votes.sort(key=lambda item: (item["date"], item["id"]), reverse=True)
    votes = votes[:LIMIT]
    if len(votes) != LIMIT:
        raise SystemExit(f"expected {LIMIT} recent scrutins, got {len(votes)}")

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(
            {
                "generatedAt": "2026-12-08",
                "source": (
                    "AssemblÃ©e nationale open data, 17th legislature scrutin archive"
                ),
                "note": (
                    "The 200 most recent recorded-vote scrutins. Positions are keyed "
                    "by the AssemblÃ©e nationale acteurRef (PA id)."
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
        "scrutins,",
        len(votes[0]["positions"]),
        "positions in the latest",
    )


if __name__ == "__main__":
    main()
