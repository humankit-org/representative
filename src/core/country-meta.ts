import type { CountryMeta } from "./types";

/**
 * Metadata for the country selector and the resolver's error messages.
 *
 * Deliberately data-free: the API can list countries, and validate input,
 * without importing any country's datasets. The country modules spread their
 * entry from here, so this stays the single source of truth.
 */
export const COUNTRY_META = {
  dk: {
    code: "dk",
    label: "Denmark",
    postcodePlaceholder: "Postcode, e.g. 2100",
    postcodeHint: "Danish postcodes are four digits, for example 2100 or 8000.",
  },
  de: {
    code: "de",
    label: "Germany",
    postcodePlaceholder: "Postcode, e.g. 10117",
    postcodeHint: "German postcodes are five digits, for example 10117 or 80331.",
  },
  fr: {
    code: "fr",
    label: "France",
    postcodePlaceholder: "Code postal, e.g. 75001",
    postcodeHint: "French postcodes are five digits, for example 75001 or 13001.",
  },
  it: {
    code: "it",
    label: "Italy",
    postcodePlaceholder: "CAP, e.g. 00184",
    postcodeHint: "Italian postcodes (CAP) are five digits, for example 00184 or 20121.",
  },
  es: {
    code: "es",
    label: "Spain",
    postcodePlaceholder: "Código postal, e.g. 28001",
    postcodeHint: "Spanish postcodes are five digits, for example 28001 or 08001.",
  },
  pl: {
    code: "pl",
    label: "Poland",
    postcodePlaceholder: "Kod pocztowy, e.g. 00-001",
    postcodeHint: "Polish postcodes are five digits in the form 00-001.",
  },
  gb: {
    code: "gb",
    label: "Great Britain",
    postcodePlaceholder: "Postcode, e.g. SW1A 1AA",
    postcodeHint: "UK postcodes look like SW1A 1AA or M1 1AE.",
  },
  nl: {
    code: "nl",
    label: "Netherlands",
    postcodePlaceholder: "Postcode, e.g. 1012 AB",
    postcodeHint:
      "Dutch postcodes are four digits followed by two letters, e.g. 1012 AB. The four digits alone also work.",
  },
  us: {
    code: "us",
    label: "United States",
    postcodePlaceholder: "ZIP code, e.g. 94103",
    postcodeHint:
      "US ZIP codes are five digits, e.g. 94103. ZIP+4 is accepted. The 50 states and DC are covered; territories are not yet.",
  },
  ca: {
    code: "ca",
    label: "Canada",
    postcodePlaceholder: "Postal code, e.g. M5V 3A8",
    postcodeHint:
      "Canadian postal codes look like M5V 3A8. There is no autocomplete list; type the full code.",
  },
  no: {
    code: "no",
    label: "Norway",
    postcodePlaceholder: "Postcode, e.g. 0150",
    postcodeHint: "Norwegian postcodes are four digits, for example 0150 or 5003.",
  },
  se: {
    code: "se",
    label: "Sweden",
    postcodePlaceholder: "Postcode, e.g. 111 20",
    postcodeHint: "Swedish postcodes are five digits in the form 111 20.",
  },
  ch: {
    code: "ch",
    label: "Switzerland",
    postcodePlaceholder: "Postcode, e.g. 8001",
    postcodeHint: "Swiss postcodes are four digits, for example 8001 or 1201.",
  },
  mx: {
    code: "mx",
    label: "Mexico",
    postcodePlaceholder: "Código postal, e.g. 06000",
    postcodeHint: "Mexican postcodes are five digits, for example 06000 or 44100.",
  },
  at: {
    code: "at",
    label: "Austria",
    postcodePlaceholder: "Postleitzahl, e.g. 1010",
    postcodeHint: "Austrian postcodes are four digits, for example 1010 or 8010.",
  },
  in: {
    code: "in",
    label: "India",
    postcodePlaceholder: "PIN code, e.g. 110001",
    postcodeHint: "Indian PIN codes are six digits, for example 110001 or 400001.",
  },
  cn: {
    code: "cn",
    label: "China",
    postcodePlaceholder: "Postal code, e.g. 100000",
    postcodeHint: "Chinese postal codes are six digits, for example 100000 or 510000.",
  },
  za: {
    code: "za",
    label: "South Africa",
    postcodePlaceholder: "Postal code, e.g. 2001",
    postcodeHint: "South African postcodes are four digits, for example 2001 or 8001.",
  },
  br: {
    code: "br",
    label: "Brazil",
    postcodePlaceholder: "CEP, e.g. 01310-100",
    postcodeHint: "Brazilian CEPs are eight digits in the form 01310-100.",
  },
  th: {
    code: "th",
    label: "Thailand",
    postcodePlaceholder: "Postcode, e.g. 10100",
    postcodeHint: "Thai postcodes are five digits, for example 10100 or 50000.",
  },
  sg: {
    code: "sg",
    label: "Singapore",
    postcodePlaceholder: "Postcode, e.g. 238823",
    postcodeHint: "Singapore postcodes are six digits, for example 238823 or 310001.",
  },
  au: {
    code: "au",
    label: "Australia",
    postcodePlaceholder: "Postcode, e.g. 2000",
    postcodeHint: "Australian postcodes are four digits, for example 2000 or 0800.",
  },
  my: {
    code: "my",
    label: "Malaysia",
    postcodePlaceholder: "Poskod, e.g. 50000",
    postcodeHint: "Malaysian postcodes are five digits, for example 50000 or 40000.",
  },
  id: {
    code: "id",
    label: "Indonesia",
    postcodePlaceholder: "Kode pos, e.g. 10110",
    postcodeHint: "Indonesian postcodes are five digits, for example 10110 or 40111.",
  },
  pt: {
    code: "pt",
    label: "Portugal",
    postcodePlaceholder: "Código postal, e.g. 1000-001",
    postcodeHint: "Portuguese postcodes look like 1000-001; the four digits alone also work.",
  },
  pk: {
    code: "pk",
    label: "Pakistan",
    postcodePlaceholder: "Postcode, e.g. 44000",
    postcodeHint: "Pakistani postcodes are five digits, for example 44000 or 54000.",
  },
  jp: {
    code: "jp",
    label: "Japan",
    postcodePlaceholder: "Postcode, e.g. 100-0001",
    postcodeHint: "Japanese postcodes are seven digits, for example 100-0001 or 530-0001.",
  },
  kr: {
    code: "kr",
    label: "South Korea",
    postcodePlaceholder: "Postcode, e.g. 06236",
    postcodeHint: "South Korean postcodes are five digits, for example 06236 or 63000.",
  },
  vn: {
    code: "vn",
    label: "Vietnam",
    postcodePlaceholder: "Mã bưu chính, e.g. 11120",
    postcodeHint: "Vietnamese postcodes are five digits, for example 11120 or 75123.",
  },
  hu: {
    code: "hu",
    label: "Hungary",
    postcodePlaceholder: "Postcode, e.g. 1051",
    postcodeHint: "Hungarian postcodes are four digits, for example 1051 or 4024.",
  },
  tw: {
    code: "tw",
    label: "Taiwan",
    postcodePlaceholder: "Postcode, e.g. 100",
    postcodeHint: "Taiwanese postcodes are three digits; a full 3+2 or 3+3 code also works.",
  },
} as const satisfies Record<string, CountryMeta>;
