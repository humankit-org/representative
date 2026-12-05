import type { CountryModule } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { danishMeps } from "@/countries/eu";
import { findKommune, KOMMUNE_SOURCE, lookupPostcode, POSTCODE_SOURCE } from "./geography";
import { MAYOR_SOURCE, mayorFor } from "./officials/municipal";
import {
  currentMinisters,
  FOLKETING_NOTE,
  FOLKETING_SOURCE,
  membersForStorkreds,
} from "./officials/national";

export const dk: CountryModule = {
  code: "dk",
  label: "Denmark",
  postcodePlaceholder: "Postcode, e.g. 2100",
  postcodeHint: "Danish postcodes are four digits, for example 2100 or 8000.",
  examples: ["2100", "8000", "5000", "9000"],

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{4}$/.test(trimmed)) return trimmed;

    // Tolerate "DK-2100" and "2100 København Ø".
    const match = trimmed.match(/(?:^|\D)(\d{4})(?:\D|$)/);
    return match ? match[1] : null;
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
      groups: buildGroups({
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
          "European Parliament term list",
        ],
        notes: [
          FOLKETING_NOTE,
          "Denmark has 179 seats. When a member becomes a minister a substitute takes the seat, so a storkreds list can include both.",
        ],
      },
    };
  },
};
