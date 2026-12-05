import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { frenchMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode, titleCase } from "./geography";
import { mayorFor } from "./officials/mayors";
import { deputyFor } from "./officials/deputies";
import { senatorsFor } from "./officials/senators";
import { EXECUTIVE_SOURCE, president, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "local",
    label: "Your municipality",
    blurb:
      "The mayor of your commune, from the Répertoire national des élus.",
  },
  {
    id: "national",
    label: "National Assembly",
    blurb:
      "Deputies elected in the circonscription(s) covering your commune. Where a postcode spans several seats, every covering deputy is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb: "Senators elected for your département.",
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
      "France elects 81 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

function uniqueById(list: Official[]): Official[] {
  const byId = new Map<string, Official>();
  for (const official of list) byId.set(official.id, official);
  return [...byId.values()];
}

export const fr: CountryModule = {
  ...COUNTRY_META.fr,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim();
    if (/^\d{5}$/.test(trimmed)) return trimmed;

    // Tolerate "F-75001" and "75001 Paris".
    const match = trimmed.match(/(?:^|\D)(\d{5})(?:\D|$)/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim();
    if (q.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [postcode, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!postcode.startsWith(q)) continue;
      const commune = entry.communes[0];
      const detail = commune
        ? [titleCase(commune.name), commune.department].filter(Boolean).join(" · ")
        : undefined;
      out.push({ postcode, label: postcode, detail });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const communes = entry.communes;
    const departments = [
      ...new Map(
        communes.map((commune) => [
          commune.departmentCode,
          { code: commune.departmentCode, name: commune.department },
        ]),
      ).values(),
    ];
    const circonscriptions = [
      ...new Map(
        communes
          .flatMap((commune) => commune.circonscriptions)
          .map((circo) => [circo.code, circo]),
      ).values(),
    ];

    const mayors = uniqueById(
      communes.map((commune) => mayorFor(commune.code)).filter((official): official is Official => Boolean(official)),
    );
    const deputies = uniqueById(
      circonscriptions
        .map((circo) => deputyFor(circo.code))
        .filter((official): official is Official => Boolean(official)),
    );
    const senators = uniqueById(departments.flatMap((dept) => senatorsFor(dept.code)));
    const government = [president(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    const multiSeat = circonscriptions.length > 1;
    const communeNames = [...new Set(communes.map((commune) => titleCase(commune.name)))];
    const regionNames = [
      ...new Set(communes.map((commune) => commune.region).filter(Boolean)),
    ];

    const notes = [
      "Mayors come from the Répertoire national des élus; deputies and senators from their chambers; the executive from Wikidata.",
    ];

    if (multiSeat) {
      notes.unshift(
        `This postcode spans ${circonscriptions.length} constituencies. A French postcode does not identify a single seat, so every covering deputy is listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: communeNames.join(", "),
        areas: [
          {
            label: "Commune",
            value: communeNames.join(", "),
            detail: communes.map((commune) => commune.code).join(", "),
          },
          {
            label: "Département",
            value: departments.map((dept) => dept.name).join(", "),
            detail: departments.map((dept) => dept.code).join(", "),
          },
          ...(regionNames.length
            ? [{ label: "Region", value: regionNames.join(", ") }]
            : []),
        ],
        districts: [
          {
            label: "Circonscription",
            value: multiSeat
              ? `${circonscriptions.length} seats cover this postcode`
              : `${circonscriptions[0]?.code ?? "—"} · ${circonscriptions[0]?.name ?? "unknown"}`,
            detail: multiSeat ? "all covering deputies are listed" : undefined,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        local: mayors,
        national: deputies,
        senate: senators,
        government,
        supranational: frenchMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "Assemblée nationale (17e législature)",
          "Sénat",
          "Répertoire national des élus",
          EXECUTIVE_SOURCE.source,
          "European Parliament term list",
        ],
        notes,
      },
    };
  },
};
