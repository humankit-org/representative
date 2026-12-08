# Canada â€” country audit

Last audited: 2026-12-08
Sample postcode: `M5V 3A8` (resolved in 2032ms)
Officials returned: **5** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| House of Commons | 1 | 1 | 1 |
| Legislative Assembly of Ontario | 1 | 1 | 0 |
| Government | 3 | 3 | 0 |
| **Total** | **5** | **5** | **1** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- Chi Nguyen (`ca:mp:spadina-harbourfront:chi-nguyen`): 10 votes, 1980ms â€” /official/ca/ca%3Amp%3Aspadina-harbourfront%3Achi-nguyen

## Findings

- Federal House of Commons votes work; the live Represent resolve took ~2s and the official page ~2s.
- Provincial MNAs have no votes page.
- 5/5 officials had photos.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Provincial legislature votes are not covered; live Represent latency is noticeable but the loading UI helps.

## Sources and notes

- Represent Civic Information API (Open North)
- Wikidata

- Postal codes are matched by centroid; a postal code can cross districts.
- Municipal officials are not included; the city and ward are shown for context.
- Provincial data uses Represent's current boundary sets; Quebec uses the 2026 127-seat map and the 44th Legislature.
- If a provincial representative cannot be resolved, the provincial panel is omitted.
- Nunavut's territorial assembly is not covered by Represent; no postal-code autocomplete list is available.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
