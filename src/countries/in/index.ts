import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, STATE_NAMES } from "./geography";
import { membersForStates, nominatedMembers, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "lok-sabha",
    label: "Lok Sabha",
    blurb:
      "The House of the People. A PIN code resolves to its state and district, not its parliamentary constituency, so every sitting MP returned for your state is listed.",
  },
  {
    id: "rajya-sabha",
    label: "Rajya Sabha",
    blurb:
      "The Council of States. Members are elected by the state legislative assemblies; every sitting member from your state is listed.",
  },
  {
    id: "nominated",
    label: "Nominated members",
    blurb:
      "Twelve Rajya Sabha members nominated by the President for contributions to art, literature, science and social service. They represent the country at large.",
  },
  {
    id: "government",
    label: "The Union government",
    blurb: "The President, the Vice President and the Prime Minister.",
  },
];

function stateLabel(states: string[]): string {
  return states.map((state) => STATE_NAMES[state] ?? state).join(", ");
}

function districtLabel(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}

export const ind: CountryModule = {
  ...COUNTRY_META["in"],
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^IN-?/i, "");
    return /^\d{6}$/.test(compact) ? compact : null;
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
        detail: `${districtLabel(entry.districts)}, ${stateLabel(entry.states)}`,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.localities.some((locality) => locality.toLowerCase().includes(q)) ||
        entry.districts.some((district) => district.toLowerCase().includes(q)) ||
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
      "A PIN code resolves to its state and district, not to a Lok Sabha constituency. Every sitting MP returned for the state is listed.",
      "The Lok Sabha has 543 seats; the snapshot has 539 sitting members because four seats were vacant.",
      "The Rajya Sabha has 232 elected members and 12 nominated members. Maharashtra had one vacancy at snapshot time. The upper-house list is a Wikipedia snapshot because the Rajya Sabha API blocks anonymous access.",
      "State legislative assemblies, state governments and municipal bodies are not included.",
      "The Council of Ministers is not listed; only the President, Vice President and Prime Minister are shown.",
    ];
    if (entry.states.length > 1) {
      notes.push(
        `This PIN code crosses a state boundary (${states}), so members from every covering state are listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [
          { label: "District", value: districtLabel(entry.districts) },
          { label: "State", value: states },
        ],
        districts: [{ label: "Parliamentary constituency", value: `${states} (state-wide)` }],
      },
      groups: buildGroups(LEVELS, {
        "lok-sabha": membersForStates("lok-sabha", entry.states),
        "rajya-sabha": membersForStates("rajya-sabha", entry.states),
        nominated: nominatedMembers(),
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
