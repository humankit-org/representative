import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { germanMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode, overlapDetail } from "./geography";
import {
  BUNDESTAG_PERIOD,
  BUNDESTAG_SOURCE,
  directMemberFor,
  listMembersForState,
} from "./officials/bundestag";
import { landtagMembersForState, LANDTAG_SOURCE } from "./officials/landtag";
import {
  EXECUTIVE_SOURCE,
  federalChancellor,
  federalPresident,
  statePremier,
} from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "state",
    label: "Your state",
    blurb:
      "Your Minister-President and the members of your state's Landtag. Landtag members are listed for the whole state, not your district.",
  },
  {
    id: "national",
    label: "The Bundestag",
    blurb:
      "Your directly elected constituency member, plus the members elected from your state's list. Germany has 630 seats.",
  },
  {
    id: "government",
    label: "Federal executive",
    blurb:
      "The Chancellor heads the government; the Federal President is the head of state. The full cabinet is not listed.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Germany elects 96 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

export const de: CountryModule = {
  ...COUNTRY_META.de,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{5}$/.test(trimmed)) return trimmed;

    // Tolerate "D-10117" and "10117 Berlin".
    const match = trimmed.match(/(?:^|\D)(\d{5})(?:\D|$)/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim();
    if (q.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [postcode, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!postcode.startsWith(q)) continue;
      const detail = [entry.landtag?.state, entry.bundestag.name].filter(Boolean).join(" · ");
      out.push({ postcode, label: postcode, detail: detail || undefined });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const state = entry.landtag?.state ?? null;
    const direct = directMemberFor(entry.bundestag.primary);
    const premier = state ? statePremier(state) : null;

    const national: Official[] = direct ? [direct] : [];
    if (state) national.push(...listMembersForState(state));

    const regional: Official[] = premier ? [premier] : [];
    if (state) regional.push(...landtagMembersForState(state));

    const government = [federalChancellor(), federalPresident()].filter(
      (official): official is Official => official !== null,
    );

    const notes = [
      `Bundestag: ${BUNDESTAG_PERIOD}. Under the 2023 electoral law a constituency winner can miss out on a seat if their party's second-vote coverage is exhausted.`,
      "The local tier is not shown for Germany: there is no national open dataset for the roughly 11,000 municipal mayors.",
      "Landtag members are listed for the whole state. Landtag constituency numbering differs between the boundary data and the parliament data, so there is no district-level join.",
      "The federal cabinet is not listed; only the Chancellor and Federal President are sourced.",
    ];

    if (!direct) {
      notes.unshift(
        `No directly elected member is seated for constituency ${entry.bundestag.primary}.`,
      );
    }

    return {
      geography: {
        postcode,
        areas: state ? [{ label: "State", value: state }] : [],
        districts: [
          {
            label: "Bundestag constituency",
            value: `${entry.bundestag.primary} – ${entry.bundestag.name ?? "unknown"}`,
            detail: overlapDetail(entry.bundestag.matches, entry.bundestag.primary),
          },
          ...(entry.landtag
            ? [
                {
                  label: "Landtag constituency",
                  value: `${entry.landtag.primary} – ${entry.landtag.name ?? "unknown"}`,
                  detail: overlapDetail(entry.landtag.matches, entry.landtag.primary),
                },
              ]
            : []),
        ],
      },
      groups: buildGroups(LEVELS, {
        state: regional,
        national,
        government,
        supranational: germanMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          BUNDESTAG_SOURCE.source,
          LANDTAG_SOURCE.source,
          EXECUTIVE_SOURCE.source,
          "abgeordnetenwatch (CC0) for the EU delegation",
        ],
        notes,
      },
    };
  },
};
