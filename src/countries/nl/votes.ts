import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { memberById } from "./officials/tweede-kamer";

interface Stemming {
  Id: string;
  Soort: string;
  Besluit?: {
    BesluitSoort?: string;
    BesluitTekst?: string;
    GewijzigdOp?: string;
    Agendapunt?: {
      Onderwerp?: string;
      Zaak?: Array<{ Titel?: string; Onderwerp?: string }>;
    };
  };
}

const BASE = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0";
const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

export function positionFor(soort: string): VotePosition {
  switch (soort) {
    case "Voor":
      return "yes";
    case "Tegen":
      return "no";
    case "Onthouding":
      return "abstain";
    case "Niet deelgenomen":
      return "absent";
    default:
      return "unknown";
  }
}

function resultFor(soort: string | undefined): VoteResult {
  if (!soort) return "unknown";
  if (soort.includes("aangenomen")) return "passed";
  if (soort.includes("verworpen")) return "failed";
  return "unknown";
}

function countsFrom(tekst: string | undefined): {
  ayes: number | null;
  noes: number | null;
} {
  const match = tekst?.match(/\((\d+)-(\d+)\)/);
  if (!match) return { ayes: null, noes: null };
  return { ayes: Number(match[1]), noes: Number(match[2]) };
}

export function toVoteRecord(row: Stemming): VoteRecord {
  const besluit = row.Besluit;
  const agendapunt = besluit?.Agendapunt;
  const title =
    agendapunt?.Onderwerp ??
    agendapunt?.Zaak?.[0]?.Onderwerp ??
    agendapunt?.Zaak?.[0]?.Titel ??
    besluit?.BesluitTekst ??
    "Tweede Kamer vote";
  const counts = countsFrom(besluit?.BesluitTekst);
  return {
    id: `nl:tk:${row.Id}`,
    date: besluit?.GewijzigdOp ?? "",
    title: title.trim(),
    result: resultFor(besluit?.BesluitSoort),
    ayes: counts.ayes,
    noes: counts.noes,
    position: positionFor(row.Soort),
    sourceUrl: `${BASE}/Stemming(${row.Id})`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Tweede Kamer",
  findOfficial: (id) => memberById(id),

  async getRecentVotes(officialId, limit) {
    const rawId = officialId.split(":").pop() ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(rawId)) return [];
    const take = Math.min(Math.max(limit, 1), 20);
    const data = await fetchJson<{ value: Stemming[] }>(
      `${BASE}/Stemming?$filter=Persoon_Id%20eq%20${rawId}&$top=50&$expand=Besluit($expand=Agendapunt($expand=Zaak))`,
    );
    return data.value
      .map(toVoteRecord)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, take);
  },
};
