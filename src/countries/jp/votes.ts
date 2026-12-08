import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import votesData from "./data/votes.json";
import { memberById } from "./officials/members";

interface SnapshotVote {
  id: string;
  date: string;
  title: string;
  ayes: number;
  noes: number;
  result: VoteResult;
  url: string;
  positions: Record<string, VotePosition>;
}

const SNAPSHOT = votesData as unknown as { votes: SnapshotVote[] };

export const votes: VotesProvider = {
  sourceLabel: "House of Councillors",
  note:
    'Current-session snapshot of House of Councillors roll calls. "Not recorded" covers absence or a vote not cast.',

  findOfficial(id) {
    return id.startsWith("jp:hc:") ? memberById(id) : null;
  },

  async getRecentVotes(officialId, limit) {
    const take = Math.min(Math.max(limit, 1), 20);
    return SNAPSHOT.votes
      .filter((vote) => vote.positions[officialId])
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, take)
      .map(
        (vote): VoteRecord => ({
          id: vote.id,
          date: vote.date,
          title: vote.title,
          result: vote.result,
          ayes: vote.ayes,
          noes: vote.noes,
          position: vote.positions[officialId],
          sourceUrl: vote.url,
        }),
      );
  },
};
