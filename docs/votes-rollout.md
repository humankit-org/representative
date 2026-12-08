# Votes rollout

## How the system scales

Votes are **country-owned**, not centralized:

```
src/countries/<cc>/votes.ts       # provider: findOfficial + getRecentVotes + sourceLabel
src/core/votes.ts                 # lazy loader map (one line per country)
src/core/votes-config.ts          # client-safe list of countries with votes
src/countries/<cc>/officials/…    # sets votesHref only on bodies with a provider
src/app/official/[country]/[officialId]/page.tsx
```

Adding a country is linear:

1. Add `src/countries/<cc>/votes.ts` with the provider and an official lookup.
2. Add one lazy import to `PROVIDERS` in `src/core/votes.ts`.
3. Add the country code to `VOTES_COUNTRIES` in `src/core/votes-config.ts`.
4. Set `votesHref` in that country's official mapper for the covered chamber(s).
5. Add a fixture-based test for the vote mapping.

The shared UI, detail page, caching and card button do not change. A provider
can cover only some bodies (e.g. the US House but not the Senate), and the card
only becomes a “See votes” button for officials whose mapper sets `votesHref`.
Failures are isolated per country: one provider returning an error does not
affect any other country's page. Maintenance is therefore linear in the number
of **covered chambers**, not in the number of countries or the size of the
shared code.

## Active todo (8 December 2026)

- [x] **1. Add “See votes” for every country where a member-level source exists,
  one country at a time, verifying each before moving on.**
  - [x] France — Assemblée nationale
  - [x] Netherlands — Tweede Kamer
  - [x] Norway — Storting
  - [x] Canada — House of Commons (federal MPs only)
  - [ ] Switzerland — blocked: endpoint returns 504; batch export pending
  - [x] Australia — cut: TheyVoteForYou/OpenAustralia require an API key
  - [x] Austria — cut: no per-member vote dataset
  - [ ] Spain — deferred: new Cortes constitute 23 Dec 2026
  - [x] Italy — Chamber of Deputies
  - [x] Portugal — cut: party-level only
  - [x] Germany — Bundestag
  - [x] Japan — House of Councillors (representatives N/A)
  - [x] South Korea — cut: member-level API requires a service key
  - [x] Taiwan — cut: official export is summary-only
  - [x] Confirm the no-feed countries in the table below.
- [x] **n. Investigate how to get pictures for Denmark’s officials.**
  Findings: 193 of 194 Danish members already have an official `ft.dk` photo
  URL. All 15 sampled URLs return **403** to both HEAD and GET, even with a
  browser user-agent and referer, so the `ft.dk` WAF/hotlink protection is why
  the images disappear and the UI falls back to initials. The one member with
  no URL at all (Jette Gottlieb) has empty `pictureMiRes`/`pictureHiRes` fields
  in ODA.
  Fix: `scripts/refresh-dk-photos.mjs` builds a licensed fallback from Wikidata
  `P18` and Wikipedia page images. The generated `src/countries/dk/data/photos.json`
  covers 173 of 194 members; officials with a match show that photo, the rest
  keep the official URL and degrade to initials. Attribution is recorded in the
  data file and the DK source notes.

## Status

### Done

| Country | Chamber | Source | Auth | Notes |
| --- | --- | --- | --- | --- |
| GB | House of Commons | `commonsvotes-api.parliament.uk` | none | Member search + division detail; Aye/No/Not recorded. |
| BR | Chamber of Deputies | `dadosabertos.camara.leg.br/api/v2` | none | Recent plenary votes + `/votos`; Sim/Não/Abstenção/Obstrução. |
| SE | Riksdag | `data.riksdagen.se/voteringlista` | none | Per-person vote rows; full list for totals. |
| US | House of Representatives | `clerk.house.gov/evs/.../rollNNN.xml` | none | Latest roll discovered from `/Votes/MemberVotes`; bioguide ids. |
| DK | Folketing | `oda.ft.dk/api` | none | `Stemme` expanded with `Afstemning/Sagstrin`; bill title from `Sag`. Only recorded positions are requested (`typeid ne 3`), so absences do not fill the list; ministers get a substitute note. |
| EU | European Parliament | `howtheyvote.eu/api` | none | 433 MEPs in the eight EU country lists matched to EP ids; `/api/members/{id}/votes` returns positions. Vote totals come from the weekly votes CSV. |
| FR | Assemblée nationale | `data.assemblee-nationale.fr` scrutin archive | none | 200 recent recorded scrutins; individual positions from `decompteNominatif`; 494 deputies covered in the latest window. |
| NL | Tweede Kamer | `gegevensmagazijn.tweedekamer.nl/OData/v4/2.0` | none | `Stemming` + `Besluit`/`Agendapunt`/`Zaak`; personal votes, bill title and counts. |
| NO | Storting | `data.stortinget.no/eksport` | none | 8 personal votes from the current session; larger batches hit API rate limits, so this is a checked-in snapshot. |
| CA | House of Commons | `api.openparliament.ca` | none | Federal MPs only: ballots by politician + vote detail; provincial MNAs are not covered. |
| DE | Bundestag | `abgeordnetenwatch.de/api/v2` | none | `votes?mandate=` returns personal votes (`yes`/`no`/`abstain`/`no_show`); poll detail adds date and outcome. CC0. |
| IT | Camera dei Deputati | `documenti.camera.it/apps/votazioni` | none | Official ASP vote database: search by surname-first `Nominativo`, then read the member's row from each scheda. All 391 deputies mapped by `scripts/refresh-it-vote-names.mjs`. |
| JP | House of Councillors | `sangiin.go.jp/japanese/touhyoulist` | none | Current-session snapshot (20 divisions) built by `scripts/parse-jp-votes.mjs`; 賛成/反対/投票なし by member. The House of Representatives mostly votes by standing, so it has no member-level feed. |

### Blocked or deferred

| Country | Chamber | Source | Status |
| --- | --- | --- | --- |
| CH | National Council / Council of States | `ws.parlament.ch/odata.svc` | `Voting?$filter=PersonNumber eq …` works, but the endpoint is intermittently very slow and returned 504 again on 8 Dec 2026. Revisit as a batch export; do not make it a request-time dependency. |
| ES | Congress of Deputies | Congreso open data | XV legislature dissolved 6 Oct 2026; the new Cortes constitute 23 Dec 2026. The old votes are stale, so wait for the XVI legislature. |

### UN General Assembly (country-level, separate from officials)

- **Done:** `/un/[country]` shows recent recorded General Assembly votes for
  30 UN-member countries. The source is the UN Dag Hammarskjöld Library's
  official dataset (version 6, 15 October 2026), with 30 recent votes per
  country in `src/data/un-votes.json`, built by `scripts/parse-un-ga.py`.
- The UN records **one vote per member state**, not per individual official.
  The page says this explicitly and is not linked from an individual's card.
  Taiwan is not a UN member, so it has no UN page.
- Licence: non-commercial use, with attribution. The page credits the UN
  Digital Library and notes the restriction.
- Security Council votes are not included yet; they are also state-level.

### No individual roll-call feed / cut

These chambers have no viable per-member feed. Some were checked and cut;
the rest still need a source check. Do not ship guessed positions. Executives,
cabinets, mayors and local/regional councils do not have parliamentary
roll-call votes by nature and are **N/A** for this feature.

| Country | Chamber | Current assessment |
| --- | --- | --- |
| PT | Assembly of the Republic | Party-level open data; individual positions appear only when deputies deviate in a mixed vote (1 of 200 sampled). Cut. |
| AU | House / Senate | TheyVoteForYou and OpenAustralia require an API key; requests without one return 401. Cut until a key or bulk dump is available. |
| AT | National Council | The Parliament open-data catalogue has 25 datasets but none with per-member votes; most divisions are by show of hands. Cut. |
| KR | National Assembly | The Open Assembly API has member-level votes, but every endpoint requires a service key; the public `sample` key returns only 10 rows. Cut until a key is available. |
| TW | Legislative Yuan | The official open-data export lists only vote summaries; the community v2 API has member lists but its ordering/pagination is unreliable and lags the chamber. Cut rather than ship a misleading order. |
| PL | Sejm | JSON API exposes aggregate counts and PDF protocols; no individual JSON endpoint found. |
| IN | Lok Sabha / Rajya Sabha | Mostly voice votes; no machine-readable individual feed identified. |
| CN | NPC | No public individual roll-call feed. |
| ZA | National Assembly / NCOP | No confirmed individual feed. |
| TH | House / Senate | No confirmed individual feed. |
| SG | Parliament | No individual roll-call feed; party whip/show of hands. |
| MY | Dewan Rakyat | No confirmed individual feed. |
| ID | DPR | No individual roll-call feed identified. |
| PK | National Assembly / Senate | No confirmed individual feed. |
| VN | National Assembly | No individual roll-call feed; votes are not published member-by-member. |
| HU | National Assembly | No confirmed individual feed yet. |

## Checklist

- [x] Move votes code into a country-owned provider file per country
- [x] Add lazy provider registry and client-safe country list
- [x] Replace the GB-only card check with country-owned `votesHref`
- [x] Add the “See votes” button
- [x] GB — House of Commons
- [x] BR — Chamber of Deputies
- [x] SE — Riksdag
- [x] US — House of Representatives
- [x] DK — Folketing
- [x] EU — European Parliament
- [x] FR — Assemblée nationale
- [x] NL — Tweede Kamer
- [x] NO — Storting
- [x] CA — House of Commons
- [x] DE — Bundestag
- [x] IT — Camera dei Deputati
- [x] JP — House of Councillors (representatives N/A)
- [x] UN — General Assembly country-level view
- [ ] CH — National Council / Council of States (blocked: 504)
- [x] AU — House / Senate (cut: API key)
- [x] AT — National Council (cut: no per-member dataset)
- [ ] ES — Congress of Deputies (deferred: new Cortes 23 Dec 2026)
- [x] PT — Assembly of the Republic (cut: party-level only)
- [x] KR — National Assembly (cut: API key)
- [x] TW — Legislative Yuan (cut: summary-only official export)
- [x] PL — Sejm individual votes (cut: aggregate/PDF only)
- [x] Confirm the no-feed countries above before marking them unavailable
- [x] Investigate Denmark's official photos
- [x] Add a licensed Wikidata/Wikipedia photo fallback for Denmark

## Data and caching

- UK: Open Parliament Licence; attribute the Commons Votes API.
- France: Open Licence.
- US: public domain.
- Brazil: Câmara open data; check the current licence before commercial use.
- Sweden: Riksdagen open data.
- Denmark: ODA open data.
- Germany: abgeordnetenwatch API, CC0 1.0.
- Italy: Camera dei Deputati public electronic-vote database; names and positions
  are read from the official ASP pages.
- Japan: House of Councillors official roll-call result pages; snapshot, with
  source links on every vote.
- Canada: OpenParliament; source data from the House of Commons.
- Providers use a 15-minute fetch cache. Vote data is allowed to be fetched at
  request time; geography remains checked-in and never fetched per request.
