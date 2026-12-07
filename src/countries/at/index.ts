import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, STATE_NAMES } from "./geography";
import { federalListMembers, membersForStates, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "National Council",
    blurb:
      "The 183-member Nationalrat. Members are elected from nine state constituencies and regional districts; every member returned for your state is listed.",
  },
  {
    id: "federal",
    label: "Federal Council",
    blurb:
      "The Bundesrat represents the nine states. Its members are delegated by the state Landtage, so every member from your state is listed.",
  },
  {
    id: "federal-list",
    label: "National list",
    blurb:
      "National Council members elected from the federal list whose record is not tied to a single state. They represent the country at large.",
  },
  {
    id: "government",
    label: "Federal Government",
    blurb:
      "The Federal President, the Chancellor, the Vice Chancellor and the ministers of the Stocker government.",
  },
];

function stateLabel(states: string[]): string {
  return states.map((state) => STATE_NAMES[state] ?? state).join(", ");
}

function municipalityLabel(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}

export const at: CountryModule = {
  ...COUNTRY_META.at,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^AT-?/i, "");
    return /^\d{4}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const states = entry.states.map((state) => STATE_NAMES[state] ?? state);
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: `${municipalityLabel(entry.municipalities)}, ${stateLabel(entry.states)}`,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.localities.some((locality) => locality.toLowerCase().includes(q)) ||
        entry.municipalities.some((municipality) => municipality.toLowerCase().includes(q)) ||
        states.some((state) => state.toLowerCase().includes(q))
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const states = stateLabel(entry.states);
    const notes = [
      "A postcode resolves to its state and municipality, not to a National Council regional constituency. Every National Council and Federal Council member returned for the state is listed.",
      "The 183 National Council members include 19 elected from the federal list; those without a state assignment are shown as an at-large panel.",
      "Federal Council members are delegated by the nine state Landtage, not directly elected.",
      "State governors, state parliaments and municipal councils are not included; this module covers the federal tiers only.",
      "The cabinet is the Stocker government (ÖVP, SPÖ, NEOS), formed on 3 March 2025. State secretaries are not listed.",
    ];
    if (entry.states.length > 1) {
      notes.push(
        `This postcode crosses a state boundary (${states}), so members from every covering state are listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [
          { label: "Municipality", value: municipalityLabel(entry.municipalities) },
          { label: "State", value: states },
        ],
        districts: [{ label: "Federal constituency", value: `${states} (state-wide)` }],
      },
      groups: buildGroups(LEVELS, {
        national: membersForStates("national", entry.states),
        federal: membersForStates("federal", entry.states),
        "federal-list": federalListMembers(),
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
