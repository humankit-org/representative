# Norway â€” country audit

Last audited: 2026-12-08
Sample postcode: `0150` (resolved in 341ms)
Officials returned: **42** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your municipality | 1 | 0 | 0 |
| The Storting | 20 | 20 | 20 |
| The government | 21 | 21 | 0 |
| **Total** | **42** | **41** | **20** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- Agnes Nærland Viljugrein (`no:storting:AGNVIL`): 8 votes, 287ms â€” /official/no/no%3Astorting%3AAGNVIL
- Aina Stenersen (`no:storting:AICS`): 8 votes, 115ms â€” /official/no/no%3Astorting%3AAICS

## Findings

- Storting votes work from an 8-vote current-session snapshot; government cards have no votes.
- 41/42 officials had photos.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Larger Storting fetches hit API rate limits; keep the snapshot fresh.

## Sources and notes

- Bring postnummerregister (ANSI); SSB classification 131/543
- Wikipedia — Liste over ordførere i Norge 2023–2027; Liste over Norges fylkesordførere
- Stortinget open data — dagens representanter
- Stortinget open data (regjering); Wikidata P35 (monarch)

- Postcodes come from Bring's postnummerregister and map to the municipality that serves the code.
- Mayors are elected indirectly by the municipal council; county mayors are elected by the county council.
- The Storting's 19 constituencies follow the pre-2020 counties, so a municipality can sit in a different constituency than its current county (for example Hamar is in Hedmark, not Innlandet).
- The Storting snapshot is the 2025–2029 term; substitutes are included while ministers are on leave from their seats.
- Municipal and county councils are not listed member by member; only the mayor and county mayor are shown.
- Norway is not a member of the European Union, so there is no European Parliament tier.
- Oslo is both a municipality and a county, so its mayor also serves as county mayor; the county panel is not repeated.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
