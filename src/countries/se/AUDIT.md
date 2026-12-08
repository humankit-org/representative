# Sweden â€” country audit

Last audited: 2026-12-08
Sample postcode: `111 20` (resolved in 133ms)
Officials returned: **79** in 3 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| The Riksdag | 33 | 33 | 33 |
| The government | 26 | 1 | 0 |
| European Parliament | 20 | 0 | 20 |
| **Total** | **79** | **34** | **53** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Anders Ygeman (`se:riksdag:8b96d831-b971-4641-bd1f-6ac42ac5beac`): 10 votes, 4467ms â€” /official/se/se%3Ariksdag%3A8b96d831-b971-4641-bd1f-6ac42ac5beac
- Andreas Lennkvist Manriquez (`se:riksdag:7a66b742-4770-46d3-8ac8-bf2e44a146f7`): 10 votes, 4541ms â€” /official/se/se%3Ariksdag%3A7a66b742-4770-46d3-8ac8-bf2e44a146f7

## Findings

- Riksdag votes work, but both sampled pages took ~4.5s.
- 33/33 national MPs had photos; only 1/26 government and 0/20 EU MEPs did.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Investigate the Riksdag provider's ~4.5s page time; add government portraits.

## Sources and notes

- GeoNames SE postal codes (CC BY 4.0); Postort-Kommun-Lan; mackan.eu Kommunkollen (Lantmäteriet boundaries); Valmyndigheten 2026 constituencies
- Riksdagen open data — current members
- Government.se (cabinet); Wikidata P35 (monarch)
- Valmyndigheten — current MEP list
- European Parliament MEP list

- Postcodes come from GeoNames' Sweden postal-code snapshot (CC BY 4.0), because the official PostNord register is not open. The snapshot may include retired codes and omit some PO-box-only codes.
- Municipality assignment combines GeoNames' municipality code, a postort→municipality table, and mackan.eu's Lantmäteriet-boundary lookup by majority vote.
- Sweden's 29 Riksdag constituencies are multi-member; all members elected in your constituency are shown.
- The Speaker, Andreas Norlén, is not included in the open-data person list; 348 sitting members are shown.
- Municipal and regional officials are not included; the 2026–2030 local governments were still being formed at snapshot time. Municipality and county are shown as geography.
- The government is the Kristersson II cabinet, formed on 4 December 2026.
- The European Parliament panel shows the 20 sitting MEPs; Emma Ytterell resigned on 3 December 2026 and the Centre Party seat was in transition at snapshot time.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
