import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { countyMayorFor, mayorFor, MAYOR_SOURCE } from "./officials/municipal";
import { membersForConstituency, STORTING_SOURCE } from "./officials/national";
import { EXECUTIVE_SOURCE, governmentOfficials } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "local",
    label: "Your municipality",
    blurb: "The mayor of your kommune, elected by the municipal council.",
  },
  {
    id: "county",
    label: "Your county",
    blurb:
      "The county mayor, elected by the county council. Counties run upper secondary schools, dental care, public transport and roads.",
  },
  {
    id: "national",
    label: "The Storting",
    blurb:
      "Norway's 19 constituencies are multi-member. These are the members elected for your constituency; substitutes sit while ministers are on leave.",
  },
  {
    id: "government",
    label: "The government",
    blurb: "The King and the ministers appointed from the parties in government.",
  },
];

export const no: CountryModule = {
  ...COUNTRY_META.no,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.toUpperCase().trim().replace(/\s+/g, "");
    const match = compact.match(/^(?:NO-?)?(\d{4})$/);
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
        detail:
          entry.municipality === entry.city
            ? entry.county
            : `${entry.municipality}, ${entry.county}`,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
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

    const mayor = mayorFor(entry.municipalityCode);
    const isOslo = entry.municipalityCode === "0301";
    // Oslo is both a municipality and a county; its mayor also leads the
    // county, so the same person is not shown twice.
    const countyMayor = isOslo ? null : countyMayorFor(entry.county);
    const members = membersForConstituency(entry.constituency);

    const notes = [
      "Postcodes come from Bring's postnummerregister and map to the municipality that serves the code.",
      "Mayors are elected indirectly by the municipal council; county mayors are elected by the county council.",
      "The Storting's 19 constituencies follow the pre-2020 counties, so a municipality can sit in a different constituency than its current county (for example Hamar is in Hedmark, not Innlandet).",
      "The Storting snapshot is the 2025–2029 term; substitutes are included while ministers are on leave from their seats.",
      "Municipal and county councils are not listed member by member; only the mayor and county mayor are shown.",
      "Norway is not a member of the European Union, so there is no European Parliament tier.",
    ];
    if (isOslo) {
      notes.push(
        "Oslo is both a municipality and a county, so its mayor also serves as county mayor; the county panel is not repeated.",
      );
    }
    if (!entry.constituency) {
      notes.push(
        "Svalbard and Jan Mayen voters are registered in the constituency where they last lived, so no local or Storting representatives are shown for these postcodes.",
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.city,
        areas: entry.constituency
          ? [
              {
                label: "Municipality",
                value: entry.municipality,
                detail: entry.municipalityCode,
              },
              { label: "County", value: entry.county },
            ]
          : [{ label: "Territory", value: entry.municipality }],
        districts: entry.constituency
          ? [{ label: "Storting constituency", value: entry.constituency }]
          : [],
      },
      groups: buildGroups(LEVELS, {
        local: mayor ? [mayor] : [],
        county: countyMayor ? [countyMayor] : [],
        national: members,
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [
          POSTCODE_SOURCE.source,
          MAYOR_SOURCE.source,
          STORTING_SOURCE.source,
          EXECUTIVE_SOURCE.source,
        ],
        notes,
      },
    };
  },
};
