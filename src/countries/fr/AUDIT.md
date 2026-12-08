# France â€” country audit

Last audited: 2026-12-08
Sample postcode: `75001` (resolved in 73ms)
Officials returned: **114** in 5 groups

## Coverage at audit time

| Group | Officials | Photos | â€œSee votesâ€ |
| --- | ---: | ---: | ---: |
| Your municipality | 1 | 0 | 0 |
| National Assembly | 18 | 18 | 18 |
| Senate | 12 | 0 | 0 |
| Government | 2 | 0 | 0 |
| European Parliament | 81 | 0 | 81 |
| **Total** | **114** | **18** | **99** |

Photo and vote counts are from the audit pass. EU MEP portraits were fixed
after the pass, so the `supranational` row will be higher on a re-audit.

## Vote pages sampled

- Sylvain Maillard (`fr:an:717379`): 10 votes, 277ms â€” /official/fr/fr%3Aan%3A717379
- Michel Barnier (`fr:an:368`): empty, 51ms â€” /official/fr/fr%3Aan%3A368

## Findings

- National Assembly and EU MEP vote pages work. The Senate has no votes page.
- Only the 18 National Assembly deputies at the sample had photos; senators, government and EU MEPs had none.
- Michel Barnier's page is empty: the checked-in France snapshot covers the 200 most recent recorded scrutins and he has no vote in that window.

## Fixed in this audit

- EU MEP portraits are now supplied by HowTheyVote.

## Known limitations / next steps

- Senate votes are not covered; source research is needed.
- Senate and government portraits are missing.
- Consider widening the France snapshot or showing a clearer 'no vote in this snapshot' note.
- The Paris mayor has no per-person source URL; the source is the RNE dataset, not a profile page.

## Sources and notes

- https://data.laposte.fr/data-fair/api/v1/datasets/laposte-hexasmal/raw + https://static.data.gouv.fr/resources/liste-des-bureaux-de-vote-associes-a-leur-circonscription-legislative/20240612-133914/bureaux-de-vote-circonscriptions.csv
- Assemblée nationale (17e législature)
- Sénat
- Répertoire national des élus
- Wikidata (P35 President, P6 Prime Minister)
- European Parliament term list

- This postcode spans 18 constituencies. A French postcode does not identify a single seat, so every covering deputy is listed.
- Mayors come from the Répertoire national des élus; deputies and senators from their chambers; the executive from Wikidata.

See [docs/country-audit.md](../../../docs/country-audit.md) for the global
checklist and [docs/votes-rollout.md](../../../docs/votes-rollout.md) for
the votes source status.
