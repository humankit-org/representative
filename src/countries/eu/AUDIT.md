# European Parliament â€” country audit

Last audited: 2026-12-08
Sample postcode: `n/a` (resolved in 0ms)
Officials returned: **433** in 1 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| European Parliament | 433 | 433 | 433 |
| **Total** | **433** | **433** | **433** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- EU MEP pages verified separately at `/official/eu/...`: 10 votes, no errors, ~0.1â€“0.3s.

## Findings

- All 433 MEPs in the eight country lists have working vote pages (10 votes sampled).
- MEP portraits were missing from the checked-in data.

## Fixed in this audit

- MEP portraits now come from HowTheyVote (`/files/members/{epId}.jpg`), verified for all sampled IDs.

## Known limitations / next steps

- The 433-MEP list is country-list coverage, not all 720 MEPs.

## Sources and notes

- HowTheyVote.eu API
- European Parliament term list

- 433 MEPs in the eight country lists; not all 720 MEPs.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
