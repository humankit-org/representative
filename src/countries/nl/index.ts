import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { dutchMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode, pc4Of } from "./geography";
import { allMembers } from "./officials/tweede-kamer";
import { EXECUTIVE_SOURCE, monarch, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "Tweede Kamer",
    blurb:
      "All 150 members are elected from one national constituency, so every member represents the whole country.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The King and the Prime Minister.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "The Netherlands elects 31 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

export const nl: CountryModule = {
  ...COUNTRY_META.nl,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.toUpperCase().trim().replace(/\s+/g, "");

    // Full postcode, e.g. 1012 AB.
    const full = compact.match(/^(\d{4})([A-Z]{2})$/);
    if (full) return `${full[1]} ${full[2]}`;

    // PC4 on its own, e.g. 1012.
    if (/^\d{4}$/.test(compact)) return compact;

    return null;
  },

  suggest(query, limit = 8) {
    const digits = query.trim().replace(/\D/g, "");
    if (digits.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [pc4, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!pc4.startsWith(digits)) continue;
      out.push({
        postcode: pc4,
        label: `${pc4} · ${entry.municipality}`,
        detail: entry.province,
      });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const pc4 = pc4Of(postcode);
    const entry = lookupPostcode(pc4);
    if (!entry) return null;

    const members = allMembers();
    const government = [monarch(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    return {
      geography: {
        postcode,
        locality: entry.municipality,
        areas: [{ label: "Postcode", value: pc4, detail: "PC4" }],
        districts: [
          {
            label: "Municipality",
            value: entry.municipality,
            detail: entry.municipalityCode,
          },
          { label: "Province", value: entry.province },
        ],
      },
      groups: buildGroups(LEVELS, {
        national: members,
        government,
        supranational: dutchMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "Tweede Kamer Open Data (OData)",
          EXECUTIVE_SOURCE.source,
          "European Parliament term list (Wikipedia)",
        ],
        notes: [
          "The Tweede Kamer is elected from one national constituency; all 150 members represent the whole country.",
          "Postcodes are resolved at PC4 level (the four digits); the two letters are ignored.",
          "A few PC4 areas span municipalities; the municipality with the most addresses is shown.",
          "Municipal and provincial councils, and appointed mayors, are not included.",
        ],
      },
    };
  },
};
