import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, constituencyLabel } from "./geography";
import {
  electedForConstituency,
  ncmpMembers,
  nmpMembers,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "elected",
    label: "Your constituency",
    blurb:
      "The elected MPs for your electoral division. GRCs elect a team of four or five MPs; SMCs elect one.",
  },
  {
    id: "ncmp",
    label: "Non-Constituency MPs",
    blurb:
      "Two opposition candidates who were not elected but received seats so Parliament has a minimum opposition presence. They represent the country at large.",
  },
  {
    id: "nmp",
    label: "Nominated MPs",
    blurb:
      "Nine non-partisan members appointed by the President on the recommendation of a Special Select Committee. They represent the country at large.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President, Prime Minister and Deputy Prime Ministers.",
  },
];

export const sg: CountryModule = {
  ...COUNTRY_META.sg,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^SG-?/i, "");
    return /^\d{6}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, constituency] of Object.entries(POSTCODES.postcodes)) {
      const label = constituencyLabel(constituency);
      const suggestion = {
        postcode,
        label: `${postcode} · ${label}`,
        detail: "Singapore",
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (label.toLowerCase().includes(q)) contains.push(suggestion);
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const label = entry.constituencyLabel;
    const notes = [
      "A six-digit postcode is assigned to its electoral division by point-in-polygon against the ELD 2025 boundaries. A postcode on a boundary can resolve to either side.",
      "The 15th Parliament has 96 elected MPs, 2 Non-Constituency MPs and 9 Nominated MPs.",
      "One Marine Parade-Braddell Heights seat has been vacant since July 2026.",
      "Town councils, and the rest of the Cabinet, are not included.",
    ];

    return {
      geography: {
        postcode,
        locality: label,
        areas: [{ label: "Constituency", value: label }],
        districts: [{ label: "Electoral division", value: label }],
      },
      groups: buildGroups(LEVELS, {
        elected: electedForConstituency(entry.constituency),
        ncmp: ncmpMembers(),
        nmp: nmpMembers(),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes,
      },
    };
  },
};
