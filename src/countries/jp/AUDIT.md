# Japan â€” country audit

Last audited: 2026-12-08
Sample postcode: `100-0001` (resolved in 15ms)
Officials returned: **179** in 5 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| House of Representatives | 30 | 0 | 0 |
| Representatives (proportional) | 19 | 0 | 0 |
| House of Councillors | 11 | 0 | 11 |
| Councillors (proportional) | 100 | 0 | 100 |
| The government | 19 | 0 | 0 |
| **Total** | **179** | **0** | **111** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- 朝日 健太郎 (`jp:hc:7016004`): 10 votes, 71ms â€” /official/jp/jp%3Ahc%3A7016004
- 生稲 晃子 (`jp:hc:7022004`): 10 votes, 72ms â€” /official/jp/jp%3Ahc%3A7022004

## Findings

- House of Councillors votes work from a current-session snapshot; the House of Representatives mostly votes by standing and has no member-level page.
- No portraits at audit time.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Add Sangiin/Shugiin portraits; the Representatives' standing votes cannot be reconstructed per member.

## Sources and notes

- GeoNames JP postal-code export (CC BY 4.0), aggregated by three-digit prefix
- OpenSanctions jp_shugiin (House of Representatives, from the official Shugiin roster) and the official House of Councillors roster (sangiin.go.jp)
- Prime Minister's Office of Japan, List of Ministers (Takaichi Reshuffled Cabinet, 2 November 2026)

- A postcode resolves to its prefecture. It does not identify the single-member district, so every House of Representatives district member for the prefecture is listed.
- The House of Representatives has 465 seats (289 district, 176 proportional); 464 members were sitting at snapshot time, with 1 vacancy.
- The House of Councillors has 248 seats (148 district, 100 proportional); 246 members were sitting, with 2 vacancies. Tottori–Shimane and Tokushima–Kochi share a district.
- The Prime Minister and the 18 cabinet ministers are listed; the Emperor is not included.
- Chamber presidents sit outside their party caucuses and are shown as independents.
- Postcodes are matched by their first three digits; 27 prefixes that straddle a prefectural border fall back to the full postcode.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
