import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import {
  membersForProvince,
  reservedMembers,
  MEMBER_SOURCE,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national-assembly",
    label: "National Assembly",
    blurb:
      "The 336-seat lower house. A postcode resolves to its province, so every constituency member returned for your province is listed.",
  },
  {
    id: "reserved",
    label: "Reserved seats",
    blurb:
      "Ten National Assembly members elected from reserved seats without a provincial constituency. They represent the country at large.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "The 96-seat upper house, elected by provincial assemblies and the National Assembly. Every senator for your province is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and Prime Minister.",
  },
];

export const pk: CountryModule = {
  ...COUNTRY_META.pk,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^PK-?/i, "");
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
      "A postcode resolves to its province; every National Assembly and Senate member returned for the province is listed.",
      "The National Assembly has 336 seats (333 sitting) and the Senate 96 (95 sitting). Vacant seats are omitted.",
      "Ten National Assembly members hold reserved seats without a provincial constituency; they are shown as an at-large panel.",
      "Provincial assemblies, governors and local governments are not included.",
      "The cabinet is not listed; only the President and Prime Minister are shown.",
    ];

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [{ label: "Province", value: entry.province }],
        districts: [
          { label: "National Assembly constituency", value: `${entry.province} (province-wide)` },
        ],
      },
      groups: buildGroups(LEVELS, {
        "national-assembly": membersForProvince("national-assembly", entry.province),
        reserved: reservedMembers(),
        senate: membersForProvince("senate", entry.province),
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
