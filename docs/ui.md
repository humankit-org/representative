# UI revamp

Requested changes, tracked as a checklist.

## 1. Landing state

- [x] Centre the whole landing view (vertically and horizontally)
- [x] Remove the country name above "Who represents you?"
- [x] Remove the "Try …" example chips
- [x] Add postcode autocomplete suggestions

The landing is now a single centred block: heading, country select, postcode
field with suggestions, and a Find button. Suggestions match on postcode prefix
and, for Denmark, also on city name. Keyboard navigation (arrows, enter, escape)
is supported.

## 2. Result state

- [x] Remove stacked sections and the provenance footer
- [x] Keep only two things: a compact top bar and the official panels
- [x] Top bar: postcode, resolved areas/districts, compact data-source note
- [x] Lay panels out left to right, most local → most central
- [x] One panel per level of government, header at the top
- [x] Each panel scrolls internally so the page itself does not scroll

The results view is a fixed-height shell: a top bar, then a grid of equal
columns. Each panel has a sticky header with the level of government and a
count, and its own scroll area. The provenance lives behind a "Data" button
rather than a footer. "Change" returns to the landing.

Panel order comes from the country module's declared `levels`, so Denmark
renders municipality → Folketing → government → EU, and Germany renders state →
Bundestag → federal executive → EU.

## 3. Party logos

- [x] Collect the distinct party labels used in both countries
- [x] Resolve logo files via Wikidata `P154`
- [x] Generate `src/core/party-logos.json` with aliases and verified URLs
- [x] Show the logo beside the party name, with an initials badge fallback

`scripts/refresh-party-logos.mjs` resolves 29 party logos from Wikimedia
Commons, requests every URL, and only writes the ones that return an image. MEP
labels carry "National party · EP group", so only the part before the separator
is used for the lookup. Aliases cover the English MEP names and the German
fraction names (`CDU/CSU`, `GRÜNE`, `The Left`, …).

## 4. Photos

- [x] Research sources
- [x] Document outcome and keep the initials fallback

### Photo research outcome

| Source | Result |
| --- | --- |
| Folketinget ODA `pictureMiRes` / `pictureHiRes` | `403` on every variant, including with a browser user-agent and referer — hotlink protected |
| abgeordnetenwatch politician API | No photo field at all |
| abgeordnetenwatch profile HTML | Photo URLs exist, but the CDN URL carries a signed `?itok=` token, so it can only be obtained by scraping ~2,500 profile pages |
| Bundestag `MdB-Stammdaten.zip` | No photo element in the XML |

Conclusion: no source exposes a stable, hotlinkable portrait URL. Officials keep
the initials avatar. The `Official.photoUrl` field stays so a usable source can
be plugged in later without touching the UI.

## 5. Quality

- [x] Resolver tests still pass (30 tests)
- [x] `npm run verify` passes
- [x] `npm run build` passes
- [x] Both countries smoke-tested and screenshot-checked at 1440×900

## Extras added along the way

- `GET /api/suggest?country=…&q=…` powers the autocomplete.
- Results are shareable: `/?postcode=10117&country=de` reopens the same view.
- `scripts/refresh-party-logos.mjs` and `npm run refresh:parties`.
