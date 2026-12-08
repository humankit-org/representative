import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord } from "@/core/votes-config";
import { memberById } from "./officials/national";
import voteData from "./data/votes.json";

interface StortingVote {
  id: string;
  date: string;
  title: string;
  result: "passed" | "failed";
  ayes: number;
  noes: number;
  sourceUrl: string;
  positions: Record<string, VotePosition>;
}

interface VoteFile {
  generatedAt: string;
  source: string;
  note: string;
  votes: StortingVote[];
}

const DATA = voteData as unknown as VoteFile;

export function toVoteRecord(vote: StortingVote, memberId: string): VoteRecord | null {
  const position = vote.positions[memberId];
  if (!position) return null;
  return {
    id: vote.id,
    date: vote.date,
    title: vote.title,
    result: vote.result,
    ayes: vote.ayes,
    noes: vote.noes,
    position,
    sourceUrl: vote.sourceUrl,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Storting",
  note:
    'Current-session snapshot of recorded Storting votes. "Not recorded" means the member is not in the yes or no lists.',
  findOfficial: (id) => memberById(id),

  async getRecentVotes(officialId, limit) {
    const memberId = officialId.split(":").pop() ?? "";
    if (!/^[A-Z]{2,}$/.test(memberId)) return [];
    return DATA.votes
      .map((vote) => toVoteRecord(vote, memberId))
      .filter((record): record is VoteRecord => record !== null)
      .slice(0, Math.min(Math.max(limit, 1), 20));
  },
};
