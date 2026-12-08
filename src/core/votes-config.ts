export type VotePosition = "yes" | "no" | "abstain" | "obstruction" | "absent" | "unknown";
export type VoteResult = "passed" | "failed" | "tied" | "unknown";

export interface VoteRecord {
  id: string;
  date: string;
  title: string;
  result: VoteResult;
  ayes: number | null;
  noes: number | null;
  position: VotePosition;
  sourceUrl: string;
}

/**
 * Countries with a votes provider. Keep this list client-safe: it is imported
 * by official cards and must not pull in server-only code.
 */
export const VOTES_COUNTRIES = new Set(["gb", "br", "se", "us", "dk", "eu", "fr", "nl", "no", "ca", "de", "it", "jp"]);

export function votesAvailable(country: string): boolean {
  return VOTES_COUNTRIES.has(country);
}
