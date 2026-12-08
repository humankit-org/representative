import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord } from "@/core/votes-config";
import { deputyById } from "./officials/deputies";
import voteData from "./data/votes.json";

interface Scrutin {
  id: string;
  date: string;
  title: string;
  result: "passed" | "failed" | "unknown";
  ayes: number;
  noes: number;
  sourceUrl: string;
  positions: Record<string, VotePosition>;
}

interface VoteFile {
  generatedAt: string;
  source: string;
  note: string;
  votes: Scrutin[];
}

const DATA = voteData as unknown as VoteFile;

export function toVoteRecord(scrutin: Scrutin, paId: string): VoteRecord | null {
  const position = scrutin.positions[paId];
  if (!position) return null;
  return {
    id: scrutin.id,
    date: scrutin.date,
    title: scrutin.title,
    result: scrutin.result,
    ayes: scrutin.ayes,
    noes: scrutin.noes,
    position,
    sourceUrl: scrutin.sourceUrl,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Assemblée nationale",
  note:
    'Recorded votes from the checked-in Assemblée nationale snapshot (latest 200 scrutins). "Not recorded" means the deputy is not in the yes or no lists; some deputies have no vote in this window.',
  findOfficial: (id) => deputyById(id),

  async getRecentVotes(officialId, limit) {
    const rawId = officialId.split(":").pop() ?? "";
    if (!/^\d+$/.test(rawId)) return [];
    const paId = `PA${rawId}`;
    return DATA.votes
      .map((scrutin) => toVoteRecord(scrutin, paId))
      .filter((record): record is VoteRecord => record !== null)
      .slice(0, Math.min(Math.max(limit, 1), 20));
  },
};
