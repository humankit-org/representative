# Netherlands â€” country audit

Last audited: 2026-12-08
Sample postcode: `1012 AB` (resolved in 66ms)
Officials returned: **183** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Tweede Kamer | 150 | 149 | 150 |
| Government | 2 | 0 | 0 |
| European Parliament | 31 | 0 | 31 |
| **Total** | **183** | **149** | **181** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Ismail el Abassi (`nl:tweedekamer:209ce05e-66ee-4999-928c-00f152b40ead`): 10 votes, 315ms â€” /official/nl/nl%3Atweedekamer%3A209ce05e-66ee-4999-928c-00f152b40ead
- Fatihya Abdi (`nl:tweedekamer:68d64b36-9e16-4f0f-9a78-6f22b3aa093a`): 10 votes, 1042ms â€” /official/nl/nl%3Atweedekamer%3A68d64b36-9e16-4f0f-9a78-6f22b3aa093a

## Findings

- Tweede Kamer and EU MEP votes work.
- 149/183 officials had photos.
- The Eerste Kamer (Senate) is not covered.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Eerste Kamer votes and the remaining portraits.

## Sources and notes

- CBS PC6 to municipality 2026 (aggregated to PC4); PDOK Locatieserver for provinces
- Tweede Kamer Open Data (OData)
- Wikidata (P35 monarch, P6 Prime Minister)
- European Parliament term list (Wikipedia)

- The Tweede Kamer is elected from one national constituency; all 150 members represent the whole country.
- Postcodes are resolved at PC4 level (the four digits); the two letters are ignored.
- A few PC4 areas span municipalities; the municipality with the most addresses is shown.
- Municipal and provincial councils, and appointed mayors, are not included.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
