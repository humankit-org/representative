/**
 * Types shared by every country module. The UI imports only from here, never
 * from a country folder, so adding a country stays additive.
 */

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
  scope: Scope;
  party?: string;
  /** Party logo thumbnail, resolved at refresh time. */
  partyLogoUrl?: string;
  /** The area they were elected for, when scope is "district". */
  constituency?: string;
  photoUrl?: string;
  contact?: Contact;
  /** Internal page with recent recorded votes, when a provider exists. */
  votesHref?: string;
  /** Optional explanation shown on the votes page, e.g. a minister/substitute. */
  votesNote?: string;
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

/**
 * A tier of government, owned by the country that uses it. France can declare
 * commune/département/région; the US can declare city/county/state. The core
 * never needs to know the list.
 */
export interface Level {
  id: string;
  label: string;
  blurb: string;
}

export interface OfficialGroup {
  /** Matches the Level.id this group belongs to. */
  id: string;
  title: string;
  blurb: string;
  officials: Official[];
}

export interface ResolveMeta {
  generatedAt: string;
  sources: string[];
  notes: string[];
  /** Optional prominent warning shown above the results, e.g. a dissolved legislature. */
  warning?: string;
}

export interface ResolveData {
  geography: Geography;
  groups: OfficialGroup[];
  meta: ResolveMeta;
}

export interface ResolveResult extends ResolveData {
  country: string;
  countryLabel: string;
}

export type FailureReason =
  | "invalid_postcode"
  | "unknown_postcode"
  | "unsupported_country";

export type ResolveOutcome =
  | { ok: true; result: ResolveResult }
  | { ok: false; reason: FailureReason; message: string };

export interface Suggestion {
  postcode: string;
  /** Primary line, e.g. "2100 · København Ø". */
  label: string;
  /** Secondary line, e.g. the municipality or state. */
  detail?: string;
}

/**
 * Everything needed to render the country selector, without loading any
 * country's dataset.
 */
export interface CountryMeta {
  code: string;
  label: string;
  /** Placeholder for the postcode field. */
  postcodePlaceholder: string;
  /** Shown when the input cannot be parsed. */
  postcodeHint: string;
}

export interface CountryModule extends CountryMeta {
  /** Ordered tiers of government. The UI renders one panel per level. */
  levels: Level[];
  /** Returns a canonical postcode, or null when unparseable. */
  normalizePostcode(input: string): string | null;
  /** Autocomplete for the postcode field. Returns [] for short queries. */
  suggest(query: string, limit?: number): Suggestion[];
  /**
   * Snapshot-backed resolver. Returns null when the postcode is well-formed
   * but unknown. Countries with a live API implement resolveAsync instead.
   */
  resolve?(postcode: string): ResolveData | null;
  /**
   * Live/API-backed resolver. Takes precedence over resolve(). Returns null
   * when the postcode is well-formed but unknown or the upstream source could
   * not answer.
   */
  resolveAsync?(postcode: string): Promise<ResolveData | null>;
}
