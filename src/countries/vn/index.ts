import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { MEMBER_SOURCE, membersForProvince } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "assembly",
    label: "National Assembly",
    blurb:
      "The 500-seat unicameral parliament. The 16th Assembly was elected on 15 March 2026 from 182 multi-member constituencies; every deputy elected for your province is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and the Prime Minister.",
  },
];

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export const vn: CountryModule = {
  ...COUNTRY_META.vn,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input
      .trim()
      .replace(/^VN[-\s]?/i, "")
      .replace(/\s+/g, "")
      .replace(/-/g, "");
    return /^\d{5}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const digits = q.replace(/\D/g, "");
    const folded = fold(q);

    const prefixMatches: Suggestion[] = [];
    const contains: Suggestion[] = [];
    const seen = new Set<string>();

    for (const [code, entry] of Object.entries(POSTCODES.postcodes)) {
      const suggestion = {
        postcode: code,
        label: `${code} · ${entry.wardEn || entry.ward}`,
        detail: entry.provinceEn,
      };
      if (digits.length >= 2 && code.startsWith(digits)) {
        prefixMatches.push(suggestion);
        seen.add(code);
      } else if (
        folded.length >= 2 &&
        (fold(entry.provinceEn).includes(folded) ||
          fold(entry.province).includes(folded) ||
          fold(entry.wardEn).includes(folded) ||
          fold(entry.ward).includes(folded))
      ) {
        contains.push(suggestion);
        seen.add(code);
      }
    }

    return [...prefixMatches, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    return {
      geography: {
        postcode: this.normalizePostcode(postcode) ?? postcode,
        locality: entry.wardEn || entry.ward,
        areas: [
          { label: "Province", value: entry.provinceEn },
          { label: "Commune/ward", value: entry.wardEn || entry.ward },
        ],
        districts: [
          {
            label: "National Assembly constituency",
            value: `${entry.provinceEn} (province-wide)`,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        assembly: membersForProvince(entry.province),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its commune/ward and province; every National Assembly deputy elected for the province is listed.",
          "The 16th National Assembly has 500 deputies elected on 15 March 2026 for the 2026–2031 term, from 182 multi-member constituencies in 34 provinces and cities.",
          "The official roster does not list party affiliation; the election result was 482 Communist Party deputies and 18 independents.",
          "Provincial and commune People's Councils are not included.",
          "The cabinet is not listed; only the President and Prime Minister are shown.",
          "Postal codes follow the 2025 administrative reform, which abolished districts and merged provinces.",
        ],
      },
    };
  },
};
