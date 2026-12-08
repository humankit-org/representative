import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { spanishMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode } from "./geography";
import { mayorFor } from "./officials/mayors";
import { deputiesForProvince } from "./officials/deputies";
import { senatorsForProvince } from "./officials/senators";
import { EXECUTIVE_SOURCE, king, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "local",
    label: "Your municipality",
    blurb: "The mayor of your municipio, where Wikidata has a match.",
  },
  {
    id: "national",
    label: "Congress of Deputies",
    blurb:
      "Congress is elected by province. Every deputy elected in your province is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb:
      "The senators directly elected in your province. Senators appointed by the autonomous communities are not included.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The King and the President of the Government.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Spain elects 61 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

function uniqueById(list: Official[]): Official[] {
  const byId = new Map<string, Official>();
  for (const official of list) byId.set(official.id, official);
  return [...byId.values()];
}

export const es: CountryModule = {
  ...COUNTRY_META.es,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{5}$/.test(trimmed)) return trimmed;

    // Tolerate "E-28001" and "28001 Madrid".
    const match = trimmed.match(/(?:^|\D)(\d{5})(?:\D|$)/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim();
    if (q.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [postcode, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!postcode.startsWith(q)) continue;
      const municipio = entry.municipios[0];
      const detail = municipio ? `${municipio.name} · ${municipio.province}` : undefined;
      out.push({ postcode, label: postcode, detail });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const municipios = entry.municipios;
    const provinces = [
      ...new Map(
        municipios.map((municipio) => [
          municipio.provinceCode,
          { code: municipio.provinceCode, name: municipio.province },
        ]),
      ).values(),
    ];

    const mayors = uniqueById(
      municipios.map((municipio) => mayorFor(municipio)).filter((official): official is Official => Boolean(official)),
    );
    const deputies = uniqueById(provinces.flatMap((province) => deputiesForProvince(province.name)));
    const senators = uniqueById(provinces.flatMap((province) => senatorsForProvince(province.name)));
    const government = [king(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    const municipioNames = [...new Set(municipios.map((municipio) => municipio.name))];
    const provinceNames = provinces.map((province) => province.name);

    return {
      geography: {
        postcode,
        locality: municipioNames.join(", "),
        areas: [
          {
            label: "Municipio",
            value: municipioNames.join(", "),
            detail: municipios.map((municipio) => municipio.code).join(", "),
          },
          {
            label: "Provincia",
            value: provinceNames.join(", "),
            detail: provinces.map((province) => province.code).join(", "),
          },
        ],
        districts: [
          {
            label: "Circunscripción",
            value: provinceNames.join(", "),
            detail: `${deputies.length} deputies · ${senators.length} senators`,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        local: mayors,
        national: deputies,
        senate: senators,
        government,
        supranational: spanishMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        warning:
          "The XV legislature was dissolved on 6 October 2026. These are the outgoing Congress and Senate members; the new Cortes convene on 23 December 2026.",
        sources: [
          GEOGRAPHY_SOURCE.source,
          "Congreso de los Diputados (XV legislature)",
          "es.wikipedia.org - Senate membership",
          EXECUTIVE_SOURCE.source,
          "European Parliament term list",
        ],
        notes: [
          "Congress and Senate are elected by province; every deputy and directly elected senator for your province is listed.",
          "Mayors are a best-effort Wikidata match and may be missing for smaller municipios.",
          "Senators appointed by the autonomous communities are not included.",
        ],
      },
    };
  },
};
