import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { membersForDistrict, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "assembly",
    label: "Assembly of the Republic",
    blurb:
      "The 230-member unicameral parliament. Members are elected by district and by the two autonomous regions; every member returned for your district is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and the Prime Minister.",
  },
];

export const pt: CountryModule = {
  ...COUNTRY_META.pt,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^PT-?/i, "").replace(/-/g, "");
    if (/^\d{4}$/.test(compact)) return compact;
    if (/^\d{7}$/.test(compact)) return `${compact.slice(0, 4)}-${compact.slice(4)}`;
    return null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [code, entry] of Object.entries(POSTCODES.postcodes)) {
      const locality = entry.localities[0] ?? entry.district;
      const suggestion = {
        postcode: code,
        label: `${code} · ${locality}`,
        detail: entry.district,
      };
      if (code.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.localities.some((name) => name.toLowerCase().includes(q)) ||
        entry.district.toLowerCase().includes(q)
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    return {
      geography: {
        postcode: this.normalizePostcode(postcode) ?? postcode,
        locality: entry.localities[0] ?? entry.district,
        areas: [{ label: "District", value: entry.district }],
        districts: [{ label: "Assembly constituency", value: entry.district }],
      },
      groups: buildGroups(LEVELS, {
        assembly: membersForDistrict(entry.district),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its district by the first four digits; every Assembly member returned for that district is listed.",
          "The Assembly has 230 members, elected by 20 districts, the Azores and Madeira, and two emigrant constituencies.",
          "Municipal councils, mayors and the autonomous regional legislatures are not included.",
          "The cabinet is not listed; only the President and Prime Minister are shown.",
        ],
      },
    };
  },
};
