import type { Official } from "@/core/types";
import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { danishMeps } from "./dk";
import { germanMeps } from "./de";
import { spanishMeps } from "./es";
import { frenchMeps } from "./fr";
import { italianMeps } from "./it";
import { dutchMeps } from "./nl";
import { polishMeps } from "./pl";
import { swedishMeps } from "./se";
import epIds from "./data/ep-ids.json";
import voteTotals from "./data/vote-totals.json";

interface MemberVote {
  id: string;
  timestamp: string;
  display_title: string;
  description: string;
  result: string;
  position: string;
}

interface Totals {
  for: number;
  against: number;
}

const EP_IDS = epIds as Record<string, string>;
const TOTALS = voteTotals as Record<string, Totals>;
const BASE = "https://howtheyvote.eu/api";
const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

let officialIndex: Map<string, Official> | null = null;

function findMep(id: string): Official | null {
  if (!officialIndex) {
    officialIndex = new Map();
    for (const load of [
      danishMeps,
      germanMeps,
      spanishMeps,
      frenchMeps,
      italianMeps,
      dutchMeps,
      polishMeps,
      swedishMeps,
    ]) {
      for (const official of load()) officialIndex.set(official.id, official);
    }
  }
  return officialIndex.get(id) ?? null;
}

export function positionFor(position: string): VotePosition {
  switch (position) {
    case "FOR":
      return "yes";
    case "AGAINST":
      return "no";
    case "ABSTENTION":
      return "abstain";
    case "DID_NOT_VOTE":
      return "absent";
    default:
      return "unknown";
  }
}

function resultFor(result: string): VoteResult {
  if (result === "ADOPTED") return "passed";
  if (result === "REJECTED") return "failed";
  return "unknown";
}

export function toVoteRecord(vote: MemberVote): VoteRecord {
  const totals = TOTALS[vote.id];
  return {
    id: `eu:ep:${vote.id}`,
    date: vote.timestamp,
    title: vote.description
      ? `${vote.display_title} — ${vote.description}`
      : vote.display_title,
    result: resultFor(vote.result),
    ayes: totals?.for ?? null,
    noes: totals?.against ?? null,
    position: positionFor(vote.position),
    sourceUrl: `https://howtheyvote.eu/votes/${vote.id}`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "European Parliament",
  findOfficial: (id) => findMep(id),

  async getRecentVotes(officialId, limit) {
    const epId = EP_IDS[officialId];
    if (!epId) return [];
    const take = Math.min(Math.max(limit, 1), 20);
    const data = await fetchJson<{ results: MemberVote[] }>(
      `${BASE}/members/${epId}/votes?page_size=${take}`,
    );
    return data.results.map(toVoteRecord).slice(0, take);
  },
};
