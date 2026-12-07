import type { CountryModule, Level, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { lookupPostcode, POSTCODE_SOURCE, POSTCODES, PROVINCE_NAMES } from "./geography";
import { membersForDelegation, MEMBER_SOURCE } from "./officials/members";
import { governmentOfficials, EXECUTIVE_SOURCE } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "npc",
    label: "National People's Congress",
    blurb:
      "The 14th NPC has 2,839 deputies, elected indirectly by provincial people's congresses. These are the deputies in your province's delegation.",
  },
  {
    id: "government",
    label: "The government",
    blurb:
      "The President, Vice President, Premier and the Chairman of the NPC Standing Committee.",
  },
];

function provinceLabel(states: string[]): string {
  return states.map((state) => PROVINCE_NAMES[state] ?? state).join(", ");
}

function districtLabel(names: string[]): string {
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}

export const cn: CountryModule = {
  ...COUNTRY_META.cn,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.trim().replace(/\s+/g, "").replace(/^CN-?/i, "");
    return /^\d{6}$/.test(compact) ? compact : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const prefix: Suggestion[] = [];
    const contains: Suggestion[] = [];

    for (const [postcode, entry] of Object.entries(POSTCODES.postcodes)) {
      const states = entry.states.map((state) => PROVINCE_NAMES[state] ?? state);
      const suggestion = {
        postcode,
        label: `${postcode} · ${entry.locality}`,
        detail: `${districtLabel(entry.districts)}, ${provinceLabel(entry.states)}`,
      };
      if (postcode.startsWith(q)) prefix.push(suggestion);
      else if (
        entry.localities.some((locality) => locality.toLowerCase().includes(q)) ||
        entry.districts.some((district) => district.toLowerCase().includes(q)) ||
        states.some((state) => state.toLowerCase().includes(q))
      ) {
        contains.push(suggestion);
      }
    }

    return [...prefix, ...contains].slice(0, limit);
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const provinces = provinceLabel(entry.states);
    const notes = [
      "NPC deputies are elected indirectly by provincial people's congresses, not directly by voters. A postcode resolves to its province, so the whole provincial delegation is listed.",
      "The 14th NPC had 2,839 sitting deputies in November 2026; this snapshot has 2,838, of which 2,548 are in the 31 mainland delegations.",
      "The Hong Kong, Macau, Taiwan and armed-forces delegations (290 deputies) are not included because they have no postal geography.",
      "The official NPC pages do not publish party affiliation or portraits; names and delegations are shown without them.",
      "Provincial, municipal, county and township people's congresses are not included.",
      "The State Council's ministers are not listed; only the President, Vice President, Premier and NPC Standing Committee Chairman are shown.",
    ];
    if (!entry.exact) {
      notes.push(
        "The exact postcode was not in the county-level postal register; it was resolved to its province from the two-digit prefix.",
      );
    }
    if (entry.states.length > 1) {
      notes.push(
        `This postcode crosses a provincial boundary (${provinces}), so every covering delegation is listed.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.locality,
        areas: [
          ...(entry.districts.length
            ? [{ label: "District", value: districtLabel(entry.districts) }]
            : []),
          { label: "Province", value: provinces },
        ],
        districts: [{ label: "NPC delegation", value: `${provinces} delegation` }],
      },
      groups: buildGroups(LEVELS, {
        npc: membersForDelegation(entry.states),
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
