# Spain â€” country audit

Last audited: 2026-12-08
Sample postcode: `28001` (resolved in 15ms)
Officials returned: **105** in 5 groups

**Warning shown on results:** The XV legislature was dissolved on 6 October 2026. The new Cortes convene on 23 December 2026; these are the outgoing members.

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your municipality | 1 | 0 | 0 |
| Congress of Deputies | 37 | 0 | 0 |
| Senate | 4 | 0 | 0 |
| Government | 2 | 0 | 0 |
| European Parliament | 61 | 0 | 61 |
| **Total** | **105** | **0** | **61** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

No national vote page was sampled; EU MEP pages were verified separately at `/official/eu/...`.

## Findings

- The XV legislature was dissolved on 6 October 2026; the new Cortes convene on 23 December 2026. The Congress and Senate lists are therefore outgoing members.
- National Congress/Senate votes are not implemented (deferred). EU MEP votes work.
- No national portraits at audit time.

## Fixed in this audit

- A prominent warning explaining the dissolution and the 23 December 2026 date is shown on results pages.
- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Re-audit the Congress/Senate data after 23 December 2026.
- Add Congress/Senate vote providers and portraits when the new legislature is seated.

## Sources and notes

- INE postcode-municipality dataset (regi-es)
- Congreso de los Diputados (XV legislature)
- es.wikipedia.org — Senate membership
- Wikidata (P35 King, P6 Prime Minister)
- European Parliament term list

- Congress and Senate are elected by province; every deputy and directly elected senator for your province is listed.
- Mayors are a best-effort Wikidata match and may be missing for smaller municipios.
- Senators appointed by the autonomous communities are not included.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
