# Denmark â€” country audit

Last audited: 2026-12-08
Sample postcode: `2100` (resolved in 122ms)
Officials returned: **57** in 4 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your municipality | 1 | 0 | 0 |
| The Folketing | 20 | 19 | 20 |
| The government | 21 | 21 | 21 |
| European Parliament | 15 | 0 | 15 |
| **Total** | **57** | **40** | **56** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Allan Feldt (`dk:oda:aktor:21386`): 10 votes, 511ms â€” /official/dk/dk%3Aoda%3Aaktor%3A21386
- Anders Storgaard (`dk:oda:aktor:21382`): 10 votes, 487ms â€” /official/dk/dk%3Aoda%3Aaktor%3A21382

## Findings

- Folketing and government cards have good photo coverage; the 21 officials without a Wikidata fallback show initials.
- 56 of 57 sampled officials had a See votes page. The missing one is the local mayor, who is not a member of the Folketing.
- Before this audit the provider showed the 10 latest Stemme rows, including `typeid=3` (not present). 76 of 194 members therefore looked like they had no recorded votes at all.

## Fixed in this audit

- The DK provider now requests only recorded positions (`typeid ne 3`), so Freja BrandhÃ¸j, Karina Lorentzen Dehnhardt and the other affected members show their last actual votes.
- Ministers get a note explaining that their Folketing seat is held by a substitute.
- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- 21 members still show initials because neither Wikidata nor Wikipedia had an image; `scripts/refresh-dk-photos.mjs` can be re-run.
- `ft.dk` blocks hotlinking (403), so official portraits cannot be used directly.
- Five ids appear in both the Folketing and government groups. This is intentional: ministers keep their seat and are listed in both the national and government tiers, not duplicate records.

## Sources and notes

- http://data.information.dk/open/dagi/geojson/dagi-500-postnumre.geojson joined onto DAGI kommuner
- http://data.information.dk/open/dagi/geojson/dagi-500-kommuner.geojson (DAGI 1:500.000)
- Wikidata SPARQL: P6 (head of government) on Q2177636
- https://oda.ft.dk/api (Aktør)
- Wikidata P18 / Wikipedia page images (CC BY-SA); official ft.dk URLs are WAF-blocked
- European Parliament term list

- filter: <formattedTitle>Medlem af Folketinget + <status>1</status>; may overcount against 179 seats
- Denmark has 179 seats. When a member becomes a minister a substitute takes the seat, so a storkreds list can include both.
- Member photos: 173 of 194 use a Wikidata/Wikipedia fallback because ft.dk blocks hotlinking; the rest show initials.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
