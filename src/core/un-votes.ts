import data from "@/data/un-votes.json";

export type UnVotePosition = "yes" | "no" | "abstain" | "absent" | "unknown";

export interface UnVoteRecord {
  id: string;
  date: string;
  resolution: string;
  title: string;
  vote: UnVotePosition;
  ayes: number | null;
  noes: number | null;
  abstentions: number | null;
  sourceUrl: string;
}

export interface UnCountryVotes {
  name: string;
  unCode: string;
  votes: UnVoteRecord[];
}

interface UnVotesFile {
  generatedAt: string;
  source: string;
  note: string;
  countries: Record<string, UnCountryVotes>;
}

export const UN_VOTES = data as unknown as UnVotesFile;

export function getUnVotes(country: string): UnCountryVotes | null {
  return UN_VOTES.countries[country] ?? null;
}
