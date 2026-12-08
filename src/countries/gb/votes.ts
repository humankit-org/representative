import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord } from "@/core/votes-config";
import { mpById } from "./officials/commons";

interface DivisionMember {
  MemberId: number;
}

export interface DivisionSummary {
  DivisionId: number;
  Date: string;
  Title: string;
  AyeCount: number;
  NoCount: number;
}

export interface DivisionDetail extends DivisionSummary {
  Ayes: DivisionMember[];
  Noes: DivisionMember[];
  NoVoteRecorded: DivisionMember[];
}

const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

export function toVoteRecord(detail: DivisionDetail, memberId: number): VoteRecord {
  const position: VotePosition = detail.Ayes.some((member) => member.MemberId === memberId)
    ? "yes"
    : detail.Noes.some((member) => member.MemberId === memberId)
      ? "no"
      : detail.NoVoteRecorded.some((member) => member.MemberId === memberId)
        ? "absent"
        : "unknown";

  return {
    id: `gb:commons:${detail.DivisionId}`,
    date: detail.Date,
    title: detail.Title,
    result:
      detail.AyeCount > detail.NoCount
        ? "passed"
        : detail.AyeCount < detail.NoCount
          ? "failed"
          : "tied",
    ayes: detail.AyeCount,
    noes: detail.NoCount,
    position,
    sourceUrl: `https://votes.parliament.uk/Votes/Commons/Division/${detail.DivisionId}`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "House of Commons",
  findOfficial: (id) => mpById(id),

  async getRecentVotes(officialId, limit) {
    const rawId = officialId.split(":").pop() ?? "";
    if (!/^\d+$/.test(rawId)) return [];
    const memberId = Number(rawId);
    const take = Math.min(Math.max(limit, 1), 20);

    const divisions = await fetchJson<DivisionSummary[]>(
      `https://commonsvotes-api.parliament.uk/data/divisions.json/search?queryParameters.memberId=${memberId}&queryParameters.take=${take}&queryParameters.sortAsc=false`,
    );

    const details = await Promise.all(
      divisions.map((division) =>
        fetchJson<DivisionDetail>(
          `https://commonsvotes-api.parliament.uk/data/division/${division.DivisionId}.json`,
        ),
      ),
    );

    return details.map((detail) => toVoteRecord(detail, memberId));
  },
};
