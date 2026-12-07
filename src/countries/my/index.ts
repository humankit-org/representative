import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { membersForState, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "dewan-rakyat",
    label: "Dewan Rakyat",
    blurb:
      "The 222-member House of Representatives, elected one member per federal constituency. Every MP returned for your state is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The Yang di-Pertuan Agong, Prime Minister and two Deputy Prime Ministers.",
  },
];

export const my: CountryModule = {
  ...COUNTRY_META.my,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^MY-?/i, "");
    return /^\d{5}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const city = entry.cities[0] ?? entry.state;
      const suggestion = {
        postcode,
        label: `${postcode} · ${city}`,
        detail: entry.state,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.cities.some((name) => name.toLowerCase().includes(q)) ||
        entry.state.toLowerCase().includes(q)
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const notes = [
      "A postcode resolves to its state; every Dewan Rakyat member returned for the state is listed.",
      "The 15th Parliament has 222 elected members; vacant seats are omitted.",
      "The Dewan Negara is not included: its 70 members are a mix of appointed senators and state-assembly delegates, and its official roster was unavailable.",
      "State legislative assemblies, state governments and local councils are not included.",
      "The cabinet is not listed; only the King, Prime Minister and two Deputy Prime Ministers are shown.",
    ];
    if (entry.cities.length > 1) {
      notes.push(
        `This postcode covers more than one city (${entry.cities.join(", ")}).`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.cities[0] ?? entry.state,
        areas: [{ label: "State or federal territory", value: entry.state }],
        districts: [{ label: "Federal constituency", value: `${entry.state} (state-wide)` }],
      },
      groups: buildGroups(LEVELS, {
        "dewan-rakyat": membersForState(entry.state),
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
