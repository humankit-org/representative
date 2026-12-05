import type { CountryModule, Level, Official, Suggestion } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { COUNTRY_META } from "@/core/country-meta";
import { STATES } from "./states";
import {
  GEOGRAPHY_SOURCE,
  ZCTAS,
  districtFor,
  lookupZcta,
  type UsDistrict,
  type UsZcta,
} from "./geography";
import { stateLegislatorsFor } from "./officials/state-legislature";
import { houseFor, senatorsFor, vacanciesFor } from "./officials/congress";
import { governorFor } from "./officials/governors";
import { EXECUTIVE_SOURCE, president, vicePresident } from "./officials/executive";

function districts(ids: string[]): UsDistrict[] {
  return ids.map(districtFor).filter((district): district is UsDistrict => Boolean(district));
}

function stateLegislatureLabel(states: string[]): string {
  if (states.length === 1 && states[0] === "DC") return "DC Council";
  if (states.length === 1 && states[0] === "NE") return "Nebraska Legislature";
  return "State legislature";
}

function levelsFor(states: string[]): Level[] {
  const dcOnly = states.length === 1 && states[0] === "DC";
  const neOnly = states.length === 1 && states[0] === "NE";
  const multiple = states.length > 1;

  return [
    {
      id: "state-legislature",
      label: stateLegislatureLabel(states),
      blurb: dcOnly
        ? "Your ward member, plus the at-large members and chair of the DC Council."
        : neOnly
          ? "Nebraska's unicameral Legislature; every member represents a district."
          : "The state senators and representatives for your districts.",
    },
    {
      id: "state-executive",
      label: dcOnly ? "Mayor" : multiple ? "Governors" : "Governor",
      blurb: dcOnly
        ? "The Mayor of the District of Columbia."
        : multiple
          ? "The governors of the states covering this ZIP."
          : "The governor of your state.",
    },
    {
      id: "national-house",
      label: "U.S. House of Representatives",
      blurb:
        "Your representative in the U.S. House. ZIP codes can span districts, so every covering representative is listed.",
    },
    {
      id: "national-senate",
      label: "U.S. Senate",
      blurb:
        "Your two U.S. senators. Every senator represents the whole state.",
    },
    {
      id: "government",
      label: "President",
      blurb: "The President and Vice President of the United States.",
    },
  ];
}

const LEVELS: Level[] = levelsFor(["CA"]);

function legislatureFact(entry: UsZcta) {
  const sd = districts(entry.sd);
  const hd = districts(entry.hd);
  const state = STATES[entry.states[0]];
  const sdText = sd.map((district) => district.short).join(", ");
  const hdText =
    hd.length > 2
      ? `${hd.length} ${state?.lowerShort ?? "legislative"} districts`
      : hd.map((district) => district.short).join(", ");
  const value = [sdText, hdText].filter(Boolean).join(" · ");
  const total = sd.length + hd.length;
  return {
    value: value || "—",
    detail: total > 1 ? `${total} districts` : undefined,
  };
}

export const us: CountryModule = {
  ...COUNTRY_META.us,
  levels: LEVELS,

  normalizePostcode(input) {
    const match = input.trim().match(/^(\d{5})(?:[-\s]?\d{4})?$/);
    return match ? match[1] : null;
  },

  suggest(query, limit = 8) {
    const digits = query.replace(/\D/g, "").slice(0, 5);
    if (digits.length < 2) return [];

    const out: Suggestion[] = [];
    for (const [zip, raw] of Object.entries(ZCTAS)) {
      if (!zip.startsWith(digits)) continue;
      const [states, place, county] = raw;
      const stateNames = states
        .split(",")
        .map((code) => STATES[code]?.name ?? code)
        .join(", ");
      out.push({
        postcode: zip,
        label: `${zip} · ${place || county}`,
        detail: `${stateNames} · ${county}`,
      });
      if (out.length >= limit) break;
    }
    return out;
  },

  resolve(postcode) {
    const entry = lookupZcta(postcode);
    if (!entry) return null;

    const members = stateLegislatorsFor(entry);
    const house = houseFor(entry.cd);
    const senate = senatorsFor(entry.states);
    const governors = entry.states
      .map((state) => governorFor(state))
      .filter((official): official is Official => official !== null);
    const government = [president(), vicePresident()].filter(
      (official): official is Official => official !== null,
    );
    const vacancies = vacanciesFor(entry.cd);

    const levels = levelsFor(entry.states);
    const stateNames = entry.states.map((code) => STATES[code]?.name ?? code);
    const cd = districts(entry.cd);
    const cdValue = cd.map((district) => district.short).join(", ");
    const cdDetail = [
      cd.length > 1 ? `${cd.length} districts` : null,
      vacancies.length
        ? `vacant: ${vacancies.map((vacancy) => vacancy.districtLabel).join(", ")}`
        : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const notes = [
      "ZIP codes are approximated by 2020 Census ZCTAs; PO-box-only ZIPs may not resolve.",
      "ZIPs can span districts; every covering congressional and state legislative district is listed.",
      "New Hampshire floterial House districts are matched by county, so a few members may be over-listed.",
      "Maine's tribal representatives and DC's at-large council members are listed for every ZIP in the state or district.",
      "Local officials are best-effort: mayors from Open States, then CivicBallot, then Rallybase. If none respond, no local panel is shown. Rallybase lookups are cached and limited to 500/month.",
      "The 50 states and DC are covered; U.S. territories are not yet.",
    ];
    if (vacancies.length) {
      notes.push(
        `The congressional district ${vacancies
          .map((vacancy) => vacancy.districtLabel)
          .join(", ")} is vacant.`,
      );
    }

    return {
      geography: {
        postcode,
        locality: entry.place || entry.county,
        areas: [
          { label: "ZIP", value: postcode },
          { label: "County", value: entry.county || "—" },
        ],
        districts: [
          { label: "State", value: stateNames.join(", ") },
          {
            label: stateLegislatureLabel(entry.states),
            ...legislatureFact(entry),
          },
          {
            label: "Congressional district",
            value: cdValue || "—",
            detail: cdDetail || undefined,
          },
        ],
      },
      groups: buildGroups(levels, {
        "state-legislature": members,
        "state-executive": governors,
        "national-house": house,
        "national-senate": senate,
        government,
      }),
      meta: {
        generatedAt: GEOGRAPHY_SOURCE.generatedAt,
        sources: [
          GEOGRAPHY_SOURCE.source,
          "Open States current legislators",
          "U.S. House Clerk MemberData",
          "U.S. Senate contact XML",
          "Congress.gov API",
          "Wikipedia — current governors",
          EXECUTIVE_SOURCE.source,
        ],
        notes,
      },
    };
  },
};
