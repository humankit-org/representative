import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import {
  lookupPostcode,
  POSTCODE_SOURCE,
  POSTCODES,
  PROVINCE_LABELS,
} from "./geography";
import {
  MEMBER_SOURCE,
  membersForDistrict,
  proportionalMembers,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "assembly",
    label: "National Assembly",
    blurb:
      "The 254 single-member constituencies. A postcode resolves to its city or district, so every constituency member for that district is listed.",
  },
  {
    id: "proportional",
    label: "Proportional representation",
    blurb:
      "The 46 proportional seats. Every current proportional member is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and the Prime Minister.",
  },
];

export const kr: CountryModule = {
  ...COUNTRY_META.kr,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input
      .trim()
      .replace(/^KR[-\s]?/i, "")
      .replace(/\s+/g, "")
      .replace(/-/g, "");
    return /^\d{5}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const digits = q.replace(/\D/g, "");

    const prefixMatches: Suggestion[] = [];
    const contains: Suggestion[] = [];
    const seen = new Set<string>();

    for (const [prefix, entry] of Object.entries(POSTCODES.prefixes)) {
      const provinceLabel = PROVINCE_LABELS[entry.province] ?? entry.province;
      const locality = entry.localities[0] ?? entry.district ?? provinceLabel;
      const suggestion = {
        postcode: entry.sample,
        label: `${entry.sample} · ${localitiesLabel(entry, provinceLabel)}`,
        detail: provinceLabel,
      };
      if (digits.length >= 2 && prefix.startsWith(digits)) {
        prefixMatches.push(suggestion);
        seen.add(suggestion.postcode);
      } else if (
        provinceLabel.toLowerCase().includes(q) ||
        entry.district.includes(q) ||
        entry.localities.some((name) => name.toLowerCase().includes(q))
      ) {
        contains.push({ ...suggestion, label: `${entry.sample} · ${locality}` });
        seen.add(suggestion.postcode);
      }
    }

    for (const [code, entry] of Object.entries(POSTCODES.exceptions)) {
      if (seen.has(code)) continue;
      if (!entry.district.includes(q) && !entry.locality.toLowerCase().includes(q)) continue;
      contains.push({
        postcode: code,
        label: `${code} · ${entry.locality}`,
        detail: PROVINCE_LABELS[entry.province] ?? entry.province,
      });
      if (contains.length >= limit) break;
    }

    return [...prefixMatches, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const officials = membersForDistrict(entry.province, entry.district);
    const constituencies = [
      ...new Set(
        officials
          .map((official) => official.constituency)
          .filter((value): value is string => Boolean(value)),
      ),
    ];
    const provinceLabel = PROVINCE_LABELS[entry.province] ?? entry.province;

    return {
      geography: {
        postcode: this.normalizePostcode(postcode) ?? postcode,
        locality: entry.locality,
        areas: [
          { label: "Province", value: provinceLabel },
          { label: "District", value: entry.district || provinceLabel },
        ],
        districts: constituencies.map((constituency) => ({
          label: "Constituency",
          value: constituency,
        })),
      },
      groups: buildGroups(LEVELS, {
        assembly: officials,
        proportional: proportionalMembers(),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its city or district; every constituency member for that district is listed. Where a city is split into several constituencies without district names (for example Suwon), all members for the city are listed.",
          "The National Assembly has 300 seats (254 district, 46 proportional); 299 members were sitting at snapshot time, with 1 district vacancy.",
          "The 2026 Gwangju–Jeonnam integration is reflected; both former provinces map to the integrated city used in the constituency names.",
          "Provincial governors, metropolitan mayors and local councils are not included.",
          "The cabinet is not listed; only the President and Prime Minister are shown.",
        ],
      },
    };
  },
};

function localitiesLabel(
  entry: { district: string; localities: string[] },
  provinceLabel: string,
) {
  const locality = entry.localities[0];
  const district = entry.district || provinceLabel;
  return locality && locality !== district ? `${locality} · ${district}` : district;
}
