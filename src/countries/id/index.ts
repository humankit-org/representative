import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { membersForProvince, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "dpr",
    label: "Dewan Perwakilan Rakyat",
    blurb:
      "The 580-seat House of Representatives. Members are elected from multi-member provincial constituencies; every DPR member returned for your province is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and Vice President of Indonesia.",
  },
];

export const id: CountryModule = {
  ...COUNTRY_META.id,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^ID-?/i, "");
    return /^\d{5}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: entry.province,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.locality.toLowerCase().includes(q) ||
        entry.province.toLowerCase().includes(q)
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
      "A postcode resolves to its province, not to a DPR electoral district. Every DPR member returned for the province is listed.",
      "The DPR has 580 seats; 573 members were sitting at snapshot time.",
      "The DPD (Regional Representative Council) is not included: no current machine-readable roster with province was available.",
      "Provincial governors, provincial councils and municipal governments are not included.",
      "The cabinet is not listed; only the President and Vice President are shown.",
      "GeoNames still uses the pre-2022 Papua boundaries, so the new Papuan provinces may not resolve to their own DPR delegations.",
    ];

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [{ label: "Province", value: entry.province }],
        districts: [
          { label: "DPR constituency", value: `${entry.province} (province-wide)` },
        ],
      },
      groups: buildGroups(LEVELS, {
        dpr: membersForProvince(entry.province),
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
