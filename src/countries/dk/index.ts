import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { danishMeps } from "@/countries/eu";
import {
  findKommune,
  KOMMUNE_SOURCE,
  lookupPostcode,
  POSTCODE_SOURCE,
  POSTCODES,
} from "./geography";
import { MAYOR_SOURCE, mayorFor } from "./officials/municipal";
import {
  currentMinisters,
  FOLKETING_NOTE,
  FOLKETING_SOURCE,
  membersForStorkreds,
  PHOTO_SOURCE,
} from "./officials/national";

const LEVELS: Level[] = [
  {
    id: "local",
    label: "Your municipality",
    blurb: "Elected for your kommune.",
  },
  {
    id: "national",
    label: "The Folketing",
    blurb:
      "Elected in your storkreds. Denmark uses personal votes, so no single MP is yours alone — these are the ones your area can vote for.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "Ministers appointed from the parties in government.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Denmark elects 15 MEPs nationally. Every one of them represents you, regardless of where you live.",
  },
];

export const dk: CountryModule = {
  ...COUNTRY_META.dk,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{4}$/.test(trimmed)) return trimmed;

    // Tolerate "DK-2100" and "2100 København Ø".
    const match = trimmed.match(/(?:^|\D)(\d{4})(?:\D|$)/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.city}`,
        detail: entry.kommune,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (entry.city.toLowerCase().includes(q)) contains.push(suggestion);
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const kommune = findKommune(entry.kommune);
    const mayor = mayorFor(entry.kommune);
    const storkreds = kommune?.storkreds ?? null;

    return {
      geography: {
        postcode,
        locality: entry.city,
        areas: [
          { label: "Municipality", value: entry.kommune, detail: kommune?.code },
          { label: "Region", value: entry.region },
        ],
        districts: storkreds ? [{ label: "Storkreds", value: storkreds }] : [],
      },
      groups: buildGroups(LEVELS, {
        local: mayor ? [mayor] : [],
        national: membersForStorkreds(storkreds ?? undefined),
        government: currentMinisters(),
        supranational: danishMeps(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [
          POSTCODE_SOURCE.source,
          KOMMUNE_SOURCE.source,
          MAYOR_SOURCE.source,
          FOLKETING_SOURCE.source,
          PHOTO_SOURCE.source,
          "European Parliament term list",
        ],
        notes: [
          FOLKETING_NOTE,
          "Denmark has 179 seats. When a member becomes a minister a substitute takes the seat, so a storkreds list can include both.",
          `Member photos: ${PHOTO_SOURCE.count} of 194 use a Wikidata/Wikipedia fallback because ft.dk blocks hotlinking; the rest show initials.`,
        ],
      },
    };
  },
};
