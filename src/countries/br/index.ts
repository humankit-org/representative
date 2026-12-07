import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, STATE_NAMES } from "./geography";
import { membersForState, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "deputies",
    label: "Chamber of Deputies",
    blurb:
      "The 513-member lower house. Deputies are elected by state; every deputy returned for your state is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "The 81-member upper house, with three senators per state and the Federal District. Every senator for your state is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and Vice President of Brazil.",
  },
];

function stateLabel(states: string[]): string {
  return states.map((state) => STATE_NAMES[state] ?? state).join(", ");
}

export const br: CountryModule = {
  ...COUNTRY_META.br,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^BR-?/i, "").replace("-", "");
    if (!/^\d{8}$/.test(compact)) return null;
    return `${compact.slice(0, 5)}-${compact.slice(5)}`;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const shown = `${postcode.slice(0, 5)}-${postcode.slice(5)}`;
      const states = entry.states.map((state) => STATE_NAMES[state] ?? state);
      const suggestion = {
        postcode: shown,
        label: `${shown} · ${entry.locality}`,
        detail: stateLabel(entry.states),
      };
      if (postcode.startsWith(q.replace("-", ""))) prefix.push(suggestion);
      else if (
        entry.localities.some((locality) => locality.toLowerCase().includes(q)) ||
        states.some((state) => state.toLowerCase().includes(q))
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const code = postcode.replace("-", "");
    const entry = lookupPostcode(code);
    if (!entry) return null;

    const state = stateLabel(entry.states);
    const notes = [
      "A CEP resolves to its state, not to a federal electoral district. Every deputy and senator returned for the state is listed.",
      "The Chamber of Deputies has 513 members elected by state; the Senate has three senators per state and the Federal District.",
      "GeoNames carries 5,525 general CEPs, not the full address-level register. A code not in the register is resolved to the most common state for its two-digit prefix.",
      "State legislative assemblies, governors and municipal governments are not included.",
      "The Council of Ministers is not listed; only the President and Vice President are shown.",
    ];
    if (!entry.exact) {
      notes.push(
        "This exact CEP was not in the GeoNames register; the state was inferred from its two-digit prefix.",
      );
    }
    if (entry.states.length > 1) {
      notes.push(
        `This CEP crosses a state boundary (${state}), so members from every covering state are listed.`,
      );
    }

    return {
      geography: {
        postcode: `${code.slice(0, 5)}-${code.slice(5)}`,
        locality: entry.locality,
        areas: [{ label: "State", value: state }],
        districts: [{ label: "Federal constituency", value: `${state} (state-wide)` }],
      },
      groups: buildGroups(LEVELS, {
        deputies: membersForState("deputies", entry.states),
        senate: membersForState("senate", entry.states),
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
