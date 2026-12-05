import type { CountryModule, Official } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { germanMeps } from "@/countries/eu";
import { GEOGRAPHY_SOURCE, lookupPostcode, overlapDetail } from "./geography";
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

export const de: CountryModule = {
  code: "de",
  label: "Germany",
  postcodePlaceholder: "Postcode, e.g. 10117",
  postcodeHint: "German postcodes are five digits, for example 10117 or 80331.",
  examples: ["10117", "80331", "20095", "04109"],

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{5}$/.test(trimmed)) return trimmed;

    // Tolerate "D-10117" and "10117 Berlin".
    const match = trimmed.match(/(?:^|\D)(\d{5})(?:\D|$)/);
    return match ? match[1] : null;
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
      groups: buildGroups(
        {
          regional,
          national,
          government,
          supranational: germanMeps(),
        },
        {
          regional: {
            title: "Your state",
            blurb:
              "Your Minister-President and the members of your state's Landtag. Landtag members are listed for the whole state, not your district.",
          },
          national: {
            title: "The Bundestag",
            blurb:
              "Your directly elected constituency member, plus the members elected from your state's list. Germany has 630 seats.",
          },
          government: {
            title: "Federal executive",
            blurb:
              "The Chancellor heads the government; the Federal President is the head of state. The full cabinet is not listed.",
          },
          supranational: {
            title: "European Parliament",
            blurb:
              "Germany elects 96 MEPs. Every one of them represents you, regardless of where you live.",
          },
        },
      ),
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
