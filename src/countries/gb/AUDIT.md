# Great Britain â€” country audit

Last audited: 2026-12-08
Sample postcode: `SW1A 1AA` (resolved in 84ms)
Officials returned: **3** in 2 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| House of Commons | 1 | 1 | 1 |
| Government | 2 | 0 | 0 |
| **Total** | **3** | **1** | **1** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- Rachel Blake (`gb:commons:5257`): 10 votes, 2496ms â€” /official/gb/gb%3Acommons%3A5257

## Findings

- House of Commons votes work; the sampled page took ~2.5s.
- Government officials (PM/chancellor) had no portraits at the sample; the MP did.
- The House of Lords is not covered.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Add government portraits; Lords are appointed and have no comparable vote page.

## Sources and notes

- mySociety 2025 postcode lookup (CC-BY-4.0), aggregated to postcode sectors
- UK Parliament Members API
- Wikidata (P35 monarch, P6 Prime Minister)

- Great Britain only: Northern Ireland postcodes are not included.
- The UK has no EU tier.
- Local councils are not included: there is no national dataset of council leaders.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
