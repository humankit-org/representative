# representative

Enter a Danish postcode and see who represents you: your mayor, the members of
the Folketing elected in your storkreds, the government, and Denmark's 15 MEPs.

Denmark is the only country implemented so far. The structure is built so that
adding a country is additive, not a rewrite — see [PLAN.md](./PLAN.md).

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
npm run verify     # data invariants: 98 kommuner, 98 mayors, known postcodes
```

## Data

Geography and officeholders are committed snapshots under
`src/countries/*/data/`. Nothing is fetched while a user browses, so there is no
API key, rate limit or outage risk at request time.

```bash
npm run refresh:dk # postcodes, kommuner, Folketing, mayors
npm run refresh:eu # Danish MEPs for the current term
```

Both scripts print a coverage report. `refresh:dk` fails loudly if any kommune
loses its storkreds mapping, so drift after an election shows up in CI or a
reviewable diff rather than silently on the site.

## Layout

```
src/core        country-agnostic types, category order, resolve()
src/countries   one folder per country, plus shared eu/
src/app         Next.js routes and UI
scripts         data refresh and invariant checks
tests           resolver behaviour
```

The UI imports from `src/core` only. A country module returns typed officials;
it never formats anything for display.

## Sources

| What | Where |
| --- | --- |
| Postcodes and municipalities | [DAGI](http://data.information.dk/open/dagi/) (spatial join) |
| Kommune → storkreds | [Valgkredse i Danmark](https://da.wikipedia.org/wiki/Valgkredse_i_Danmark) |
| Mayors | [Wikidata](https://www.wikidata.org) `P6` on municipality items |
| MPs and ministers | [Folketinget ODA](https://oda.ft.dk/) |
| MEPs | [EP term list](https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Denmark,_2024%E2%80%932029) |

## Known limits

- The Folketing ODA query can return more records than the 179 seats, because
  ministers keep a member record while a substitute takes the seat. Cards link
  to the source so anything stale is checkable.
- 14 coastal postcodes are resolved by nearest municipality because the
  simplified 1:500.000 coastlines leave gaps.
- The regional tier has no source yet. Denmark's five regions are resolved, but
  the council chair is not shown.
- The government list is derived from Folketing member records, so a minister
  appointed from outside the Folketing would be missing.
