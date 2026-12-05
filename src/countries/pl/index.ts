import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { polishMeps } from "@/countries/eu";
import { GEOGRAPHY, GEOGRAPHY_SOURCE, lookupPostcode } from "./geography";
import { deputiesForVoivodeship } from "./officials/sejm";
import { senatorsForVoivodeship } from "./officials/senate";
import { EXECUTIVE_SOURCE, president, primeMinister } from "./officials/executive";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "Sejm",
    blurb:
      "The Sejm is elected in 41 multi-member constituencies. A postcode resolves to a voivodeship, so every deputy elected there is listed.",
  },
  {
    id: "senate",
    label: "Senate",
    blurb: "Senators elected in your voivodeship.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The President and the Prime Minister.",
  },
  {
    id: "supranational",
    label: "European Parliament",
    blurb:
      "Poland elects 53 MEPs. Every one of them represents you, regardless of where you live.",
  },
];

export const pl: CountryModule = {
  ...COUNTRY_META.pl,
  levels: LEVELS,

  normalizePostcode(input) {
    const trimmed = input.trim().replace(/\s+/g, "");
    if (/^\d{2}-\d{3}$/.test(trimmed)) return trimmed;

    // Tolerate "PL00-001" and "00001".
    const match = trimmed.match(/(\d{2})-?(\d{3})/);
    return match ? `${match[1]}-${match[2]}` : null;
  },

  suggest(query, limit = 8) {
    const q = query.trim().replace(/\s+/g, "");
    if (q.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [postcode, entry] of Object.entries(GEOGRAPHY.postcodes)) {
      if (!postcode.replace("-", "").startsWith(q.replace("-", ""))) continue;
      out.push({
        postcode,
        label: postcode,
        detail: [entry.city, entry.voivodeship].filter(Boolean).join(" · "),
      });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupPostcode(postcode);
    if (!entry) return null;

    const deputies = deputiesForVoivodeship(entry.voivodeship);
    const senators = senatorsForVoivodeship(entry.voivodeship);
    const government = [president(), primeMinister()].filter(
      (official): official is Official => official !== null,
    );

    return {
      geography: {
        postcode,
        locality: entry.city,
        areas: [
          { label: "Miasto", value: entry.city },
          ...(entry.county ? [{ label: "Powiat", value: entry.county }] : []),
          { label: "Województwo", value: entry.voivodeship },
        ],
        districts: [
          {
            label: "Okręg",
            value: entry.voivodeship,
            detail: `${deputies.length} deputies · ${senators.length} senators`,
          },
        ],
      },
      groups: buildGroups(LEVELS, {
        national: deputies,
        senate: senators,
        government,
        supranational: polishMeps(),
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "api.sejm.gov.pl (Sejm, 10th term)",
          "pl.wikipedia.org — Senate membership",
          EXECUTIVE_SOURCE.source,
          "European Parliament term list",
        ],
        notes: [
          "The Sejm is elected in multi-member constituencies; a postcode resolves to a voivodeship, so every deputy for the voivodeship is listed.",
          "Senate party labels come from the election committee.",
          "The local tier is not included for Poland: there is no national open dataset for the roughly 2,500 gmina mayors.",
        ],
      },
    };
  },
};
