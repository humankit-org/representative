# Plan

A website that answers "who represents me?" from a postcode and a country.

For Denmark: your mayor, the members of the Folketing elected in your storkreds,
the government, and Denmark's MEPs.

## Why this shape

Three decisions drive everything else.

**1. "Your representative" is a lie for some tiers, so the model says so.**
Danish MPs are elected per *storkreds*, not per kommune. A postcode gives you a
storkreds containing ~20–27 MPs, and Denmark uses personal votes, so there is no
single "your MP". Likewise all 15 Danish MEPs are elected nationally and
represent every Dane equally. Every official therefore carries a
`scope: "district" | "at-large"` field, and the UI never pretends otherwise.

**2. The ~5-per-category cap is a UI affordance, not a data rule.**
Truncating in the data layer would silently hide someone's actual MP. The
resolver returns the full set; `OfficialGroupSection` collapses it and offers
"show all".

**3. Geography is checked-in data, not a runtime API.**
DAWA — the address API every Danish tutorial uses — was shut down in 2026, and
its successor Dataforsyningen now requires time-limited keys and moved platform
on 30 November 2026. The geographic spine is small and static, so it ships as
JSON. No key, no rate limit, no outage, no migration.

## Data sources

Verified live when written, not copied from docs.

| Tier | Source | Auth | Result |
| --- | --- | --- | --- |
| Postcode → kommune → region | [DAGI](http://data.information.dk/open/dagi/) 1:500.000 + point-in-polygon | none | 1,569 postcodes |
| Kommune → storkreds | [Valgkredse i Danmark](https://da.wikipedia.org/wiki/Valgkredse_i_Danmark) | none | 98/98 |
| Mayor | Wikidata SPARQL `P6` on `Q2177636` | none | 98/98 |
| Folketing + ministers | `oda.ft.dk/api` (OData) | none | 194 records |
| MEPs | EP term list (see caveat) | none | 15/15 |

Caveats, recorded rather than hidden:

- **ODA is messy.** Party, constituency and ministerial role live inside an
  HTML/XML string in `biografi`, not structured columns. Constituency is missing
  for some members, so 190 of 194 carry a storkreds. The four without are the
  Greenland and Faroe members, which is correct.
- **ODA has no "current member" flag.** `<formattedTitle>Medlem af
  Folketinget` + `<status>1</status>` yields 194 against 179 seats. Ministers
  keep a member record while a substitute sits, which explains most of the gap.
  The refresh script reports the count so drift is visible.
- **The EP open data API has no country filter.** `?country=`, `?memberCountry=`
  and `?countryCode=` are accepted and ignored; `/mandates` and `/organizations`
  return 404. MEPs are therefore a small manual term snapshot, refreshed only
  after a European election or replacement.
- **14 coastal postcodes** fall outside the simplified kommune polygons and are
  assigned by nearest municipality. Counted in the refresh report.
- **Ministers are derived from Folketing records**, so a minister appointed from
  outside the Folketing would be missing from the government group.
- **Google's Civic Information API** `representativeInfoByAddress` was turned
  down on 30 April 2025. That is why the US is not in scope.

## Architecture

```
src/
  core/
    types.ts            # Level, Official, Scope, Geography, ResolveResult
    country-meta.ts     # static, data-free country metadata for the selector
    groups.ts           # buildGroups() over country-declared levels
    registry.ts         # lazy loaders + resolve()/suggest()
    party.ts            # logo lookup against a country's party map
  countries/
    dk/                 # Denmark: 98 kommuner, Folketing, mayors
    de/                 # Germany: 16 states, Bundestag, Landtage, executive
    eu/                 # shared MEP data, one module per member state
  components/
    OfficialPanel.tsx
    OfficialRow.tsx
  app/                  # Next.js App Router, /api/resolve, /api/countries
scripts/
  refresh-dk.mjs
  refresh-de.mjs
  refresh-eu.mjs
  refresh-party-logos.mjs
  verify.mjs
docs/
  adding-a-country.md   # the contract and checklist for a new country
  germany.md            # research, decisions and checklist for Germany
  ui.md                 # UI revamp notes
tests/
  core.test.ts
  dk.test.ts
  de.test.ts
```

The rule that keeps this scalable: **country modules never format output for the
UI, and the UI never knows a country exists.** A module declares its own ordered
levels and returns typed officials; the UI renders one panel per level, left to
right. Country data is loaded lazily, so the selector does not parse any dataset
and a request only loads the country it asks for.

Adding a country touches exactly two core lines — one metadata entry and one lazy
loader. See [docs/adding-a-country.md](./docs/adding-a-country.md).

The minister list currently lives in `officials/national.ts` rather than its own
file, because ministers are derived from the same ODA records. Split it when a
country has a separate government data source.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Plain CSS, no UI framework
- Vitest for resolver tests; `scripts/verify.mjs` for data invariants
- Refresh scripts are plain `.mjs`, so `node scripts/refresh-dk.mjs` needs no
  build step
- No database. Snapshots in git make staleness reviewable in a diff, which
  matters more right now than query flexibility.

## Status

**v0 — Denmark. Done.**
- [x] Static geography: postcode → kommune → region → storkreds
- [x] Resolver with country-declared level order and provenance on every record
- [x] Mayor, Folketing, government, MEP sources
- [x] UI: postcode input, grouped results, show-all, source links
- [x] Resolver tests and data invariants
- [ ] Region chair (no reliable free source found; needs a manual seed)
- [ ] Constituency for the 4 Greenland/Faroe members (they sit outside storkredse)

**v1 — trust**
- [ ] GitHub Action running `refresh-dk.mjs` monthly, opening a PR with the diff
- [ ] Show `source` and `updatedAt` on the card itself, not only the footer
- [ ] Snapshot fixtures for a handful of postcodes, so upstream reshuffles fail CI

**v2 — second country**
- [x] Germany implemented — see [docs/germany.md](./docs/germany.md)
  - Bundestag, all 16 Landtage, state premiers, Chancellor, President, 96 MEPs
  - Local tier deliberately absent: no national dataset for ~11,000 mayors
- [x] US federal via Congress.gov, state via Open States
- [ ] The local tier is the wall: no national API for US mayors
- [x] Extract shared concepts only after two countries exist

**Later**
- Database if history or audit becomes a requirement
- Address-level precision (street + number) if a licensed geocoder is acceptable
- Localisation: the UI is English with Danish institutional names

## Country rollout

> **Critical instruction:** if an issue requires a larger structural change, or
> if acquiring the data a country needs turns out to be a larger problem, stop
> and ask. Do not improvise a silent fallback.

One country at a time, in this order. A country is finished and verified before
the next one starts.

### 1. France
- [x] Research and verify sources live
- [x] Postcode → commune / département / région
- [x] Postcode → circonscription
- [x] Assemblée nationale
- [x] Sénat
- [x] Government
- [x] European Parliament (81)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 6,328 postcodes, 573 deputies, 348 senators, 34,845 mayors,
577 circonscriptions, 81 MEPs. Paris/Lyon/Marseille postcodes span several
seats, so every covering deputy is listed with an explicit note. Mayors come
from the RNE; departmental and regional council presidents are not yet
included. Government is President + Prime Minister (cabinet not listed).

### 2. Italy
- [x] Research and verify sources live
- [x] Attempt single-member college mapping
- [x] CAP → comune / regione
- [x] Camera dei Deputati
- [x] Senato
- [x] Government
- [x] European Parliament (76)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 4,678 CAPs, 7,904 comuni, 399 deputies (391 with a region), 206 senators,
79 mayors (Wikidata best-effort), 76 MEPs, 8 party logos.

College mapping outcome: the Interior Ministry's 2024 `collegi-comuni-camera`
dataset exists but its download endpoint returns the site shell, and the Camera
linked data exposes only the circoscrizione for proportional seats. Per the
agreed fallback, Italy uses **circoscrizione-level** listing (every deputy
elected in the region), like France. Mayors are a Wikidata best-effort, as
chosen. Senate party labels come from the election list on the Wikipedia
membership table.

### 3. Spain
- [x] Research and verify sources live
- [x] Postcode → municipio / provincia
- [x] Congreso de los Diputados
- [x] Senado
- [x] Government
- [x] European Parliament (61)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 10,797 postcodes, 8,132 municipios, 350 deputies, 208 elected senators,
753 mayors (Wikidata best-effort), 61 MEPs, 10 party logos.

Notes: the Congress site blocks automated downloads (Akamai 403), so deputies
come from the CongresoAbierto mirror and senators from the Wikipedia membership
table. Provinces are derived from the INE municipality code, not the postcode
prefix, and bilingual/island constituency names are aliased. Mayors are
best-effort; Barcelona is seeded explicitly because the capped Wikidata query
drops it. Senators appointed by the autonomous communities are excluded.

### 4. Poland
- [x] Research and verify sources live
- [x] Postcode → city / powiat / voivodeship
- [x] Sejm
- [x] Senat
- [x] Government
- [x] European Parliament (53)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 22,090 postcodes, 460 active deputies, 99 senators, 53 MEPs, 3 party
logos. Four panels: Sejm → Senate → Government → European Parliament.

Notes: postcodes map to cities, powiats and voivodeships via the kody-pocztowe
dataset; Sejm members come from `api.sejm.gov.pl` with official photos; senators
from the Wikipedia membership table, mapped to a voivodeship through their
largest city (one senator, Stargard, did not match). PiS, Civic Platform and
Confederation have no reliably hotlinkable logo, so they fall back to text. The
local tier is absent: no national open dataset for the ~2,500 gmina mayors.

### 5. Great Britain
- [x] Research and verify sources live
- [x] Postcode → constituency
- [x] House of Commons
- [x] Government
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 10,849 postcode sectors, 650 MPs, 5 party logos. Two panels: House of
Commons → Government.

Notes: full postcodes are too many to snapshot, so the mySociety 2025 lookup is
aggregated to postcode **sectors** (SW1A 1) and joined to constituency names via
a bulk postcodes.io lookup. MPs come from the Parliament Members API with
official photos. Great Britain only — Northern Ireland is excluded. There is no
EU tier, and no local tier (no national dataset of council leaders). The
Conservative Party and Plaid Cymru have no hotlinkable logo, so they fall back
to text.

### 6. Netherlands
- [x] Research and verify sources live
- [x] Postcode → gemeente
- [x] Tweede Kamer
- [x] Government
- [x] European Parliament (31)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 4,073 PC4 postcodes, 342 municipalities, 150 MPs, 31 MEPs, 18 party
logos. Three panels: Tweede Kamer → Government → European Parliament.

Notes: the Tweede Kamer is elected from one national constituency, so all 150
members are listed as at-large. Postcodes resolve at PC4 level (the four digits;
the two letters are ignored). Geography comes from the CBS 2026 PC6-to-
municipality table, aggregated to PC4; provinces come from the PDOK
Locatieserver. 19 PC4 areas span municipalities; the one with the most addresses
is shown. Members carry official Tweede Kamer photos and profile links. Municipal
and provincial councils, and appointed mayors, are not included. PvdA, GroenLinks
and NSC appear only in the European Parliament delegation, because the current
Tweede Kamer has different factions.

### 7. United States
- [x] Research and verify sources live
- [x] ZIP → congressional district
- [x] House of Representatives
- [x] Senate
- [x] President
- [x] State officials (governor + legislature)
- [x] Best-effort local officials (mayor / county)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 33,642 ZCTAs, 433 House members plus 3 vacancies, 100 senators,
7,336 state legislators, 51 governors/mayor, 306 best-effort mayors, 2 party
logos. Five panels normally; six when a local official is found:
Local officials → State legislature → Governor → U.S. House → U.S. Senate →
President.

Notes: geography comes from the Census 2020 ZCTA relationship files — the 119th
Congress, 2024 state legislative districts, and county/place. State legislators
come from Open States; the House roster from the House Clerk XML; the Senate
from the Senate contact XML; photos from the Congress.gov API (`CONGRESS_API_KEY`
in `.env`). Governors are parsed from Wikipedia, and the President and Vice
President from Wikidata. ZIPs are approximated by ZCTAs, and a ZIP can span
districts, so every covering district is listed. New Hampshire floterial House
districts are matched by county (a documented over-list). Maine's two tribal
representatives and DC's at-large council members are listed for every ZIP in
the state/district. Three House seats were vacant at the snapshot date (CA-34,
FL-20, TX-23); the vacancy is stated in the data note. The 50 states and DC are
covered; U.S. territories are not yet.

Local officials are best-effort and requested at runtime, in this order:
1. Open States municipal mayors (306 checked-in matches by place/state);
2. CivicBallot public municipality rosters;
3. Rallybase county/city lookup (`RALLYBASE_KEY` in `.env`, free tier 500
   lookups/month).
If all three return nothing, no local panel is shown. Results are cached in
`scripts/.cache/us/local-cache.json` (30 days for a hit, 7 days for a miss,
1 day for a quota hit) so repeated ZIPs do not spend the Rallybase allowance.
Rallybase is the realistic path for rural county officials: it covers county
officials in 3,095 counties across 49 states. CivicBallot public rosters are
inconsistent; when its municipality page is awaiting verification, the lookup
falls through to Rallybase. The local layer is deliberately returned as a
separate best-effort panel, never as a silent substitute for the complete state
and federal tiers.

### 8. Canada
- [x] Research and verify sources live
- [x] Postcode → federal riding / provincial district / municipal ward
- [x] House of Commons
- [x] Provincial legislatures
- [x] Government
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: live Represent (Open North) federal/provincial lookup, 343 MPs, 12 of 13
provincial/territorial legislatures (Nunavut excepted), 127-seat Quebec map
with 126 MNAs and 1 vacancy, 11 party logos, 3 panels: House of Commons →
Provincial legislature → Government.

Notes: Canada is intentionally a **live** country, not a postal-code snapshot.
Represent covers 343 MPs and the provincial sets behind one keyless API; every
request is cached in memory for six hours. A postal code is matched by its
centroid, so a code that crosses a boundary can resolve to one side.

Provincial currentness was the blocker: Represent's Quebec data is the 2022
125-seat legislature, but Quebec elected a 127-seat National Assembly in October
2026 under Paul St-Pierre Plamondon. Quebec therefore uses the checked-in 2026
Élections Québec GeoJSON and the current 44th Legislature membership from
Wikipedia; a point-in-polygon lookup picks the riding, then the MNA. Granby is
currently vacant, so its provincial panel is omitted. BC and New Brunswick use
their current 2023/2024 boundary sets plus Represent's current member lists.

Municipal officials are deliberately omitted. Represent's municipal rosters are
stale in major cities (it lists Valérie Plante for Montreal and Ken Sim for
Vancouver; the current mayors are Soraya Martinez Ferrada and Pete Fry). The
city and municipal ward are shown as geography only, using Represent's council
rows for context. There is no postal-code autocomplete because Represent does
not publish a postal-code list. Nunavut has no Represent territorial set, so
Nunavut postcodes show the MP and government only. If a provincial member
cannot be resolved, the provincial panel is omitted rather than filled with
stale data.

### 9. Norway
- [x] Research and verify sources live
- [x] Postcode → kommune
- [x] Stortinget
- [x] Government
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 5,112 postcodes from Bring, 357 municipalities, 15 counties, 169
Storting members in 19 multi-member constituencies, 20 ministers plus King
Haakon VIII, 9 party logos, 4 panels: Municipality → County → Storting →
Government. Oslo shows 3 panels because its mayor also serves as county mayor;
Svalbard and Jan Mayen show the government only.

Notes: Norway is a **snapshot** country. `scripts/refresh-no.mjs` pulls the
postcode register from Bring, the municipality-to-constituency table from SSB
KLASS (classification 543, correspondence table 2215), current members and the
cabinet from Stortinget's open data, the current mayors and county mayors from
Wikipedia's 2023–2027 lists, and the monarch from Wikidata. Postcodes map to the
municipality that serves them; mayors are elected indirectly by the municipal
council, county mayors by the county council.

The Storting's 19 constituencies follow the pre-2020 counties, not the current
15 counties. A municipality can therefore sit in a different constituency than
its current county: Hamar is in Innlandet but votes in Hedmark, and Bergen is in
Vestland but votes in Hordaland. SSB's correspondence table handles this rather
than assuming the county prefix.

Norway is not in the EU, so there is no European Parliament tier. Municipal and
county councils are not listed member by member; only the mayor and county mayor
are included. Storting substitutes are included while ministers are on leave.
Svalbard and Jan Mayen postcodes have no fixed constituency because residents
vote where they last lived; those postcodes show the national government only.

### 10. Sweden
- [x] Research and verify sources live
- [x] Postcode → kommun / region / valkrets
- [x] Riksdag
- [x] Government
- [x] European Parliament (21)
- [x] Party logos
- [x] Register, tests
- [x] Verify, build

Done: 18,887 postcodes, 290 municipalities, 29 Riksdag constituencies,
348 sitting members, the Kristersson II cabinet (King Carl XVI Gustaf, Prime
Minister Ulf Kristersson and 24 ministers), 20 sitting MEPs, 8 party logos, and
3 panels: Riksdag → Government → European Parliament.

Notes: Sweden is a **snapshot** country. The official PostNord postcode register
is commercial, so the spine starts from GeoNames' SE postal-code file (CC BY
4.0). That file has stale municipality codes and some wrong ones (Kisa was
assigned to Linköping, Österbymo to Boxholm, Järfälla to Stockholm), so each
postcode is assigned by majority vote of three signals: GeoNames' municipality
code, a postort → municipality table, and mackan.eu's Lantmäteriet-boundary
lookup. A final postort correction pass guarantees that all 290 municipalities
have at least one reachable postcode. The snapshot may still include retired
postcodes, and some PO-box-only codes are missing because GeoNames does not
carry every postal product.

The 29 Riksdag constituencies are multi-member, so every member elected in the
postcode's constituency is listed. Municipalities are mapped to the 2026
constituencies from Valmyndigheten's constituency pages: Stockholm, Gothenburg
and Malmö are their own constituencies, while Skåne and Västra Götaland are
split into several. Riksdagen's open-data person list has 348 sitting members;
the Speaker, Andreas Norlén, is not in that list, which is documented on the
result rather than silently filled. Substitutes are included while ministers
are on leave.

The government is the Kristersson II cabinet formed on 4 December 2026 (M, C,
KD and L). Government.se returned 403 to scripted requests during development,
so the cabinet is a checked-in snapshot of that day's official list; the King
comes from Wikidata. The European Parliament panel shows the 20 sitting MEPs:
Emma Ytterell resigned on 3 December 2026 to become climate minister, and her
Centre Party seat was still in transition at snapshot time.

Municipal and regional officials are **not** included. The 2026 local elections
left a number of municipalities without a completed governing coalition in
November, and there is no consolidated national roster of municipal and
regional board chairs. Municipality and county are shown as geography, with
the Riksdag constituency; this is the documented gap for the local tier.

### 11–36. Requested country expansion

One at a time, in this order. Research live sources first; if a country has no
free, current, machine-readable source for its national tier, cut it and record
why instead of shipping guessed officeholders.

- [x] 11. Switzerland
  Done: 3,358 postcodes, 26 cantons, 200 National Council, 46 Council of
  States, the seven-member Federal Council plus the Federal Chancellor, 8 party
  logos, 3 panels: National Council → Council of States → Federal Council.
  Sources: swisstopo AMTOVZ (official postcode/locality/municipality register),
  GeoNames CH for PO-box codes the register omits, and the Federal Assembly
  OData service (ws.parlament.ch). Both chambers are elected per canton, so a
  postcode lists every member for its canton(s). No cantonal or municipal tier:
  there is no national machine-readable roster for those. The government is the
  7 December 2026 snapshot; Guy Parmelin resigned and the Federal Assembly elects
  his successor on 9 December 2026.
- [x] 12. Mexico
  Done: 32,448 postcodes, 32 federal entities, 500 sitting deputies, 128
  sitting senators, 48 national-list members shown at-large, President Claudia
  Sheinbaum, 6 party logos, 4 panels: Chamber of Deputies → Senate → National
  list → Presidency.
  Sources: OpenCodice/congreso-mexicano (CC0, Popolo), which mirrors the federal
  Sistema de Información Legislativa; GeoNames MX for postcodes. A postcode
  resolves to its state and municipality, not its federal district, so every
  member returned for the state is listed. State governors, state congresses and
  municipal governments are not included. The federal cabinet is not listed.
- [x] 13. Austria
  Done: 2,380 postcodes, 9 states, 183 National Council members (164 state
  members + 19 federal-list members at-large), 60 Federal Council members, the
  Federal President and the 14-member Stocker government, 5 party logos, 4
  panels: National Council → Federal Council → National list → Federal
  Government.
  Sources: Parliament Austria Open Data dataset 409 (CC BY 4.0) with per-person
  ?json=TRUE pages for names and portraits; GeoNames AT for postcodes; Federal
  Chancellery for the cabinet. Federal Council members are delegated by the nine
  Landtage, not directly elected. State parliaments and municipal councils are
  not included. The EU tier is not included yet.
- [x] 14. India
  Done: 19,238 PIN codes, 36 states and union territories, 539 sitting Lok
  Sabha MPs, 232 elected Rajya Sabha members, 12 nominated members, the
  President, Vice President and Prime Minister, 6 party logos, 4 panels:
  Lok Sabha → Rajya Sabha → Nominated members → Union government.
  Sources: Digital Sansad's `api_ls/member` (official) for the Lok Sabha;
  Wikipedia's current Rajya Sabha list because the upper-house API returns 403
  without a parliamentary-network session; GeoNames IN for PIN codes. A PIN
  resolves to a state and district, not a parliamentary constituency, so the
  whole state delegation is listed. Four Lok Sabha seats and one Rajya Sabha
  seat were vacant at snapshot time. State assemblies and governments are not
  included. The Council of Ministers is not listed.
- [x] 15. China
  Done: 2,349 county-level postal codes plus province-prefix fallback, 31
  mainland provinces, 2,548 mainland NPC deputies, the President, Vice
  President, Premier and NPC Standing Committee Chairman, 2 panels: National
  People's Congress → Government.
  Sources: OpenSanctions `cn_npc` (CC BY-NC 4.0), which aggregates the official
  NPC delegation pages; GeoNames CN for postal codes. The official npc.gov.cn
  pages sit behind a JavaScript anti-bot challenge, so OpenSanctions is the
  reliable mirror. The NPC count was 2,839 in November 2026; the snapshot has
  2,838, with 2,548 mainland deputies. The Hong Kong, Macau, Taiwan and
  armed-forces delegations (290) are omitted because they have no postal
  geography. The source publishes no party or portrait. Provincial and local
  congresses are not included. The CC BY-NC licence must be revisited if this
  project becomes commercial.
- [x] 16. Iran — **cut**
  No free, reliable postcode geography: GeoNames has no IR postal-code
  export, and the available Iran datasets are commercial or a sparse 398-row
  sample. The only usable member roster is a single-source Wikipedia list of
  the 12th Majlis from May 2024, already carrying five vacancies and later
  changes. Without a current roster and a postcode-to-province spine, the
  country cannot meet the data contract. Cut rather than shipped as guessed
  names.
- [x] 17. Egypt — **cut**
  The new 596-member House of Representatives is documented and OpenSanctions
  carries 594 current members, but there is no free postcode geography:
  GeoNames has no EG postal file, Egypt Post has no bulk download, and the
  CC BY open administrative-divisions dataset contains zero postal codes.
  A seven-digit postcode cannot be reliably resolved to a governorate from
  open data, so the country is cut.
- [x] 18. South Africa
  Done: 3,266 postcodes, 9 provinces, 395 National Assembly members (198
  national-list at-large + 197 regional), 54 NCOP permanent delegates, 36
  government officials, 2 party logos, 4 panels: National Assembly → NCOP →
  National list → Government.
  Sources: Who Serves public roll (from Parliament's official lists and People's
  Assembly) for members; GeoNames ZA postcode centroids assigned to provinces
  with the geoBoundaries ADM1 layer; Cabinet and Presidency lists for the
  executive. Five NA seats were vacant. The 36 NCOP special delegates are not
  listed. Municipal councils, mayors and provincial legislatures are not
  included.
- [x] 19. Brazil
  Done: 5,525 CEPs, 27 states/DF, 513 sitting deputies, 81 sitting senators,
  President Lula and Vice President Alckmin, 3 panels: Chamber of Deputies →
  Senate → Government.
  Sources: Câmara dos Deputados open data API, Senate open data API, GeoNames
  BR. Both houses are elected by state, so the whole state delegation is listed.
  GeoNames only carries 5,525 general CEPs, so an unlisted CEP is resolved to its
  state by two-digit prefix. State assemblies, governors and municipal
  governments are not included. The Council of Ministers is not listed.
- [x] 20. Thailand
  Done: 771 postcodes, 77 provinces, 499 sitting House members (399
  constituency + 100 party-list), 200 non-partisan senators, the King and Prime
  Minister, 4 panels: House of Representatives → Party list → Senate →
  Government.
  Sources: OpenSanctions House and Senate datasets (from the official
  Parliament rosters); Open Admin Data Thailand for bilingual province names;
  GeoNames TH for postcodes. The House has one constituency vacancy. Province
  is resolved from the five-digit postcode prefix. Provincial councils and
  municipal governments are not included. The Council of Ministers is not
  listed. Party logos are not included.
- [x] 21. Singapore
  Done: 121,131 six-digit postcodes, 33 constituencies, 96 elected MPs, 2 NCMPs,
  9 NMPs, President Tharman Shanmugaratnam, Prime Minister Lawrence Wong and two
  Deputy Prime Ministers, 4 panels: Your constituency → NCMPs → NMPs →
  Government.
  Sources: OpenSanctions sg_parliament (from Parliament's current-MP list), the
  ELD Electoral Boundary 2025 GeoJSON via data.gov.sg (Open Data Licence), and
  GeoNames SG. Every postcode is assigned to a constituency by point-in-polygon.
  Town councils, mayors and the rest of the cabinet are not included.
- [x] 22. Australia
  Done: 2,638 postcodes, 8 states/territories, 150 House members, 76 senators,
  25 government officials (Governor-General, Prime Minister, Deputy Prime
  Minister, Treasurer and ministers), 3 panels: House of Representatives →
  Senate → Government.
  Sources: Political Gadgets' parliamentary roster (APH Parliamentary Handbook)
  and its AEC/ABS postcode-to-electorate table (CC BY 4.0); the Governor-General
  from the official site. A postcode can span several federal divisions, so
  every covering MP is listed. State and territory legislatures, local councils,
  shadow ministers and presiding officers are not included.
- [x] 23. Russia — **cut**
  The 450-member Duma roster is current (OpenSanctions, weekly), but its
  `constituency` field mixes single-mandate district descriptions with
  multi-region party-list groups, and the Federation Council roster is in
  English while GeoNames region names are Russian. A postcode-to-deputy join
  would require a hand-built crosswalk for 85 federal subjects with combined
  groups, which is beyond the data contract. Cut rather than shipping 450
  at-large names or a guessed region join.
- [x] 24. Malaysia
  Done: 2,930 postcodes, 16 states/federal territories, 222 Dewan Rakyat
  members, Yang di-Pertuan Agong Sultan Ibrahim, Prime Minister Anwar Ibrahim
  and two Deputy Prime Ministers, 2 panels: Dewan Rakyat → Government.
  Sources: election.my's Dewan Rakyat roster (current to 28 November 2026) and
  data.gov.my's postcode dataset (MCMC, CC BY 4.0). A postcode resolves to its
  state, so every MP returned for the state is listed. The Dewan Negara is not
  included: its 70 members mix appointed senators and state-assembly delegates,
  and the official roster was unreachable. State assemblies and local councils
  are not included.
- [x] 25. New Zealand — **cut**
  The 7 November 2026 election produced a hung parliament (National/ACT/NZ
  First 65, Labour/Greens/Te Pāti Māori 58, Opportunity 7) and a caretaker
  government. The available 123-member roster is the dissolved 2023 Parliament;
  the new 130-member House had not been sworn at the snapshot date. Shipping the
  old roster would misstate who represents people, so the country is cut until
  the next government is formed and the new members are sworn.
- [x] 26. Indonesia
  Done: 8,266 postcodes, 38 provinces, 573 sitting DPR members, President
  Prabowo and Vice President Gibran, 2 panels: DPR → Government.
  Sources: OpenSanctions id_dpr (from dpr.go.id), GeoNames ID. Members are
  elected from multi-member provincial constituencies, so the whole provincial
  delegation is listed. The DPD is not included. GeoNames still uses the
  pre-2022 Papua boundaries, so the new Papuan provinces may not resolve to
  their own delegations.
- [x] 27. Pakistan
  Done: 2,560 postcodes, 333 sitting National Assembly members and 95 sitting
  senators, 10 reserved-seat members as an at-large panel, President Asif Ali
  Zardari and Prime Minister Shehbaz Sharif, 4 panels: National Assembly →
  Reserved seats → Senate → Government.
  Sources: OpenSanctions pk_na_members and pk_senate_members (from the official
  Parliament rosters), GeoNames PK. A postcode resolves to its province, so
  every member returned for the province is listed. Provincial assemblies,
  governors and local governments are not included.
- [x] 28. Nigeria — **cut**
  There is no free, bulk, authoritative postcode dataset: GeoNames has no NG
  postal-code export (404), NIPOST's new 11-character digital postcode is a
  closed API from October 2026, and the legacy six-digit code lists are only
  available as unlicensed third-party scrapes. The official National Assembly
  site also serves only a partial, script-driven House table. Without reliable
  postcode geography the lookup would be guesswork, so the country is cut.
- [x] 29. Japan
  Done: 951 postcode prefixes plus 8,311 full-postcode exceptions for prefixes
  that straddle prefectural borders; 47 prefectures; 464 sitting Representatives
  (289 district, 175 proportional from 11 regional blocs); 246 sitting
  Councillors (146 district, 100 national proportional); Prime Minister
  Takaichi Sanae and 18 cabinet ministers; 5 panels: Representatives →
  Representatives (proportional) → Councillors → Councillors (proportional) →
  Government.
  Sources: OpenSanctions jp_shugiin (from the official Shugiin roster) for the
  House of Representatives; the official sangiin.go.jp roster for the House of
  Councillors; GeoNames JP. A postcode resolves to its prefecture. The
  single-member district is not identified by the postcode, so every district
  member for the prefecture is listed. The Tottori–Shimane and Tokushima–Kochi
  districts are shared. The Emperor is not listed.
- [x] 30. South Korea
  Done: 452 postcode prefixes plus 4,207 full-postcode exceptions for prefixes
  that span districts; 253 district + 46 proportional National Assembly members
  (299 sitting, 1 district vacancy); President Lee Jae-myung and Prime Minister
  Han Seong-sook; 3 panels: National Assembly → Proportional representation →
  Government.
  Sources: OpenSanctions kr_assembly (from assembly.go.kr) and GeoNames KR.
  Korean postcodes are five digits; the first three normally identify a
  city/district, so the lookup matches the postcode's si/gun/gu against
  constituency names. Where a city is split into suffix-only constituencies
  without district names (for example Suwon), all members for the city are
  listed. The 2026 Gwangju–Jeonnam integration is reflected. The cabinet is not
  listed.
- [x] 31. North Korea — **cut**
  There is no free postcode geography (GeoNames has no KP postal-code export,
  404) and no public, machine-readable Supreme People's Assembly roster with
  constituencies. The only OpenSanctions material is a think-tank reports
  dataset and sanctions lists. Without a roster or a postcode-to-area join,
  there is nothing honest to show.
- [x] 32. Vietnam
  Done: 3,321 postal codes (one per commune/ward), 34 provinces, 500 deputies
  of the 16th National Assembly (2026–2031); President Tô Lâm and Prime
  Minister Lê Minh Hưng; 2 panels: National Assembly → Government.
  Sources: the official 16th Assembly roster PDF (Resolution 232/NQ-HDBCQG,
  21 March 2026, quochoi.vn), parsed with `scripts/parse-vn-pdf.py`; the
  MIT-licensed Vietnamese Provinces Database for the 2025 postal codes and
  administrative units. The 16th Assembly has 182 multi-member constituencies,
  so every deputy for the postcode's province is listed. The official roster
  does not list party affiliation; the election result was 482 Communist Party
  deputies and 18 independents. The cabinet is not listed.
- [x] 33. Portugal
  Done: 750 postcode prefixes, 230 Assembly members, President António José
  Seguro and Prime Minister Luís Montenegro, 2 panels: Assembly → Government.
  Sources: OpenSanctions pt_parliament (from the Assembly roster) and GeoNames
  PT. The first four postcode digits identify the district, so every member for
  the district is listed. Municipal councils, mayors and the autonomous regional
  legislatures are not included. The cabinet is not listed.
- [x] 34. Hungary
  Done: 3,046 postcodes, 20 counties, 106 district + 93 national-list members
  of the 199-seat National Assembly (2026–2030); President András Baka and
  Prime Minister Péter Magyar; 3 panels: National Assembly → National list →
  Government.
  Sources: OpenSanctions hu_national_assembly (from the official Parliament
  roster), GeoNames HU. 36 non-constituency occupancy records were collapsed
  to one per member. A postcode resolves to its settlement and county; the
  postcode does not identify the single-member district, so every district
  member for the county is listed. The 93 national-list members are listed as
  an at-large panel. Local governments, county assemblies and the European
  Parliament delegation are not included. The cabinet is not listed.
- [x] 35. Greece — **cut**
  There is no free postcode geography: GeoNames has no GR postal-code export
  (404) and the official ELTA data is not openly published. The OpenSanctions
  roster has no constituency field and carries 315 unique "current" records for
  a 300-seat chamber, so it cannot be trusted as a current roster. The official
  Hellenic Parliament site blocks automated access (403). Without a reliable
  roster-to-area join there is nothing honest to show.
- [x] 36. Taiwan
  Done: 368 three-digit postcodes from Chunghwa Post, 113 members of the 11th
  Legislative Yuan (73 district, 34 national proportional, 6 indigenous);
  President Lai Ching-te and Premier Cho Jung-tai; 4 panels: Legislative Yuan →
  National proportional representation → Indigenous seats → Government.
  Sources: OpenSanctions tw_legislature (from the official Legislative Yuan
  roster) and the Chunghwa Post 3-digit table on data.gov.tw (Open Government
  Data License 1.0, distributed by DataHub). A postcode resolves to its
  district and city/county; the numbered constituency is not encoded in the
  postcode, so every district member for the city/county is listed. The six
  indigenous members are elected nationwide and shown for every postcode.
  City and county councils are not included. The cabinet is not listed.

### Votes-on-an-official

The full rollout checklist and source notes live in
[docs/votes-rollout.md](./docs/votes-rollout.md).

- [x] Research per-country machine-readable roll-call/vote data
- [x] Country-owned provider architecture: `src/countries/<cc>/votes.ts`, a lazy
  registry in `src/core/votes.ts`, a client-safe country list in
  `src/core/votes-config.ts`, and `votesHref` set by each country's official
  mapper. Adding a chamber is one country file plus two registry lines; the
  shared UI does not change.
- [x] Official detail page `/official/[country]/[officialId]` with recent votes,
  Yes/No/Abstain/Obstruction/Not-recorded badges, counts, result and a source
  link. Cards show a small **See votes** button only when the country mapper
  sets `votesHref`.
- [x] Live providers: GB House of Commons, BR Chamber of Deputies, SE Riksdag,
  US House of Representatives, DK Folketing, the European Parliament (433 MEPs
  across the eight EU country lists), FR Assemblée nationale (200 recent
  recorded scrutins), NL Tweede Kamer, NO Storting, CA House of Commons
  (federal MPs only), DE Bundestag, IT Camera dei Deputati and JP House of
  Councillors. Recent MEP votes come from HowTheyVote.eu, with totals from its
  weekly export; Bundestag votes come from abgeordnetenwatch (CC0); Italian
  votes come from the Camera's electronic-vote database; Japanese councillor
  votes are a current-session snapshot of the Sangiin pages. The Japanese House
  of Representatives mostly votes by standing, so it has no member-level feed.
- [x] UN General Assembly country-level view: `/un/[country]` shows recent
  member-state votes for 30 UN members, sourced from the UN Dag Hammarskjöld
  Library and built by `scripts/parse-un-ga.py`. UN votes are cast by states,
  not individual officials, so this is deliberately separate from the cards.
  Licence: non-commercial use, with attribution.
- [x] Denmark photos: 193/194 members have official `ft.dk` URLs, but the WAF
  returns 403 to server and browser-style requests. A licensed fallback
  (`src/countries/dk/data/photos.json`, built by
  `scripts/refresh-dk-photos.mjs`) covers 173/194 members using Wikidata `P18`
  and Wikipedia page images under CC BY-SA; the rest degrade to initials.
- [x] Cut or deferred after source checks: PT (party-level only), AT (no
  per-member dataset), KR (API key required), TW (official export is
  summary-only), AU (API key required), ES (XV legislature dissolved; new
  Cortes constitute 23 Dec 2026), CH (504s; batch export pending).
- [x] Confirm the no-feed countries in the rollout doc (PL, IN, CN, ZA, TH, SG,
  MY, ID, PK, VN, HU); each is documented rather than silently missing.
- Bodies without a provider keep the existing external source link. Executives,
  cabinets, mayors and local/regional councils are N/A for roll-call votes.
- [x] Country audit (8 December 2026): postcode, official, photo, vote and
  speed checks for every supported country. Global checklist in
  [docs/country-audit.md](./docs/country-audit.md); per-country findings in
  `src/countries/<cc>/AUDIT.md`.

## Conventions

- Levels are declared by each country and rendered left → right in that order.
- Every `Official` carries `source` and `updatedAt`. No exceptions.
- Anything approximated is labelled or counted in a refresh report.
- No source is called at request time for geography.
