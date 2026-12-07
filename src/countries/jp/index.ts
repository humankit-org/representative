import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES } from "./geography";
import {
  BLOCS,
  councillorsForPrefecture,
  MEMBER_SOURCE,
  proportionalCouncillors,
  representativesForBloc,
  representativesForPrefecture,
} from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "representatives",
    label: "House of Representatives",
    blurb:
      "The 289 single-member districts. A postcode resolves to its prefecture, so every district member for the prefecture is listed; the postcode does not identify the district.",
  },
  {
    id: "representatives-proportional",
    label: "Representatives (proportional)",
    blurb:
      "The 176 proportional seats, elected from 11 regional blocs. The delegation for your prefecture's bloc is listed.",
  },
  {
    id: "councillors",
    label: "House of Councillors",
    blurb:
      "The 148 prefectural seats. Councillors serve six-year terms, so every current member for your prefecture is listed; Tottori–Shimane and Tokushima–Kochi share a district.",
  },
  {
    id: "councillors-proportional",
    label: "Councillors (proportional)",
    blurb:
      "The 100 national proportional seats. Every current proportional Councillor is listed.",
  },
  {
    id: "government",
    label: "The government",
    blurb:
      "The Prime Minister and the cabinet. The Emperor is not included.",
  },
];

export const jp: CountryModule = {
  ...COUNTRY_META.jp,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input
      .trim()
      .replace(/^〒/, "")
      .replace(/^JP[-\s]?/i, "")
      .replace(/\s+/g, "")
      .replace(/-/g, "");
    if (!/^\d{7}$/.test(compact)) return null;
    return `${compact.slice(0, 3)}-${compact.slice(3)}`;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const digits = q.replace(/\D/g, "");

    const prefixMatches: Suggestion[] = [];
    const contains: Suggestion[] = [];
    const seen = new Set<string>();

    for (const [prefix, entry] of Object.entries(POSTCODES.prefixes)) {
      const locality = entry.localities[0] ?? entry.prefecture;
      const suggestion = {
        postcode: entry.sample,
        label: `${entry.sample} · ${locality}`,
        detail: entry.prefecture,
      };
      if (digits.length >= 2 && prefix.startsWith(digits)) {
        prefixMatches.push(suggestion);
        seen.add(suggestion.postcode);
      } else if (
        entry.prefecture.toLowerCase().includes(q) ||
        entry.localities.some((name) => name.toLowerCase().includes(q))
      ) {
        contains.push(suggestion);
        seen.add(suggestion.postcode);
      }
    }

    for (const [code, entry] of Object.entries(POSTCODES.exceptions)) {
      if (seen.has(code)) continue;
      if (!entry.locality.toLowerCase().includes(q)) continue;
      contains.push({
        postcode: code,
        label: `${code} · ${entry.locality}`,
        detail: entry.prefecture,
      });
      if (contains.length >= limit) break;
    }

    return [...prefixMatches, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const bloc = BLOCS[entry.prefecture];
    if (!bloc) return null;

    return {
      geography: {
        postcode: this.normalizePostcode(postcode) ?? postcode,
        locality: entry.locality,
        areas: [{ label: "Prefecture", value: entry.prefecture }],
        districts: [
          { label: "Proportional bloc", value: bloc },
          { label: "Single-member districts", value: `${entry.prefecture} (prefecture-wide)` },
        ],
      },
      groups: buildGroups(LEVELS, {
        representatives: representativesForPrefecture(entry.prefecture),
        "representatives-proportional": representativesForBloc(bloc),
        councillors: councillorsForPrefecture(entry.prefecture),
        "councillors-proportional": proportionalCouncillors(),
        government: governmentOfficials(),
      }),
      meta: {
        generatedAt: POSTCODE_SOURCE.generatedAt,
        sources: [POSTCODE_SOURCE.source, MEMBER_SOURCE.source, EXECUTIVE_SOURCE.source],
        notes: [
          "A postcode resolves to its prefecture. It does not identify the single-member district, so every House of Representatives district member for the prefecture is listed.",
          "The House of Representatives has 465 seats (289 district, 176 proportional); 464 members were sitting at snapshot time, with 1 vacancy.",
          "The House of Councillors has 248 seats (148 district, 100 proportional); 246 members were sitting, with 2 vacancies. Tottori–Shimane and Tokushima–Kochi share a district.",
          "The Prime Minister and the 18 cabinet ministers are listed; the Emperor is not included.",
          "Chamber presidents sit outside their party caucuses and are shown as independents.",
          "Postcodes are matched by their first three digits; 27 prefixes that straddle a prefectural border fall back to the full postcode.",
        ],
      },
    };
  },
};
