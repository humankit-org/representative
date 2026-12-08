# Poland â€” country audit

Last audited: 2026-12-08
Sample postcode: `00-001` (resolved in 71ms)
Officials returned: **131** in 4 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Sejm | 63 | 63 | 0 |
| Senate | 13 | 0 | 0 |
| Government | 2 | 0 | 0 |
| European Parliament | 53 | 0 | 53 |
| **Total** | **131** | **63** | **53** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

No national vote page was sampled; EU MEP pages were verified separately at `/official/eu/...`.

## Findings

- Sejm individual votes are cut: the JSON API is aggregate-only and individual positions exist only in PDFs.
- No national votes pages; EU MEP votes work.
- Photo coverage was 63/131 at the sample.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Sejm individual votes and missing portraits remain follow-ups.

## Sources and notes

- kody-pocztowe-geo (Poczta Polska / GUS TERYT)
- api.sejm.gov.pl (Sejm, 10th term)
- pl.wikipedia.org — Senate membership
- Wikidata (P35 President, P6 Prime Minister)
- European Parliament term list

- The Sejm is elected in multi-member constituencies; a postcode resolves to a voivodeship, so every deputy for the voivodeship is listed.
- Senate party labels come from the election committee.
- The local tier is not included for Poland: there is no national open dataset for the roughly 2,500 gmina mayors.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
