# Adding a country

This is the contract a country module has to satisfy, and the checklist for
adding one. It reflects the refactor that made levels country-owned and country
data lazy-loaded.

## The contract

```ts
// src/core/types.ts
export interface CountryMeta {
  code: string;
  label: string;
  postcodePlaceholder: string;
  postcodeHint: string;
}

export interface Level {
  id: string;      // "local", "state", "département", "county", ...
  label: string;   // panel heading
  blurb: string;   // one-line explanation under the heading
}

export interface CountryModule extends CountryMeta {
  levels: Level[];                                     // ordered, left → right
  normalizePostcode(input: string): string | null;
  suggest(query: string, limit?: number): Suggestion[];
  resolve?(postcode: string): {
    geography: Geography;
    groups: OfficialGroup[];
    meta: ResolveMeta;
  } | null;
  resolveAsync?(postcode: string): Promise<{
    geography: Geography;
    groups: OfficialGroup[];
    meta: ResolveMeta;
  } | null>;
}
```

A module returns **groups in the order it declared its levels**. The UI renders
one panel per group, left to right. It does not know what the levels mean.

Snapshot-backed countries implement `resolve`; live-API countries implement
`resolveAsync`, which the registry calls in preference to `resolve`. A live
module should keep its cache in memory (no `node:fs`) so it stays safe to load
from the lazy registry, and should return nothing rather than stale data when
its source cannot answer.

## Checklist

- [ ] Create `src/countries/<cc>/`
- [ ] Add `data/` snapshots and a `scripts/refresh-<cc>.mjs` that regenerates them
- [ ] Declare `LEVELS` (as many as the country actually has)
- [ ] Implement `normalizePostcode` and `resolve` or `resolveAsync`
- [ ] Implement `suggest`
- [ ] Add `data/parties.json` (run `npm run refresh:parties`)
- [ ] Add an EU module under `src/countries/eu/<cc>.ts` if it has MEPs
- [ ] Register the metadata in `src/core/country-meta.ts`
- [ ] Register the lazy loader in `src/core/registry.ts`
- [ ] Add `tests/<cc>.test.ts`
- [ ] Extend `scripts/verify.mjs` with invariants
- [ ] `npm test`, `npm run verify`, `npm run build`

## What a country owns

- Its tiers of government, their order, labels and copy.
- Its postcode format, validation, error hints and autocomplete.
- Its data sources and refresh script.
- Its party aliases and logo subset.
- Its administrative geography, expressed as `areas` / `districts` facts.

## What still lives in core

Two files, both tiny and data-free:

| File | Contents |
| --- | --- |
| `src/core/country-meta.ts` | code, label, postcode placeholder/hint per country |
| `src/core/registry.ts` | a lazy `import()` per country, plus `resolve()` / `suggest()` |

That is deliberate: a registry has to exist somewhere. The important part is
that it contains no data and imports no country module eagerly.

## Isolation guarantees

- `src/app` and `src/components` import **only** React, Next, `@/core/types` and
  each other. No country folder is ever imported by the UI.
- The client bundle contains no country data, no party logos table and no
  resolver logic. `partyLogoUrl` is resolved server-side and attached to each
  official.
- A country module never imports another country. `src/countries/eu/<cc>.ts` may
  import its own country's party helper, which is why it is per-country.
- Adding a tier is a country change. Adding a *country* touches exactly two
  core lines (metadata + loader).

## Refactor checklist

The changes that produced this contract:

- [x] Replace the global `Category` enum with country-declared `Level[]`
- [x] `OfficialGroup.id` is a free string; ordering comes from the country
- [x] Remove the Denmark-specific `CATEGORY_COPY` defaults
- [x] Lazy-load country modules behind `resolve()` / `suggest()`
- [x] Keep the country selector on a static, data-free metadata map
- [x] Move party aliases and logos into `countries/<cc>/data/parties.json`
- [x] Remove `Official.category` (the group already carries the level)
- [x] Remove dead `examples` and `VISIBLE_LIMIT`
- [x] Share one `CountryMeta` type instead of duplicating it in the page
- [x] Split tests into `core`, `dk` and `de`

## Why this matters for France and the US

France can declare `commune → département → région → national → government → EU`
and get six panels without a core change. The US can declare
`city → county → state → federal → EU`; the hard part there is data
availability, not the resolver.

If a country ever needs a structurally different page, add an optional
`presentation` descriptor to the module (density, theme, extra fields) rather
than forking the components. One UI, configured per country, is what keeps the
N-country maintenance cost flat.
