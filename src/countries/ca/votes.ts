import type { Official } from "@/core/types";
import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";

interface Ballot {
  vote_url: string;
  ballot: string;
}

interface VoteDetail {
  session: string;
  number: number;
  date: string;
  description: { en: string; fr: string };
  result: string;
  yea_total: number;
  nay_total: number;
  url: string;
}

interface Politician {
  name: string;
  image?: string;
  current_party?: { short_name?: { en?: string } };
  current_riding?: { name?: { en?: string } };
}

const BASE = "https://api.openparliament.ca";
const SITE = "https://openparliament.ca";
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

export function positionFor(ballot: string): VotePosition {
  switch (ballot) {
    case "Yes":
      return "yes";
    case "No":
      return "no";
    case "Paired":
    case "Didn't vote":
      return "absent";
    default:
      return "unknown";
  }
}

function resultFor(result: string): VoteResult {
  const value = result.toLowerCase();
  if (value === "passed") return "passed";
  if (value === "failed") return "failed";
  if (value === "tie") return "tied";
  return "unknown";
}

export function toVoteRecord(vote: VoteDetail, ballot: Ballot): VoteRecord {
  return {
    id: `ca:vote:${vote.session}-${vote.number}`,
    date: vote.date,
    title: vote.description.en,
    result: resultFor(vote.result),
    ayes: vote.yea_total,
    noes: vote.nay_total,
    position: positionFor(ballot.ballot),
    sourceUrl: `${SITE}${vote.url}`,
  };
}

function nameSlug(officialId: string): string {
  return officialId.split(":").pop() ?? "";
}

export const votes: VotesProvider = {
  sourceLabel: "House of Commons",

  async findOfficial(id) {
    const slug = nameSlug(id);
    if (!slug) return null;
    const politician = await fetchJson<Politician>(
      `${BASE}/politicians/${encodeURIComponent(slug)}/?format=json`,
    );
    if (!politician) return null;
    return {
      id,
      name: politician.name,
      role: "Member of Parliament",
      scope: "district",
      party: politician.current_party?.short_name?.en,
      constituency: politician.current_riding?.name?.en,
      photoUrl: politician.image ? `${SITE}${politician.image}` : undefined,
      sourceUrl: `${SITE}/politicians/${slug}/`,
      source: "OpenParliament",
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  },

  async getRecentVotes(officialId, limit) {
    const slug = nameSlug(officialId);
    if (!slug) return [];
    const take = Math.min(Math.max(limit, 1), 20);
    const ballots = await fetchJson<{ objects: Ballot[] }>(
      `${BASE}/votes/ballots/?format=json&politician=/politicians/${encodeURIComponent(slug)}/&limit=${take}`,
    );
    if (!ballots) return [];

    const details = await Promise.all(
      ballots.objects.map((ballot) =>
        fetchJson<VoteDetail>(`${BASE}${ballot.vote_url}?format=json`),
      ),
    );

    return ballots.objects
      .map((ballot, index) => {
        const detail = details[index];
        return detail ? toVoteRecord(detail, ballot) : null;
      })
      .filter((record): record is VoteRecord => record !== null)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, take);
  },
};
