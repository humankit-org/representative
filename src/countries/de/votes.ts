import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { MEMBERS, memberById } from "./officials/bundestag";

interface ApiVote {
  vote: string;
  poll: { id: number; label: string; abgeordnetenwatch_url: string };
}

interface ApiPoll {
  id: number;
  label: string;
  field_poll_date: string | null;
  field_accepted: boolean | null;
}

const BASE = "https://www.abgeordnetenwatch.de/api/v2";
const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

export function positionFor(vote: string): VotePosition {
  switch (vote) {
    case "yes":
      return "yes";
    case "no":
      return "no";
    case "abstain":
      return "abstain";
    case "no_show":
      return "absent";
    default:
      return "unknown";
  }
}

function resultFor(accepted: boolean | null): VoteResult {
  if (accepted === true) return "passed";
  if (accepted === false) return "failed";
  return "unknown";
}

export function toVoteRecord(vote: ApiVote, poll: ApiPoll): VoteRecord {
  return {
    id: `de:vote:${poll.id}`,
    date: poll.field_poll_date ?? "",
    title: poll.label,
    result: resultFor(poll.field_accepted),
    ayes: null,
    noes: null,
    position: positionFor(vote.vote),
    sourceUrl: vote.poll.abgeordnetenwatch_url,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Bundestag",

  findOfficial(id) {
    return memberById(id);
  },

  async getRecentVotes(officialId, limit) {
    const member = MEMBERS.find(
      (candidate) => `de:abgeordnetenwatch:${candidate.id}` === officialId,
    );
    if (!member) return [];
    const take = Math.min(Math.max(limit, 1), 20);
    const payload = await fetchJson<{ data: ApiVote[] }>(
      `${BASE}/votes?mandate=${encodeURIComponent(member.mandateId)}&range_end=${take}`,
    );
    if (!payload) return [];

    const detail = await Promise.all(
      payload.data.map((vote) =>
        fetchJson<{ data: ApiPoll }>(`${BASE}/polls/${vote.poll.id}`),
      ),
    );

    return payload.data
      .map((vote, index) => {
        const poll = detail[index]?.data;
        return poll ? toVoteRecord(vote, poll) : null;
      })
      .filter((record): record is VoteRecord => record !== null)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, take);
  },
};
