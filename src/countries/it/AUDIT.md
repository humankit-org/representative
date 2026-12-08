# Italy â€” country audit

Last audited: 2026-12-08
Sample postcode: `00184` (resolved in 75ms)
Officials returned: **134** in 5 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your municipality | 1 | 0 | 0 |
| Chamber of Deputies | 37 | 0 | 37 |
| Senate | 18 | 0 | 0 |
| Government | 2 | 0 | 0 |
| European Parliament | 76 | 0 | 76 |
| **Total** | **134** | **0** | **113** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Alessandro Battilocchio (`it:camera:d307456_19`): 10 votes, 2858ms â€” /official/it/it%3Acamera%3Ad307456_19
- Alessandro Palombi (`it:camera:d308839_19`): 10 votes, 568ms â€” /official/it/it%3Acamera%3Ad308839_19

## Findings

- Chamber of Deputies and EU MEP vote pages work.
- The first sampled Chamber page took ~2.8s (cold); subsequent samples ~0.5s. The loading skeleton now covers this.
- No photos at audit time for Chamber deputies, senators, government or EU MEPs.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Senate votes are not covered.
- Camera and Senate portrait sources still need to be wired in.

## Sources and notes

- comuni-json (ISTAT + CAP)
- Camera dei Deputati (XIX legislature, linked data)
- it.wikipedia.org — Senate membership
- Wikidata (P35 President, P6 Prime Minister)
- European Parliament term list

- Italy's Camera is elected in multi-member circoscrizioni. A CAP resolves to a comune, so every deputy and senator elected in your region is listed.
- Mayors are a best-effort Wikidata match and may be missing for smaller comuni.
- Senate party labels come from the election list on the Wikipedia membership table.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
