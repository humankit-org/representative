import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, STATE_NAMES } from "./geography";
import {
  membersForStates,
  nationalListMembers,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "deputies",
    label: "Chamber of Deputies",
    blurb:
      "The 500-member lower house. Single-member districts and proportional-representation seats assigned to your state are both listed, because a postcode resolves to its state rather than its federal district.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "Three senators per state: two elected by majority and one by first minority. The 32 national-list senators are shown in the panel to the right.",
  },
  {
    id: "national",
    label: "National list",
    blurb:
      "Proportional-representation deputies and senators whose SIL record is not assigned to a single state. They represent the country at large.",
  },
  {
    id: "government",
    label: "The presidency",
    blurb: "The President of Mexico, elected for a six-year term.",
  },
];

function stateLabel(states: string[]): string {
  return states.map((state) => STATE_NAMES[state] ?? state).join(", ");
}

function municipalityLabel(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}

export const mx: CountryModule = {
  ...COUNTRY_META.mx,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^MX-?/i, "");
    return /^\d{5}$/.test(compact) ? compact : null;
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
      "A postcode resolves to its state and municipality, not to a federal electoral district. Every deputy and senator returned for the state is listed, including proportional-representation seats assigned to that state.",
      "The Chamber of Deputies has 300 single-member districts and 200 proportional-representation seats; the Senate has three seats per state plus 32 national-list seats.",
      "National-list members whose SIL record does not name a state are shown as an at-large panel rather than being assigned to a state.",
      "Substitutes are included while they are sitting for a principal who is on leave.",
      "State governors, state congresses and municipal governments are not included; there is no single free national roster covering all of them.",
      "The federal cabinet is not listed: there is no stable machine-readable roster for the current secretaries.",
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
        districts: [
          { label: "Federal electoral constituency", value: `${states} (state-wide)` },
        ],
      },
      groups: buildGroups(LEVELS, {
        deputies: membersForStates("deputies", entry.states),
        senate: membersForStates("senate", entry.states),
        national: nationalListMembers(),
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
