import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupSector, sectorOf } from "./geography";
import { mpsForConstituency } from "./officials/commons";
import { EXECUTIVE_SOURCE, monarch, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "House of Commons",
    blurb:
      "Your MP, elected in a single-member constituency. A postcode maps to one constituency.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The monarch and the Prime Minister.",
  },
];

export const gb: CountryModule = {
  ...COUNTRY_META.gb,
  levels: LEVELS,

  normalizePostcode(input) {
    const upper = input.toUpperCase().trim().replace(/\s+/g, " ");
    const compact = upper.replace(/\s/g, "");

    // Full postcode, e.g. SW1A 1AA.
    const full = compact.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
    if (full) return `${full[1]} ${full[2]}`;

    // Sector, e.g. SW1A 1.
    const sector = upper.match(/^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d)$/);
    if (sector) return `${sector[1]} ${sector[2]}`;

    return null;
  },

  suggest(query, limit = 8) {
    const prefix = query.trim().toUpperCase().replace(/\s+/g, " ");
    if (prefix.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [sector, entry] of Object.entries(GEOGRAPHY.sectors)) {
      if (!sector.startsWith(prefix)) continue;
      out.push({ postcode: sector, label: sector, detail: entry.constituency });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const sector = sectorOf(postcode);
    const entry = lookupSector(sector);
    if (!entry) return null;

    const mps = mpsForConstituency(entry.constituency);
    const government = [monarch(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    return {
      geography: {
        postcode,
        locality: entry.constituency,
        areas: [{ label: "Postcode sector", value: sector }],
        districts: [{ label: "Constituency", value: entry.constituency }],
      },
      groups: buildGroups(LEVELS, {
        national: mps,
        government,
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "UK Parliament Members API",
          EXECUTIVE_SOURCE.source,
        ],
        notes: [
          "Great Britain only: Northern Ireland postcodes are not included.",
          "The UK has no EU tier.",
          "Local councils are not included: there is no national dataset of council leaders.",
        ],
      },
    };
  },
};
