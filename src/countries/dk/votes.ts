import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { memberById } from "./officials/national";

interface StemmeRow {
  id: number;
  typeid: number;
  afstemningid: number;
  aktørid: number;
  Afstemning?: {
    id: number;
    nummer: number;
    konklusion: string;
    vedtaget: boolean;
    sagstrinid: number | null;
    Sagstrin?: {
      id: number;
      titel: string;
      dato: string;
      sagid: number;
    };
  };
}

interface SagRow {
  id: number;
  nummer: string;
  titel: string;
  titelkort: string;
}

const BASE = "https://oda.ft.dk/api";
const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function positionFor(typeid: number): VotePosition {
  if (typeid === 1) return "yes";
  if (typeid === 2) return "no";
  if (typeid === 3) return "absent";
  if (typeid === 4) return "abstain";
  return "unknown";
}

function countsFrom(konklusion: string): { ayes: number; noes: number } {
  const ayes = Number(konklusion.match(/For stemte\s+(\d+)/i)?.[1] ?? 0);
  const noes = Number(konklusion.match(/imod stemte\s+(\d+)/i)?.[1] ?? 0);
  return { ayes, noes };
}

function resultFor(vedtaget: boolean, ayes: number, noes: number): VoteResult {
  if (ayes === 0 && noes === 0) return vedtaget ? "passed" : "failed";
  if (ayes > noes) return "passed";
  if (ayes < noes) return "failed";
  return "tied";
}

export function toVoteRecord(row: StemmeRow, sag: SagRow | null): VoteRecord | null {
  const afstemning = row.Afstemning;
  if (!afstemning) return null;
  const counts = countsFrom(afstemning.konklusion);
  const title = sag
    ? `${sag.nummer} — ${sag.titelkort || sag.titel}`
    : `Afstemning ${afstemning.nummer}`;
  return {
    id: `dk:folketing:${afstemning.id}`,
    date: afstemning.Sagstrin?.dato ?? "",
    title: normalize(title),
    result: resultFor(afstemning.vedtaget, counts.ayes, counts.noes),
    ayes: counts.ayes,
    noes: counts.noes,
    position: positionFor(row.typeid),
    sourceUrl: `${BASE}/Afstemning(${afstemning.id})`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Folketing",
  note:
    "Recorded votes in the Folketing, most recent first. Only divisions in which the member is recorded are shown; absences are omitted. Ministers' seats are held by substitutes, so ministers may have no recent votes.",
  findOfficial: (id) => memberById(id),

  async getRecentVotes(officialId, limit) {
    const rawId = officialId.split(":").pop() ?? "";
    if (!/^\d+$/.test(rawId)) return [];
    const take = Math.min(Math.max(limit, 1), 20);

    const data = await fetchJson<{ value: StemmeRow[] }>(
      `${BASE}/Stemme?%24filter=aktørid%20eq%20${rawId}%20and%20typeid%20ne%203&%24orderby=id%20desc&%24top=${take}&%24expand=Afstemning/Sagstrin`,
    );

    const sagIds = [
      ...new Set(
        data.value
          .map((row) => row.Afstemning?.Sagstrin?.sagid)
          .filter((id): id is number => typeof id === "number"),
      ),
    ];
    const sager = await Promise.all(
      sagIds.map((id) =>
        fetchJson<{ value: SagRow[] }>(`${BASE}/Sag?%24filter=id%20eq%20${id}`),
      ),
    );
    const sagById = new Map<number, SagRow>();
    for (const page of sager) {
      for (const sag of page.value) sagById.set(sag.id, sag);
    }

    return data.value
      .map((row) => {
        const sagId = row.Afstemning?.Sagstrin?.sagid;
        return toVoteRecord(row, sagId ? sagById.get(sagId) ?? null : null);
      })
      .filter((record): record is VoteRecord => record !== null)
      .slice(0, take);
  },
};
