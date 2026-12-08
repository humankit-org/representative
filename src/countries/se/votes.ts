import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { MEMBERS, memberById } from "./officials/riksdag";

interface VoteListRow {
  votering_id: string;
  rost: string;
  beteckning?: string;
  punkt?: string;
  systemdatum?: string;
}

interface VoteringDetail {
  votering?: {
    dokument?: {
      titel?: string;
      datum?: string;
      beteckning?: string;
    };
  };
}

const REVALIDATE = 900;
const BASE = "https://data.riksdagen.se";

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

function rowsOf(value: unknown): VoteListRow[] {
  if (!value) return [];
  return Array.isArray(value) ? (value as VoteListRow[]) : [value as VoteListRow];
}

export function positionFor(rost: string): VotePosition {
  const value = rost.trim().toLowerCase();
  if (value === "ja") return "yes";
  if (value === "nej") return "no";
  if (value === "avstår" || value === "avstar") return "abstain";
  if (value === "frånvarande" || value === "franvarande") return "absent";
  return "unknown";
}

function resultFor(ayes: number, noes: number): VoteResult {
  if (ayes === 0 && noes === 0) return "unknown";
  if (ayes > noes) return "passed";
  if (ayes < noes) return "failed";
  return "tied";
}

export function toVoteRecord(
  row: VoteListRow,
  detail: VoteringDetail,
  counts: { ayes: number; noes: number },
): VoteRecord {
  const dokument = detail.votering?.dokument;
  return {
    id: `se:riksdag:${row.votering_id}`,
    date: dokument?.datum ?? row.systemdatum ?? "",
    title: dokument?.titel ?? `Omröstning ${row.beteckning ?? ""}`.trim(),
    result: resultFor(counts.ayes, counts.noes),
    ayes: counts.ayes,
    noes: counts.noes,
    position: positionFor(row.rost),
    sourceUrl: `${BASE}/votering/${row.votering_id}/`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Riksdag",
  findOfficial: (id) => memberById(id),

  async getRecentVotes(officialId, limit) {
    const member = MEMBERS.find((entry) => `se:riksdag:${entry.id}` === officialId);
    if (!member?.intressentId) return [];
    const take = Math.min(Math.max(limit, 1), 20);

    const mine = await fetchJson<{
      voteringlista?: { votering?: VoteListRow | VoteListRow[] };
    }>(`${BASE}/voteringlista/?utformat=json&iid=${member.intressentId}&sz=${take}`);
    const rows = rowsOf(mine.voteringlista?.votering).slice(0, take);
    if (rows.length === 0) return [];

    const all = await fetchJson<{
      voteringlista?: { votering?: VoteListRow | VoteListRow[] };
    }>(`${BASE}/voteringlista/?utformat=json&sz=8000`);
    const counts = new Map<string, { ayes: number; noes: number }>();
    for (const row of rowsOf(all.voteringlista?.votering)) {
      const entry = counts.get(row.votering_id) ?? { ayes: 0, noes: 0 };
      const position = positionFor(row.rost);
      if (position === "yes") entry.ayes++;
      else if (position === "no") entry.noes++;
      counts.set(row.votering_id, entry);
    }

    const details = await Promise.all(
      rows.map((row) =>
        fetchJson<VoteringDetail>(`${BASE}/votering/${row.votering_id}/json`),
      ),
    );

    return rows
      .map((row, index) =>
        toVoteRecord(row, details[index], counts.get(row.votering_id) ?? { ayes: 0, noes: 0 }),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, take);
  },
};
