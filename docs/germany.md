# Germany

Working notes and checklist for the second country. Research verified live on
2026-12-05, not taken from documentation.

## How Germany is represented

Germany has more tiers than Denmark, and they do not line up one-to-one with the
categories we already use.

| Tier | Body | Elected how | Maps to category |
| --- | --- | --- | --- |
| Federal | Bundestag (630) | 299 constituencies + state lists | `national` |
| Federal | Bundesregierung | appointed | `government` |
| Federal | Bundespräsident | federal convention | `government` |
| State | Landtag (16) | state constituencies / lists | `regional` |
| State | Ministerpräsident | elected by Landtag | `regional` |
| District | Landkreis / kreisfreie Stadt | Landrat / Oberbürgermeister | `local` — **not available** |
| Municipal | Gemeinde (~11,000) | Bürgermeister | `local` — **not available** |
| EU | European Parliament (96 German seats) | national list | `supranational` |

Germany is the first country where a postcode maps to a genuine one-to-one
constituency MP. Since the 2023 electoral law a constituency winner can still
miss out if their party's second-vote coverage is exhausted, so the direct MP can
legitimately be absent — the resolver must handle zero rather than assume one.

## Verified sources

| What | Source | Auth | Result |
| --- | --- | --- | --- |
| PLZ → Bundestag Wahlkreis | [OpenWahlkreisMap](https://github.com/maximilion-ai/OpenWahlkreisMap) | none | 8,175 PLZ, 299 Wahlkreise |
| PLZ → Landtag Wahlkreis + state | OpenWahlkreisMap (16 state files) | none | all 16 states |
| Bundestag members | abgeordnetenwatch API v2, period 161 | none | 630 mandates |
| Landtag members | abgeordnetenwatch API v2, current periods | none | ~1,900 mandates |
| German MEPs | abgeordnetenwatch API v2, period 155 | none | exactly 96 |
| State premiers | Wikidata `P6` on `Q1221156` | none | 16/16 |
| Chancellor / President | Wikidata `P6` / `P35` on `Q183` | none | 1 each |

Licensing: OpenWahlkreisMap is MIT (data from the Bundeswahlleiterin and
yetzt/postleitzahlen under ODbL). abgeordnetenwatch is CC0. Wikidata is CC0.

## Decisions

**Landtag members are listed state-wide, not by district.** OpenWahlkreisMap
numbers Landtag constituencies `101, 102…` while abgeordnetenwatch uses
`1201, 1202…`, and the names differ too, so there is no reliable join. Listing
the state chamber is honest and matches how the Bundestag list is handled.
The Landtag constituency name is still shown as geography context.

**The local tier is omitted.** Germany has ~11,000 municipalities and no national
open dataset for mayors. Wikidata has `P6` for ~490 cities, but the statements
include historical officeholders with no end date and duplicate entries (München
returns Dieter Reiter, Josef Schmid and mayors back to 1397). Shipping that would
mean confidently naming the wrong mayor. The gap is shown in the UI, not hidden.

**The cabinet is not listed.** `bundesregierung.de` URL structures rotate and the
Wikipedia cabinet table relies on rowspans that parse inconsistently. The
government group therefore contains the Chancellor and the Federal President,
both from Wikidata, and the omission is documented.

**Postcode → municipality is not resolved.** OpenPLZ API works per postcode but
has no bulk endpoint, and the underlying openplzapi.data repo only publishes a
55 MB street file. Calling it 8,175 times in a refresh script is not acceptable.
The state is derived from OpenWahlkreisMap instead.

## Checklist

Scouting
- [x] Map German tiers onto the existing categories
- [x] Verify PLZ → Bundestag Wahlkreis
- [x] Verify PLZ → Landtag Wahlkreis and state
- [x] Verify Bundestag, Landtag and EU sources
- [x] Verify state premiers, Chancellor, President
- [x] Establish the local-tier and cabinet gaps

Data
- [x] `scripts/refresh-de.mjs` generating all snapshots
- [x] Merge 16 Landtag state files into one geography snapshot
- [x] Fetch all 630 Bundestag mandates with constituency, party, mandate type
- [x] Fetch current Landtag mandates for all 16 parliaments
- [x] Fetch the 96 German MEPs
- [x] Fetch premiers, Chancellor, President from Wikidata

Code
- [x] `src/countries/de/geography.ts`
- [x] `src/countries/de/officials/bundestag.ts`
- [x] `src/countries/de/officials/landtag.ts`
- [x] `src/countries/de/officials/executive.ts`
- [x] Split `src/countries/eu` into per-country modules
- [x] Register `de` in `src/core/registry.ts`
- [x] Country selector in the UI, driven by a `/api/countries` route

Quality
- [x] Resolver tests for Germany (22 tests total)
- [x] Extend `scripts/verify.mjs` with German invariants
- [x] `npm test` and `npm run build` green

## Result

| Measure | Value |
| --- | --- |
| Postcodes | 8,175 |
| Postcodes with a Landtag entry | 8,169 |
| States covered | 16 |
| Bundestag mandates | 630 (272 direct, 347 list, 11 moved up) |
| Landtag mandates | 1,867 |
| German MEPs | 96 |
| State premiers | 16 |

Resolved correctly: `10117` → Berlin / Berlin-Mitte / Alexanderplatz;
`80331` → Bayern / München-Ost; `04109` → Sachsen / Leipzig II.

### Residual gaps

- 18 Bundestag members have no state in the source data (list members whose
  electoral list is null), so they are not attached to a state list.
- 6 postcodes have no Landtag entry, so the state tier is absent for those.
- The local tier and the cabinet remain out of scope, as described above.

## Notes for later

- A `local` tier would need per-state municipal data. Bavaria, NRW and
  Baden-Württemberg publish separate portals; there is no national join.
- The 2024 electoral law means results can legitimately contain a constituency
  with no seated member. The UI must say so rather than fall back to a list MP.
- `de` postcodes are 5 digits; `dk` are 4. Validation must stay per-country.
