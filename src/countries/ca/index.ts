import type { CountryModule, Level, ResolveData, Suggestion } from "@/core/types";
import { COUNTRY_META } from "@/core/country-meta";

const LEVELS: Level[] = [
  {
    id: "national",
    label: "House of Commons",
    blurb: "Your member of Parliament. Canada elects one MP per riding.",
  },
  {
    id: "provincial",
    label: "Provincial legislature",
    blurb: "Your member of the provincial or territorial legislature.",
  },
  {
    id: "government",
    label: "Government",
    blurb: "The King, the Governor General and the Prime Minister.",
  },
];

export const ca: CountryModule = {
  ...COUNTRY_META.ca,
  levels: LEVELS,

  normalizePostcode(input) {
    const compact = input.toUpperCase().trim().replace(/\s+/g, "");
    const match = compact.match(
      /^([ABCEGHJKLMNPRSTVXY]\d[ABCEGHJKLMNPRSTVWXYZ]\d[ABCEGHJKLMNPRSTVWXYZ]\d)$/,
    );
    if (!match) return null;
    return `${compact.slice(0, 3)} ${compact.slice(3)}`;
  },

  suggest(_query, _limit = 8): Suggestion[] {
    // Represent does not publish a postal-code list. The field still accepts
    // any full Canadian postal code; there is simply nothing to autocomplete.
    return [];
  },

  async resolveAsync(postcode): Promise<ResolveData | null> {
    const { resolvePostalCode } = await import("./represent");
    return resolvePostalCode(postcode);
  },
};
