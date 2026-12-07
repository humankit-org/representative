import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import {
  CITY_LABELS,
  lookupPostcode,
  POSTCODE_SOURCE,
  POSTCODES,
} from "./geography";
import {
  districtMembersForCities,
  indigenousMembers,
  MEMBER_SOURCE,
  nationalMembers,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "legislative",
    label: "Legislative Yuan",
    blurb:
      "The 73 single-member districts. A postcode resolves to its district and city/county, so every district member for the city/county is listed; the postcode does not identify the numbered constituency.",
  },
  {
    id: "proportional",
    label: "National proportional representation",
    blurb:
      "The 34 national proportional seats. Every national proportional member is listed.",
  },
  {
    id: "indigenous",
    label: "Indigenous seats",
    blurb:
      "The six indigenous seats are elected nationwide by indigenous voters and are shown for every postcode.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The President and the Premier.",
  },
];

const CITY_ALIASES: Record<string, string> = Object.fromEntries(
  Object.entries(CITY_LABELS).map(([city, label]) => [label.toLowerCase(), city]),
);

export const tw: CountryModule = {
  ...COUNTRY_META.tw,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input
      .trim()
      .replace(/^TW[-\s]?/i, "")
      .replace(/\s+/g, "")
      .replace(/-/g, "");
    if (!/^\d+$/.test(compact)) return null;
    if (compact.length === 3) return compact;
    if (compact.length === 5 || compact.length === 6) return compact.slice(0, 3);
    return null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const digits = q.replace(/\D/g, "");
    const aliasCity = CITY_ALIASES[q];

    const prefixMatches: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [code, entry] of Object.entries(POSTCODES.postcodes)) {
      const first = entry.places[0];
      const cityLabel = CITY_LABELS[first.city] ?? first.city;
      const suggestion = {
        postcode: code,
        label: `${code} · ${first.district}`,
        detail: cityLabel,
      };
      if (digits.length >= 2 && code.startsWith(digits)) {
        prefixMatches.push(suggestion);
      } else if (
        (aliasCity && entry.places.some((place) => place.city === aliasCity)) ||
        cityLabel.toLowerCase().includes(q) ||
        first.city.includes(q) ||
        entry.places.some((place) => place.district.includes(q))
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefixMatches, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const cities = [...new Set(entry.places.map((place) => place.city))];
    const cityLabels = cities.map((city) => CITY_LABELS[city] ?? city);

    return {
      geography: {
        postcode: this.normalizePostcode(postcode) ?? postcode,
        locality: entry.places.map((place) => place.district).join("、"),
        areas: cityLabels.map((label) => ({ label: "City/County", value: label })),
        districts: entry.places.map((place) => ({
          label: "District",
          value: place.district,
        })),
      },
      groups: buildGroups(LEVELS, {
        legislative: districtMembersForCities(cities),
        proportional: nationalMembers(),
        indigenous: indigenousMembers(),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its district and city/county; every Legislative Yuan district member for the city/county is listed.",
          "The 11th Legislative Yuan has 113 seats: 73 district, 34 national proportional and 6 indigenous. The term began on 1 February 2024.",
          "The six indigenous members are elected nationwide by indigenous voters and are shown for every postcode.",
          "City and county councils, mayors and magistrates are not included.",
          "The cabinet is not listed; only the President and Premier are shown.",
        ],
      },
    };
  },
};
