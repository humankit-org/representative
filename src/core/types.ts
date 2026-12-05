/**
 * Types shared by every country module. The UI imports only from here, never
 * from a country folder, so adding a country stays additive.
 */

/**
 * - local         municipality (kommune)
 * - regional      region
 * - national      parliament
 * - government    ministers
 * - supranational EU
 */
export type Category =
  | "local"
  | "regional"
  | "national"
  | "government"
  | "supranational";

/**
 * Whether the official is tied to the user's district, or represents the whole
 * country. Danish MPs are elected per storkreds; MEPs are elected nationally.
 * The UI must not imply one-to-one representation for at-large officials.
 */
export type Scope = "district" | "at-large";

export interface Contact {
  email?: string;
  website?: string;
}

export interface Official {
  /** Stable across refreshes, e.g. "dk:oda:aktor:12". */
  id: string;
  name: string;
  role: string;
  category: Category;
  scope: Scope;
  party?: string;
  /** The area they were elected for, when scope is "district". */
  constituency?: string;
  photoUrl?: string;
  contact?: Contact;
  /** Where a user can verify this person. */
  sourceUrl?: string;
  /** Human-readable provenance, e.g. "Folketinget ODA". */
  source: string;
  /** ISO date of the snapshot this record came from. */
  updatedAt: string;
}

export interface GeoFact {
  label: string;
  value: string;
  /** Optional qualifier, e.g. "52% of this postcode". */
  detail?: string;
}

export interface Geography {
  postcode: string;
  /** Human-readable place name for the postcode. */
  locality?: string;
  /** Administrative units, most local first. Country-specific labels. */
  areas: GeoFact[];
  /** Electoral districts that determined the returned officials. */
  districts: GeoFact[];
}

export interface OfficialGroup {
  category: Category;
  title: string;
  blurb: string;
  officials: Official[];
}

export interface ResolveMeta {
  generatedAt: string;
  sources: string[];
  notes: string[];
}

export interface ResolveResult {
  country: string;
  countryLabel: string;
  geography: Geography;
  groups: OfficialGroup[];
  meta: ResolveMeta;
}

export type FailureReason =
  | "invalid_postcode"
  | "unknown_postcode"
  | "unsupported_country";

export type ResolveOutcome =
  | { ok: true; result: ResolveResult }
  | { ok: false; reason: FailureReason; message: string };

export interface CountryModule {
  code: string;
  label: string;
  /** Placeholder for the postcode field. */
  postcodePlaceholder: string;
  /** Shown when the input cannot be parsed. */
  postcodeHint: string;
  /** Example postcodes offered in the UI. */
  examples: string[];
  /** Returns a canonical postcode, or null when unparseable. */
  normalizePostcode(input: string): string | null;
  /** Returns null when the postcode is well-formed but unknown. */
  resolve(postcode: string): {
    geography: Geography;
    groups: OfficialGroup[];
    meta: ResolveMeta;
  } | null;
}
