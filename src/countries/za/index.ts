import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, PROVINCE_NAMES } from "./geography";
import {
  membersForProvince,
  nationalListMembers,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national-assembly",
    label: "National Assembly",
    blurb:
      "The 400-member lower house. Regional-list members are attached to a province; every member returned for your province is listed.",
  },
  {
    id: "ncop",
    label: "National Council of Provinces",
    blurb:
      "The upper house. Six permanent delegates per province are listed; the 36 special delegates (premiers and provincial nominees) are not included.",
  },
  {
    id: "national-list",
    label: "National list",
    blurb:
      "National Assembly members elected from the national list rather than a provincial list. They represent the country at large.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President, Deputy President and Cabinet ministers.",
  },
];

function provinceLabel(provinces: string[]): string {
  return provinces.map((province) => PROVINCE_NAMES[province] ?? province).join(", ");
}

export const za: CountryModule = {
  ...COUNTRY_META.za,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^ZA-?/i, "");
    return /^\d{4}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const province = PROVINCE_NAMES[entry.province] ?? entry.province;
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: province,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.locality.toLowerCase().includes(q) ||
        province.toLowerCase().includes(q)
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const province = provinceLabel(entry.provinces);
    const notes = [
      "South Africa has a party-list system, not constituency MPs. Regional-list members are attached to a province; every regional member for your province and every NCOP delegate from it are listed.",
      "The National Assembly has 395 members on the current roll; five seats were vacant. National-list members are shown as an at-large panel.",
      "The NCOP has 54 permanent delegates (six per province) plus 36 special delegates. Only the permanent delegates are listed.",
      "A postcode is assigned to a province from its GeoNames centroid. Coastal and border codes use the nearest province, and unlisted codes fall back to their two-digit prefix.",
      "Municipal councils, mayors and provincial legislatures are not included.",
      "Deputy ministers are not listed; only the President, Deputy President and Cabinet ministers are shown.",
    ];
    if (!entry.exact) {
      notes.push(
        "The exact postcode was not in the GeoNames register; the province was inferred from its two-digit prefix.",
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
        districts: [{ label: "National Assembly list", value: `${province} regional list` }],
      },
      groups: buildGroups(LEVELS, {
        "national-assembly": membersForProvince("national-assembly", entry.provinces),
        ncop: membersForProvince("ncop", entry.provinces),
        "national-list": nationalListMembers(),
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
