import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { swedishMeps } from "@/countries/eu";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { membersForConstituency, RIKSDAG_NOTE, RIKSDAG_SOURCE } from "./officials/riksdag";
import { EXECUTIVE_SOURCE, governmentOfficials } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "The Riksdag",
    blurb:
      "Sweden's 29 constituencies are multi-member. These are the members elected for your constituency; substitutes sit while ministers are on leave.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The King, the Prime Minister and the ministers.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Sweden elects 21 MEPs nationally. Every sitting member represents you, regardless of where you live.",
  },
];

export const se: CountryModule = {
  ...COUNTRY_META.se,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.toUpperCase().trim().replace(/\s+/g, "").replace(/^SE-?/, "");
    const match = compact.match(/^(\d{3})(\d{2})$/);
    return match ? `${match[1]} ${match[2]}` : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const digits = q.replace(/\s+/g, "");
    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const shown = `${postcode.slice(0, 3)} ${postcode.slice(3)}`;
      const suggestion = {
        postcode: shown,
        label: `${shown} · ${entry.city}`,
        detail:
          entry.municipality === entry.city
            ? entry.county
            : `${entry.municipality}, ${entry.county}`,
      };
      if (postcode.startsWith(digits)) prefix.push(suggestion);
      else if (
        entry.city.toLowerCase().includes(q) ||
        entry.municipality.toLowerCase().includes(q)
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const members = membersForConstituency(entry.constituency);

    return {
      geography: {
        postcode,
        locality: entry.city,
        areas: [
          {
            label: "Municipality",
            value: entry.municipality,
            detail: entry.municipalityCode,
          },
          { label: "County", value: entry.county },
        ],
        districts: [{ label: "Riksdag constituency", value: entry.constituency }],
      },
      groups: buildGroups(LEVELS, {
        national: members,
        government: governmentOfficials(),
        supranational: swedishMeps(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [
          POSTCODE_SOURCE.source,
          RIKSDAG_SOURCE.source,
          EXECUTIVE_SOURCE.source,
          "Valmyndigheten — current MEP list",
          "European Parliament MEP list",
        ],
        notes: [
          "Postcodes come from GeoNames' Sweden postal-code snapshot (CC BY 4.0), because the official PostNord register is not open. The snapshot may include retired codes and omit some PO-box-only codes.",
          "Municipality assignment combines GeoNames' municipality code, a postort→municipality table, and mackan.eu's Lantmäteriet-boundary lookup by majority vote.",
          "Sweden's 29 Riksdag constituencies are multi-member; all members elected in your constituency are shown.",
          RIKSDAG_NOTE,
          "Municipal and regional officials are not included; the 2026–2030 local governments were still being formed at snapshot time. Municipality and county are shown as geography.",
          "The government is the Kristersson II cabinet, formed on 4 December 2026.",
          "The European Parliament panel shows the 20 sitting MEPs; Emma Ytterell resigned on 3 December 2026 and the Centre Party seat was in transition at snapshot time.",
        ],
      },
    };
  },
};
