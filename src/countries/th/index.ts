import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, provinceName } from "./geography";
import {
  constituencyMembers,
  partyListMembers,
  senators,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "house",
    label: "House of Representatives",
    blurb:
      "The 400 constituency members. A postcode resolves to its province, so every constituency member returned for your province is listed.",
  },
  {
    id: "party-list",
    label: "Party list",
    blurb:
      "The 100 party-list members elected from national lists. They represent the country at large.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "The 200 non-partisan senators, selected from 20 occupational groups. Every senator represents the country at large.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The King and the Prime Minister.",
  },
];

export const th: CountryModule = {
  ...COUNTRY_META.th,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^TH-?/i, "");
    return /^\d{5}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const name = provinceName(entry.province);
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: name,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.locality.toLowerCase().includes(q) ||
        name.toLowerCase().includes(q)
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const province = provinceName(entry.provinces[0]);
    const notes = [
      "A postcode resolves to its province, not to a parliamentary constituency. Every constituency member returned for the province is listed.",
      "The House has 499 sitting members: 399 constituency members (one seat vacant) and 100 party-list members. Party-list members are shown as an at-large panel.",
      "The Senate has 200 non-partisan members selected from 20 occupational groups; they are shown as an at-large panel.",
      "The exact postcode supplies the locality when GeoNames has it; otherwise the province is derived from the two-digit prefix.",
      "Provincial administrative organisations, provincial councils and municipal governments are not included.",
      "The Council of Ministers is not listed; only the King and the Prime Minister are shown.",
    ];
    if (!entry.exact) {
      notes.push(
        "This exact postcode was not in the GeoNames register; the province was inferred from its two-digit prefix.",
      );
    }
    if (entry.provinces.length > 1) {
      notes.push(
        `This postcode crosses a provincial boundary (${province}), so members from every covering province are listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [{ label: "Province", value: province }],
        districts: [{ label: "Constituency", value: `${province} (province-wide)` }],
      },
      groups: buildGroups(LEVELS, {
        house: constituencyMembers(entry.provinces),
        "party-list": partyListMembers(),
        senate: senators(),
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
