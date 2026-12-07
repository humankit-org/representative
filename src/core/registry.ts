import type {
  CountryMeta,
  CountryModule,
  ResolveOutcome,
  Suggestion,
} from "./types";
import { COUNTRY_META } from "./country-meta";

/**
 * Country modules are loaded on demand. Nothing here imports a country's data,
 * so the selector stays instant and a request only parses the dataset it needs.
 */
const LOADERS: Record<string, () => Promise<CountryModule>> = {
  dk: () => import("@/countries/dk").then((module) => module.dk),
  de: () => import("@/countries/de").then((module) => module.de),
  fr: () => import("@/countries/fr").then((module) => module.fr),
  it: () => import("@/countries/it").then((module) => module.it),
  es: () => import("@/countries/es").then((module) => module.es),
  pl: () => import("@/countries/pl").then((module) => module.pl),
  gb: () => import("@/countries/gb").then((module) => module.gb),
  nl: () => import("@/countries/nl").then((module) => module.nl),
  us: () => import("@/countries/us").then((module) => module.us),
  ca: () => import("@/countries/ca").then((module) => module.ca),
  no: () => import("@/countries/no").then((module) => module.no),
  se: () => import("@/countries/se").then((module) => module.se),
  ch: () => import("@/countries/ch").then((module) => module.ch),
  mx: () => import("@/countries/mx").then((module) => module.mx),
  at: () => import("@/countries/at").then((module) => module.at),
  in: () => import("@/countries/in").then((module) => module.ind),
  cn: () => import("@/countries/cn").then((module) => module.cn),
  za: () => import("@/countries/za").then((module) => module.za),
  br: () => import("@/countries/br").then((module) => module.br),
  th: () => import("@/countries/th").then((module) => module.th),
  sg: () => import("@/countries/sg").then((module) => module.sg),
  au: () => import("@/countries/au").then((module) => module.au),
  my: () => import("@/countries/my").then((module) => module.my),
  id: () => import("@/countries/id").then((module) => module.id),
  pt: () => import("@/countries/pt").then((module) => module.pt),
  pk: () => import("@/countries/pk").then((module) => module.pk),
  jp: () => import("@/countries/jp").then((module) => module.jp),
  kr: () => import("@/countries/kr").then((module) => module.kr),
  vn: () => import("@/countries/vn").then((module) => module.vn),
  hu: () => import("@/countries/hu").then((module) => module.hu),
  tw: () => import("@/countries/tw").then((module) => module.tw),
};

/** Metadata only — safe to call without loading any country data. */
export function supportedCountries(): CountryMeta[] {
  return Object.values(COUNTRY_META);
}

export async function getCountry(code: string): Promise<CountryModule | null> {
  const load = LOADERS[code];
  return load ? load() : null;
}

export async function resolve(
  postcodeInput: string,
  countryCode = "dk",
): Promise<ResolveOutcome> {
  const module = await getCountry(countryCode);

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

  const resolved = module.resolveAsync
    ? await module.resolveAsync(postcode)
    : module.resolve
      ? module.resolve(postcode)
      : null;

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

export async function suggest(
  query: string,
  countryCode = "dk",
  limit = 8,
): Promise<Suggestion[]> {
  const module = await getCountry(countryCode);
  return module ? module.suggest(query, limit) : [];
}
