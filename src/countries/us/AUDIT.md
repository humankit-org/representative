# United States â€” country audit

Last audited: 2026-12-08
Sample postcode: `94103` (resolved in 64ms)
Officials returned: **9** in 6 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Mayor | 1 | 0 | 0 |
| State legislature | 2 | 2 | 0 |
| Governor | 1 | 1 | 0 |
| U.S. House of Representatives | 1 | 1 | 1 |
| U.S. Senate | 2 | 2 | 0 |
| President | 2 | 2 | 0 |
| **Total** | **9** | **8** | **1** |

Photo and vote counts are from the audit pass.

## Vote pages sampled

- Nancy Pelosi (`us:house:P000197`): 10 votes, 319ms â€” /official/us/us%3Ahouse%3AP000197

## Findings

- House of Representatives votes work. The Senate has no votes page (403/LIS crosswalk); state legislatures have no votes.
- 8/9 officials had photos; the local mayor had none.

## Fixed in this audit

- Nothing country-specific was changed.

## Known limitations / next steps

- Senate votes remain blocked; state legislature votes and the local mayor portrait.

## Sources and notes

- U.S. Census Bureau 2020 ZCTA relationship files (119th Congress, 2024 state legislative districts, county and place)
- Open States current legislators
- U.S. House Clerk MemberData
- U.S. Senate contact XML
- Congress.gov API
- Wikipedia — current governors
- Wikidata (P6 President, P1308 Vice President)
- Open States (mayors)

- ZIP codes are approximated by 2020 Census ZCTAs; PO-box-only ZIPs may not resolve.
- ZIPs can span districts; every covering congressional and state legislative district is listed.
- New Hampshire floterial House districts are matched by county, so a few members may be over-listed.
- Maine's tribal representatives and DC's at-large council members are listed for every ZIP in the state or district.
- Local officials are best-effort: mayors from Open States, then CivicBallot, then Rallybase. If none respond, no local panel is shown. Rallybase lookups are cached and limited to 500/month.
- The 50 states and DC are covered; U.S. territories are not yet.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
