# Germany â€” country audit

Last audited: 2026-12-08
Sample postcode: `10117` (resolved in 70ms)
Officials returned: **265** in 4 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your state | 154 | 0 | 0 |
| The Bundestag | 13 | 0 | 13 |
| Federal executive | 2 | 0 | 0 |
| European Parliament | 96 | 0 | 96 |
| **Total** | **265** | **0** | **109** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Hanna Steinmüller (`de:abgeordnetenwatch:164996`): 10 votes, 1001ms â€” /official/de/de%3Aabgeordnetenwatch%3A164996
- Andreas Audretsch (`de:abgeordnetenwatch:175526`): 10 votes, 528ms â€” /official/de/de%3Aabgeordnetenwatch%3A175526

## Findings

- The Bundestag and EU MEP vote pages work. Landtag and government cards have no votes.
- No photos at audit time: the Bundestag snapshot had no portrait field and the EU MEP data had no photo field.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.
- A Wikidata `P18` fallback for Bundestag members was added via `scripts/refresh-de-photos.mjs`; the first pass was rate-limited, so coverage is partial.

## Known limitations / next steps

- Bundestag photo fallback currently has 67 portraits; re-run the refresh script when abgeordnetenwatch is not rate-limiting.
- Landtag photos and votes are not covered. The Bundesrat is not in the dataset.

## Sources and notes

- OpenWahlkreisMap (Bundeswahlleiterin + yetzt/postleitzahlen, ODbL); MIT
- abgeordnetenwatch.de API v2 (CC0)
- abgeordnetenwatch.de API v2 (CC0)
- Wikidata (P6 chancellor, P35 president, P6 state premiers)
- abgeordnetenwatch (CC0) for the EU delegation

- Bundestag: Bundestag 2025 - 2029. Under the 2023 electoral law a constituency winner can miss out on a seat if their party's second-vote coverage is exhausted.
- The local tier is not shown for Germany: there is no national open dataset for the roughly 11,000 municipal mayors.
- Landtag members are listed for the whole state. Landtag constituency numbering differs between the boundary data and the parliament data, so there is no district-level join.
- The federal cabinet is not listed; only the Chancellor and Federal President are sourced.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
