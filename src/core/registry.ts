import type { CountryModule, ResolveOutcome } from "./types";
import { dk } from "@/countries/dk";
import { de } from "@/countries/de";

/** The single place a new country is registered. */
export const registry: Record<string, CountryModule> = { dk, de };

export function supportedCountries() {
  return Object.values(registry).map((module) => ({
    code: module.code,
    label: module.label,
    postcodePlaceholder: module.postcodePlaceholder,
    postcodeHint: module.postcodeHint,
    examples: module.examples,
  }));
}

export function resolve(postcodeInput: string, countryCode = "dk"): ResolveOutcome {
  const module = registry[countryCode];

  if (!module) {
    return {
      ok: false,
      reason: "unsupported_country",
      message: `${countryCode.toUpperCase()} is not supported yet.`,
    };
  }

  const postcode = module.normalizePostcode(postcodeInput);

  if (!postcode) {
    return { ok: false, reason: "invalid_postcode", message: module.postcodeHint };
  }

  const resolved = module.resolve(postcode);

  if (!resolved) {
    return {
      ok: false,
      reason: "unknown_postcode",
      message: `We do not recognise the postcode ${postcode}. Check the digits, or try a nearby one.`,
    };
  }

  return {
    ok: true,
    result: {
      country: module.code,
      countryLabel: module.label,
      ...resolved,
    },
  };
}
