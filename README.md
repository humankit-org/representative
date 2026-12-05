# representative

Enter a postcode and see who represents you: your local and state officials, your
national representatives, the government, and your MEPs. From as local as we can go to as high-level as we can go.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run build && npm start
```

## Check it

```bash
npm test           # resolver tests (vitest)
npm run verify     # data invariants for both countries
```

## Data

Geography and officeholders are committed snapshots under
`src/countries/*/data/`. Nothing is fetched while a user browses, so there is no
API key, rate limit or outage risk at request time.

```bash
npm run refresh:dk # postcodes, kommuner, Folketing, mayors
npm run refresh:de # Wahlkreise, Bundestag, Landtage, MEPs, executive
npm run refresh:eu # Danish MEPs for the current term
npm run refresh:parties # party logos, per country, verified
```

Both refresh scripts print a coverage report and fail loudly when an invariant
breaks — a kommune without a storkreds, a wrong number of MEPs, a missing state
premier. `refresh:de` caches API responses for an hour; add `-- --fresh` to
bypass the cache.

## Layout

```
src/core        country-agnostic types, levels, lazy loading, resolve()
src/countries   one folder per country, plus shared eu/
src/app         Next.js routes and UI
scripts         data refresh and invariant checks
tests           core + one test file per country
docs            contract, per-country research, UI notes
```

The UI imports from `src/core` only. A country module declares its own ordered
levels and returns typed officials; it never formats anything for display. There
are no Denmark-specific defaults left in core — every country supplies its own
level labels and blurbs. See [docs/adding-a-country.md](./docs/adding-a-country.md).

`GET /api/countries` lists the supported countries, their postcode hints and
example postcodes. `GET /api/resolve?postcode=…&country=…` returns the result.

## Sources

| Country | What                            | Where                                                                                                                   |
| ------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| DK      | Postcodes and municipalities    | [DAGI](http://data.information.dk/open/dagi/) spatial join                                                              |
| DK      | Kommune → storkreds             | [Valgkredse i Danmark](https://da.wikipedia.org/wiki/Valgkredse_i_Danmark)                                              |
| DK      | Mayors                          | [Wikidata](https://www.wikidata.org) `P6`                                                                               |
| DK      | MPs and ministers               | [Folketinget ODA](https://oda.ft.dk/)                                                                                   |
| DE      | PLZ → Wahlkreis, state          | [OpenWahlkreisMap](https://github.com/maximilion-ai/OpenWahlkreisMap)                                                   |
| DE      | Bundestag, Landtage, MEPs       | [abgeordnetenwatch](https://www.abgeordnetenwatch.de/api) (CC0)                                                         |
| DE      | Premiers, Chancellor, President | Wikidata                                                                                                                |
| Both    | MEPs (DK)                       | [EP term list](https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Denmark,_2024%E2%80%932029) |

## Known limits

**Denmark**

- The Folketing ODA query can return more records than the 179 seats, because
  ministers keep a member record while a substitute takes the seat.
- 14 coastal postcodes are resolved by nearest municipality because the
  simplified 1:500.000 coastlines leave gaps.
- No regional council chair: no reliable free source was found.
- Ministers appointed from outside the Folketing are missing, because the
  government list is derived from member records.

**Germany**

- **No local tier.** Germany has ~11,000 municipalities and no national open
  dataset for mayors. Wikidata contains historical officeholders without end
  dates, so using it would confidently name the wrong mayor.
- **No cabinet list.** Only the Chancellor and Federal President are sourced.
- **Landtag members are listed state-wide.** Landtag constituency numbers differ
  between the boundary data and the parliament data, so there is no reliable
  district-level join. The district name is still shown on each card.
- A constituency can legitimately have no seated member under the 2023 electoral
  law; the result says so instead of substituting a list member.
- 18 Bundestag members have no state in the source data and are not attached to a
  state list.
