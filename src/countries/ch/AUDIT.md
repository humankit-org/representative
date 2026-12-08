# Switzerland â€” country audit

Last audited: 2026-12-08
Sample postcode: `8001` (resolved in 50ms)
Officials returned: **46** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| National Council | 36 | 0 | 0 |
| Council of States | 2 | 0 | 0 |
| Federal Council | 8 | 0 | 0 |
| **Total** | **46** | **0** | **0** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

No vote pages: this country has no national votes provider.

## Findings

- No votes page: the Parliament OData endpoint returned repeated 504s.
- No portraits for National Council, Council of States or Federal Council.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Revisit as a batch export; add parlament.ch portraits.

## Sources and notes

- swisstopo — Amtliches Ortschaftenverzeichnis mit Postleitzahl und Perimeter (AMTOVZ), supplemented by GeoNames CH for PO-box and large-account codes
- Swiss Federal Assembly OData service (ws.parlament.ch), sitting members, language EN
- Swiss Federal Assembly OData service; departments and presidency verified against admin.ch

- Postcodes come from swisstopo's official locality and postcode register, supplemented by GeoNames for PO-box and large-account codes that the official register does not list.
- National Council and Council of States members are elected per canton. The canton is a multi-member constituency, so this lists every member elected there, not a single district member.
- Cantonal parliaments, cantonal governments and municipal councils are not included; Switzerland has no national machine-readable roster for those tiers.
- The government snapshot is 7 December 2026. Guy Parmelin has resigned; the Federal Assembly elects his successor on 9 December 2026, so the Federal Council panel must be refreshed after that date.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
