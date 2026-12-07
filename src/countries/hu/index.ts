import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import {
  districtMembersForCounty,
  MEMBER_SOURCE,
  nationalListMembers,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "assembly",
    label: "National Assembly",
    blurb:
      "The 106 single-member districts. A postcode resolves to its county, so every district member for the county is listed; the postcode does not identify the district.",
  },
  {
    id: "national-list",
    label: "National list",
    blurb: "The 93 national-list seats. Every national-list member is listed.",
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
    .replace(/ő/g, "o")
    .replace(/ű/g, "u")
    .toLowerCase();
}

export const hu: CountryModule = {
  ...COUNTRY_META.hu,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input
      .trim()
      .replace(/^HU[-\s]?/i, "")
      .replace(/^H[-\s]/i, "")
      .replace(/\s+/g, "")
      .replace(/-/g, "");
    return /^\d{4}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const digits = q.replace(/\D/g, "");
    const folded = fold(q);

    const prefixMatches: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [code, entry] of Object.entries(POSTCODES.postcodes)) {
      const suggestion = {
        postcode: code,
        label: `${code} · ${entry.settlement}`,
        detail: entry.county,
      };
      if (digits.length >= 2 && code.startsWith(digits)) {
        prefixMatches.push(suggestion);
      } else if (
        folded.length >= 2 &&
        (fold(entry.settlement).includes(folded) || fold(entry.county).includes(folded))
      ) {
        contains.push(suggestion);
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
        locality: entry.settlement,
        areas: [{ label: "County", value: entry.county }],
        districts: [
          {
            label: "Single-member districts",
            value: `${entry.county} (county-wide)`,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        assembly: districtMembersForCounty(entry.countyKey),
        "national-list": nationalListMembers(),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its settlement and county. It does not identify the single-member district, so every district member for the county is listed.",
          "The 199-seat National Assembly has 106 single-member districts and 93 national-list seats; every national-list member is listed.",
          "The 2026 election was held on 12 April and the new Assembly was constituted on 9 May 2026.",
          "Local governments, county assemblies and the European Parliament delegation are not included.",
          "The cabinet is not listed; only the President and Prime Minister are shown.",
        ],
      },
    };
  },
};
