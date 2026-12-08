# Brazil â€” country audit

Last audited: 2026-12-08
Sample postcode: `01001-000` (resolved in 17ms)
Officials returned: **75** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Chamber of Deputies | 70 | 70 | 70 |
| Senate | 3 | 3 | 0 |
| The government | 2 | 0 | 0 |
| **Total** | **75** | **73** | **70** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- Adilson Barroso (`br:camara:221328`): 1 votes, 207ms â€” /official/br/br%3Acamara%3A221328
- Adriana Ventura (`br:camara:204528`): 2 votes, 153ms â€” /official/br/br%3Acamara%3A204528

## Findings

- Chamber votes work, but pages can show only 1â€“3 votes. The API returns individual positions only for nominal votes; in a sample of the latest 50 plenary votings only 3 had any individual records.
- The Senate has no votes page.
- 73/75 officials had photos.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Senate votes; explain the nominal-only limitation in the UI if desired.

## Sources and notes

- GeoNames BR postal-code export (CC BY 4.0)
- Câmara dos Deputados open data API and Senate open data API (current members)
- Presidência da República

- A CEP resolves to its state, not to a federal electoral district. Every deputy and senator returned for the state is listed.
- The Chamber of Deputies has 513 members elected by state; the Senate has three senators per state and the Federal District.
- GeoNames carries 5,525 general CEPs, not the full address-level register. A code not in the register is resolved to the most common state for its two-digit prefix.
- State legislative assemblies, governors and municipal governments are not included.
- The Council of Ministers is not listed; only the President and Vice President are shown.
- This exact CEP was not in the GeoNames register; the state was inferred from its two-digit prefix.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
