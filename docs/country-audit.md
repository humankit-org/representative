# Country audit — December 2026

Goal: go through every supported country and check a real postcode, the
officials shown, photo coverage, “See votes” availability, vote pages, speed,
and anything that looks false or stale. Fix what is practical; document the
rest here and in `src/countries/<cc>/AUDIT.md`.

Status key: `[x]` checked/acceptable, `[!]` issue found and documented,
`—` not applicable or intentionally cut. Photo/vote counts are from the
audit pass; EU MEP portraits were fixed after the pass.

## Checklist

| # | Country | Sample postcode | Resolve | Officials | Photos | Votes | Speed | Country notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Denmark (dk) | 2100 | [x] 122ms | [x] 57 | [x] 40 | [x] 56 | [x] | [notes](../src/countries/dk/AUDIT.md) · 173/194 photo fallback; EU MEP photos fixed; 56/57 See votes (mayor N/A); DK absences filtered. |
| 2 | Germany (de) | 10117 | [x] 70ms | [x] 265 | [!] 0 | [!] 109 | [x] | [notes](../src/countries/de/AUDIT.md) · Bundestag photos partial (Wikidata refresh); EU fixed; Landtag/Bundesrat not covered. |
| 3 | France (fr) | 75001 | [x] 73ms | [x] 114 | [!] 18 | [!] 99 | [x] | [notes](../src/countries/fr/AUDIT.md) · 18/114 photos; EU fixed; Barnier empty page (200-scrutin snapshot); Senate not covered. |
| 4 | Italy (it) | 00184 | [x] 75ms | [x] 134 | [!] 0 | [!] 113 | [!] | [notes](../src/countries/it/AUDIT.md) · 0 photos (EU fixed); Chamber 2.8s cold; Senate not covered. |
| 5 | Spain (es) | 28001 | [x] 15ms | [x] 105 | [!] 0 | [!] 61 | [x] | [notes](../src/countries/es/AUDIT.md) · XV legislature dissolved; warning added; national votes deferred; EU fixed; 0 photos. |
| 6 | Poland (pl) | 00-001 | [x] 71ms | [x] 131 | [!] 63 | [!] 53 | [x] | [notes](../src/countries/pl/AUDIT.md) · Sejm cut (aggregate/PDF only); 63/131 photos; EU fixed. |
| 7 | Great Britain (gb) | SW1A 1AA | [x] 84ms | [x] 3 | [!] 1 | [x] 1 | [!] | [notes](../src/countries/gb/AUDIT.md) · Commons 2.5s; PM/government photos missing; Lords appointed. |
| 8 | Netherlands (nl) | 1012 AB | [x] 66ms | [x] 183 | [x] 149 | [x] 181 | [x] | [notes](../src/countries/nl/AUDIT.md) · 149/183 photos; Tweede Kamer + EU work; Eerste Kamer not covered. |
| 9 | United States (us) | 94103 | [x] 64ms | [x] 9 | [x] 8 | [!] 1 | [x] | [notes](../src/countries/us/AUDIT.md) · House works; Senate/state legislature votes missing; 8/9 photos. |
| 10 | Canada (ca) | M5V 3A8 | [x] 2032ms | [x] 5 | [x] 5 | [!] 1 | [!] | [notes](../src/countries/ca/AUDIT.md) · Federal MP works; provincial votes missing; 5/5 photos; live resolve 2s. |
| 11 | Norway (no) | 0150 | [x] 341ms | [x] 42 | [x] 41 | [x] 20 | [x] | [notes](../src/countries/no/AUDIT.md) · 8-vote current-session snapshot; 41/42 photos; government N/A. |
| 12 | Sweden (se) | 111 20 | [x] 133ms | [x] 79 | [!] 34 | [x] 53 | [!] | [notes](../src/countries/se/AUDIT.md) · Riksdag pages ~4.5s; 34/79 photos (gov/EU; EU fixed). |
| 13 | Switzerland (ch) | 8001 | [x] 50ms | [x] 46 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/ch/AUDIT.md) · Votes blocked by 504; 0 photos; National/Council of States. |
| 14 | Mexico (mx) | 06000 | [x] 63ms | [x] 101 | [x] 100 | [!] 0 | [x] | [notes](../src/countries/mx/AUDIT.md) · No votes provider; 100/101 photos. |
| 15 | Austria (at) | 1010 | [x] 17ms | [x] 75 | [x] 60 | [!] 0 | [x] | [notes](../src/countries/at/AUDIT.md) · No per-member votes; 60/75 photos. |
| 16 | India (in) | 110001 | [x] 17ms | [x] 25 | [!] 7 | [!] 0 | [x] | [notes](../src/countries/in/AUDIT.md) · No individual votes; 7/25 photos. |
| 17 | China (cn) | 100000 | [x] 13ms | [x] 58 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/cn/AUDIT.md) · No individual votes; 0 photos. |
| 18 | South Africa (za) | 0001 | [x] 14ms | [x] 287 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/za/AUDIT.md) · No individual votes; 0 photos. |
| 19 | Brazil (br) | 01001-000 | [x] 17ms | [x] 75 | [x] 73 | [!] 70 | [x] | [notes](../src/countries/br/AUDIT.md) · Nominal-only API gives 1–3 votes; Senate missing; 73/75 photos. |
| 20 | Thailand (th) | 10100 | [x] 17ms | [x] 335 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/th/AUDIT.md) · No individual votes; 0 photos. |
| 21 | Singapore (sg) | 018956 | [x] 46ms | [x] 19 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/sg/AUDIT.md) · No individual votes (party whip); 0 photos. |
| 22 | Australia (au) | 2000 | [x] 151ms | [x] 38 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/au/AUDIT.md) · TheyVoteForYou needs a key; 0 photos. |
| 23 | Malaysia (my) | 50000 | [x] 14ms | [x] 15 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/my/AUDIT.md) · No individual votes; 0 photos. |
| 24 | Indonesia (id) | 10110 | [x] 127ms | [x] 23 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/id/AUDIT.md) · No individual votes; 0 photos. |
| 25 | Portugal (pt) | 1000 | [x] 19ms | [x] 50 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/pt/AUDIT.md) · Party-level only; 0 photos. |
| 26 | Pakistan (pk) | 44000 | [x] 15ms | [x] 19 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/pk/AUDIT.md) · No individual votes; 0 photos. |
| 27 | Japan (jp) | 100-0001 | [x] 15ms | [x] 179 | [!] 0 | [x] 111 | [x] | [notes](../src/countries/jp/AUDIT.md) · Councillors work (snapshot); Representatives have no member-level record; 0 photos. |
| 28 | South Korea (kr) | 10000 | [x] 9ms | [x] 49 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/kr/AUDIT.md) · Open Assembly API needs a key; 0 photos. |
| 29 | Vietnam (vn) | 11018 | [x] 8ms | [x] 34 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/vn/AUDIT.md) · No individual votes; 0 photos. |
| 30 | Hungary (hu) | 1007 | [x] 57ms | [x] 111 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/hu/AUDIT.md) · No confirmed individual votes; 0 photos. |
| 31 | Taiwan (tw) | 100 | [x] 9ms | [x] 50 | [!] 0 | [!] 0 | [x] | [notes](../src/countries/tw/AUDIT.md) · Official export summary-only; 0 photos. |
| 32 | European Parliament (eu) | n/a | [x] | [x] 433 | [x] 433 | [x] 433 | [x] | [notes](../src/countries/eu/AUDIT.md) · 433 mapped MEPs; portraits fixed via HowTheyVote. |

## Cross-cutting findings

- **EU MEP portraits were missing across all eight EU country lists.** Fixed:
  all 433 mapped MEPs now use HowTheyVote portraits
  (`https://howtheyvote.eu/files/members/{epId}.jpg`).
- **Bundestag portraits were missing.** A Wikidata `P18` fallback was added;
  the first refresh was rate-limited, so coverage is partial. Re-run
  `node scripts/refresh-de-photos.mjs` when abgeordnetenwatch is not
  rate-limiting.
- **Spain is on its outgoing XV legislature.** The new Cortes convene on
  23 December 2026. A visible warning was added; the Congress/Senate votes
  remain deferred.
- **Denmark was showing absences as “not recorded”.** 76/194 members had ten
  consecutive `typeid=3` rows. The provider now requests only recorded
  positions and ministers get a substitute note.
- **Slow pages:** Sweden ~4.5s, Italy ~2.8s cold, Great Britain ~2.5s,
  Canada ~2s. A route-level skeleton and fixed top progress bar now appear
  during official-page navigation.
- **Photo gaps remain in many countries** where the snapshot has no portrait
  field. Each country note lists the affected groups; official parliament
  profile pages are the usual source.
- **Votes gaps are intentional or source-blocked:** Spain (deferred), Switzerland
  (504), Poland/Portugal/Austria/Korea/Taiwan/Australia and others are
  documented in `docs/votes-rollout.md`.

## Fixed in this audit

- [x] EU MEP portraits for 433 MEPs.
- [x] Denmark: filter absences; minister/substitute note.
- [x] Spain: dissolution warning; display `meta.notes` in the Data popover.
- [x] Official pages: route-level loading skeleton + fixed progress bar.
- [x] Official/UN back links preserve the postcode or group list.

## Cross-cutting checks

- [x] Every supported country resolved a real postcode.
- [x] Officials have names, roles, sources and stable ids.
- [x] Photo and votes coverage measured for every country.
- [!] Some vote pages are empty or sparse: France (snapshot window), Brazil
  (nominal-only API), Norway/Japan (small snapshots). Documented.
- [x] “See votes” appears only where a provider exists.
- [!] Photo coverage is still low/zero in many countries. Documented per country.
- [x] Slow pages recorded and mitigated with loading UI.
- [x] Stale/suspicious data recorded (Spain warning).

## Immediate follow-ups

1. Finish the Bundestag photo refresh and re-run the audit count.
2. Add Senate votes in France and Italy; revisit Spain after 23 December 2026.
3. Add portraits for Italy, Spain, Switzerland and the zero-photo countries
   listed in their `AUDIT.md`.
4. Re-audit after the EU MEP photo fix to confirm the `supranational` rows.
5. Investigate the Sweden provider’s ~4.5s page time.

## Audit log

- 2026-12-08 — initial scripted pass over all 31 country modules plus the EU
  provider; postcode resolve, officials, photos, votes, sampled official pages,
  and timings recorded. Per-country notes written.
