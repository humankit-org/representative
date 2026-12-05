import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { italianMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode } from "./geography";
import { mayorFor } from "./officials/mayors";
import { deputiesForRegion } from "./officials/deputies";
import { senatorsForRegion } from "./officials/senators";
import { EXECUTIVE_SOURCE, president, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "local",
    label: "Your municipality",
    blurb: "The mayor of your comune, where Wikidata has a match.",
  },
  {
    id: "national",
    label: "Chamber of Deputies",
    blurb:
      "Italy's Camera is elected in multi-member circoscrizioni. A CAP resolves to a comune, so every deputy elected in your region is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb: "Senators elected in your region.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The President of the Republic and the Prime Minister.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Italy elects 76 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

function uniqueById(list: Official[]): Official[] {
  const byId = new Map<string, Official>();
  for (const official of list) byId.set(official.id, official);
  return [...byId.values()];
}

export const it: CountryModule = {
  ...COUNTRY_META.it,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{5}$/.test(trimmed)) return trimmed;

    // Tolerate "I-00184" and "00184 Roma".
    const match = trimmed.match(/(?:^|\D)(\d{5})(?:\D|$)/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim();
    if (q.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [postcode, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!postcode.startsWith(q)) continue;
      const comune = entry.comuni[0];
      const detail = comune
        ? [comune.name, comune.province].filter(Boolean).join(" · ")
        : undefined;
      out.push({ postcode, label: postcode, detail });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const comuni = entry.comuni;
    const regions = [
      ...new Set(comuni.map((comune) => comune.region).filter((region): region is string => Boolean(region))),
    ];

    const mayors = uniqueById(
      comuni.map((comune) => mayorFor(comune)).filter((official): official is Official => Boolean(official)),
    );
    const deputies = uniqueById(regions.flatMap((region) => deputiesForRegion(region)));
    const senators = uniqueById(regions.flatMap((region) => senatorsForRegion(region)));
    const government = [president(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    const comuneNames = [...new Set(comuni.map((comune) => comune.name))];
    const provinceNames = [
      ...new Set(comuni.map((comune) => comune.province).filter(Boolean)),
    ];

    const notes = [
      "Italy's Camera is elected in multi-member circoscrizioni. A CAP resolves to a comune, so every deputy and senator elected in your region is listed.",
      "Mayors are a best-effort Wikidata match and may be missing for smaller comuni.",
      "Senate party labels come from the election list on the Wikipedia membership table.",
    ];

    return {
      geography: {
        postcode,
        locality: comuneNames.join(", "),
        areas: [
          {
            label: "Comune",
            value: comuneNames.join(", "),
            detail: comuni.map((comune) => comune.code).join(", "),
          },
          ...(provinceNames.length
            ? [{ label: "Provincia", value: provinceNames.join(", ") }]
            : []),
          { label: "Regione", value: regions.join(", ") },
        ],
        districts: [
          {
            label: "Circoscrizione",
            value: regions.join(", "),
            detail: `${deputies.length} deputies · ${senators.length} senators`,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        local: mayors,
        national: deputies,
        senate: senators,
        government,
        supranational: italianMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "Camera dei Deputati (XIX legislature, linked data)",
          "it.wikipedia.org — Senate membership",
          EXECUTIVE_SOURCE.source,
          "European Parliament term list",
        ],
        notes,
      },
    };
  },
};
