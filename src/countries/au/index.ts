import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, STATE_NAMES } from "./geography";
import {
  houseForElectorates,
  senatorsForStates,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "house",
    label: "House of Representatives",
    blurb:
      "The 150-member lower house, elected one member per federal division. A postcode can span several divisions; every covering MP is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "The 76-member upper house, with 12 senators per state and two per territory. Every senator for your state or territory is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb:
      "The Governor-General, Prime Minister, Deputy Prime Minister, Treasurer and ministers.",
  },
];

function stateLabel(states: string[]): string {
  return states.map((state) => STATE_NAMES[state] ?? state).join(", ");
}

export const au: CountryModule = {
  ...COUNTRY_META.au,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^AU-?/i, "");
    return /^\d{4}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const states = stateLabel(entry.states);
      const electorates = entry.electorates.map((item) => item.name).join(", ");
      const suggestion = {
        postcode,
        label: `${postcode} · ${electorates}`,
        detail: states,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        electorates.toLowerCase().includes(q) ||
        states.toLowerCase().includes(q)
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
    const electorates = entry.electorates.map((item) => item.name);
    const notes = [
      "A postcode can span more than one federal division, so every covering MP is listed. The approximate share of the postcode in each division is shown on the result.",
      "The House has 150 members and the Senate has 76. Senators are elected per state or territory, not per division.",
      "State and territory parliaments, local councils and mayors are not included.",
      "The government panel lists the Governor-General and ministers; shadow ministers and presiding officers are not included.",
    ];
    if (entry.electorates.length > 1) {
      notes.push(
        `This postcode covers ${entry.electorates.length} federal divisions (${entry.electorates
          .map((item) => `${item.name} ${item.share}%`)
          .join(", ")}).`,
      );
    }
    if (entry.states.length > 1) {
      notes.push(
        `This postcode crosses a state boundary (${states}), so senators from every covering state are listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: electorates[0],
        areas: [{ label: "State or territory", value: states }],
        districts: entry.electorates.map((item) => ({
          label: "Federal division",
          value: `${item.name} (${item.share}%)`,
        })),
      },
      groups: buildGroups(LEVELS, {
        house: houseForElectorates(electorates),
        senate: senatorsForStates(entry.states),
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
