import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import { membersForCantons, MEMBER_SOURCE } from "./officials/national";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "National Council",
    blurb:
      "The 200 members elected by proportional representation in the 26 cantons. A canton is a multi-member constituency, so every member elected there is listed.",
  },
  {
    id: "states",
    label: "Council of States",
    blurb:
      "Two members per canton, one for each half-canton. They are elected by the canton, so every member for your canton is listed.",
  },
  {
    id: "government",
    label: "Federal Council",
    blurb:
      "Switzerland's seven-member collegial government, the annually rotating President, and the Federal Chancellor.",
  },
];

const CANTON_NAMES: Record<string, string> = {
  AG: "Aargau",
  AI: "Appenzell Innerrhoden",
  AR: "Appenzell Ausserrhoden",
  BE: "Bern",
  BL: "Basel-Landschaft",
  BS: "Basel-Stadt",
  FR: "Fribourg",
  GE: "Geneva",
  GL: "Glarus",
  GR: "Graubünden",
  JU: "Jura",
  LU: "Lucerne",
  NE: "Neuchâtel",
  NW: "Nidwalden",
  OW: "Obwalden",
  SG: "St. Gallen",
  SH: "Schaffhausen",
  SO: "Solothurn",
  SZ: "Schwyz",
  TG: "Thurgau",
  TI: "Ticino",
  UR: "Uri",
  VD: "Vaud",
  VS: "Valais",
  ZG: "Zug",
  ZH: "Zurich",
};

function cantonLabel(codes: string[]): string {
  return codes.map((code) => CANTON_NAMES[code] ?? code).join(", ");
}

function municipalityLabel(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}

export const ch: CountryModule = {
  ...COUNTRY_META.ch,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.toUpperCase().trim().replace(/\s+/g, "").replace(/^CH-?/, "");
    return /^\d{4}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const municipalities = [...new Set(entry.places.map((place) => place.municipality))];
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: municipalityLabel(municipalities),
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.locality.toLowerCase().includes(q) ||
        municipalities.some((municipality) => municipality.toLowerCase().includes(q))
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const cantons = cantonLabel(entry.cantons);
    const municipalities = [...new Set(entry.places.map((place) => place.municipality))];
    const national = membersForCantons("national", entry.cantons);
    const states = membersForCantons("states", entry.cantons);

    const notes = [
      "Postcodes come from swisstopo's official locality and postcode register, supplemented by GeoNames for PO-box and large-account codes that the official register does not list.",
      "National Council and Council of States members are elected per canton. The canton is a multi-member constituency, so this lists every member elected there, not a single district member.",
      "Cantonal parliaments, cantonal governments and municipal councils are not included; Switzerland has no national machine-readable roster for those tiers.",
      "The government snapshot is 7 December 2026. Guy Parmelin has resigned; the Federal Assembly elects his successor on 9 December 2026, so the Federal Council panel must be refreshed after that date.",
    ];
    if (entry.cantons.length > 1) {
      notes.push(
        `This postcode crosses a cantonal boundary (${cantons}), so members from every covering canton are listed.`,
      );
    }
    if (entry.places.length > 1) {
      notes.push(
        `This postcode covers more than one municipality (${municipalityLabel(municipalities)}); the municipality is shown as geography.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [
          { label: "Municipality", value: municipalityLabel(municipalities) },
          { label: "Canton", value: cantons },
        ],
        districts: [{ label: "Cantonal constituency", value: cantons }],
      },
      groups: buildGroups(LEVELS, {
        national,
        states,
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
