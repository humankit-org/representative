import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import voteNamesData from "./data/vote-names.json";
import { allDeputies, deputyById } from "./officials/deputies";

interface VoteSummary {
  rif: string;
  date: string;
  type: string;
  subject: string;
  ayes: number | null;
  noes: number | null;
  result: VoteResult;
}

const BASE = "https://documenti.camera.it/apps/votazioni/votazionitutte";
const REVALIDATE = 900;
const PAGE_SIZE = 10;

const VOTE_NAMES = (voteNamesData as unknown as { names: Record<string, string> }).names;

function decode(value: string): string {
  return value
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&egrave;/g, "è")
    .replace(/&agrave;/g, "à")
    .replace(/&igrave;/g, "ì")
    .replace(/&ograve;/g, "ò")
    .replace(/&ugrave;/g, "ù");
}

function textOf(html: string): string {
  return decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

async function fetchHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  // The Camera's ASP pages declare ISO-8859-1, not UTF-8.
  return new TextDecoder("iso-8859-1").decode(await response.arrayBuffer());
}

export function positionFor(label: string): VotePosition {
  switch (label.trim().toLowerCase()) {
    case "favorevole":
      return "yes";
    case "contrario":
      return "no";
    case "astensione":
    case "astenuto":
      return "abstain";
    case "in missione":
    case "non ha partecipato":
    case "presidente di turno":
    case "":
      return "absent";
    default:
      return "unknown";
  }
}

function isoDate(value: string): string {
  const [day, month, year] = value.split("/");
  if (!day || !month || !year) return "";
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function resultFor(html: string): VoteResult {
  if (/Approva/i.test(html)) return "passed";
  if (/Respinge/i.test(html)) return "failed";
  return "unknown";
}

export function parseVoteList(html: string): VoteSummary[] {
  const rows = html.matchAll(
    /<div class="col-1 text-end">\d+\)<\/div>([\s\S]*?)RifVotazione=([0-9_]+)/g,
  );
  const votes: VoteSummary[] = [];
  for (const row of rows) {
    const block = row[1];
    const type = textOf(block.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] ?? "");
    const date = block.match(/del <strong>([\d/]+)<\/strong>/)?.[1] ?? "";
    const subject =
      [...block.matchAll(/<em>([\s\S]*?)<\/em>/g)]
        .map((item) => textOf(item[1]))
        .find((item) => item && !/titolo provvisorio/i.test(item)) ?? "";
    const counts = block.match(
      /PRESENTI\s+(\d+),\s*VOTANTI\s+(\d+),\s*ASTENUTI\s+(\d+),\s*MAGGIORANZA\s+(\d+),\s*FAVOREVOLI\s+(\d+),\s*CONTRARI\s+(\d+)/i,
    );
    votes.push({
      rif: row[2],
      date: isoDate(date),
      type,
      subject,
      ayes: counts ? Number(counts[5]) : null,
      noes: counts ? Number(counts[6]) : null,
      result: resultFor(block),
    });
  }
  return votes;
}

export function parsePosition(html: string, nominativo: string): VotePosition {
  const wanted = nominativo.replace(/\s+/g, " ").trim().toUpperCase();
  for (const row of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td>([\s\S]*?)<\/td>/gi)];
    if (cells.length < 3) continue;
    if (textOf(cells[0][1]).toUpperCase() !== wanted) continue;
    return positionFor(textOf(cells[2][1]));
  }
  return "unknown";
}

export function toVoteRecord(vote: VoteSummary, position: VotePosition): VoteRecord {
  return {
    id: `it:vote:${vote.rif}`,
    date: vote.date,
    title: vote.subject || vote.type,
    result: vote.result,
    ayes: vote.ayes,
    noes: vote.noes,
    position,
    sourceUrl: `${BASE}/schedaVotazione.asp?Legislatura=19&RifVotazione=${vote.rif}&tipo=dettaglio`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Camera dei Deputati",

  findOfficial(id) {
    return deputyById(id);
  },

  async getRecentVotes(officialId, limit) {
    const deputy = allDeputies().find(
      (candidate) => `it:camera:${candidate.id}` === officialId,
    );
    if (!deputy) return [];
    const nominativo = VOTE_NAMES[deputy.id];
    if (!nominativo) return [];

    const take = Math.min(Math.max(limit, 1), PAGE_SIZE);
    const listUrl = `${BASE}/risultatidb.Asp?Legislatura=19&TipoRicerca=t&nominativo=${encodeURIComponent(
      nominativo,
    )}&PAGESIZE=${PAGE_SIZE}&PagCorr=1`;
    const summaries = parseVoteList(await fetchHtml(listUrl)).slice(0, take);

    const positions = await Promise.all(
      summaries.map(async (vote) => {
        const url = `${BASE}/schedaVotazione.asp?Legislatura=19&RifVotazione=${vote.rif}&tipo=dettaglio`;
        return parsePosition(await fetchHtml(url), nominativo);
      }),
    );

    return summaries.map((vote, index) => toVoteRecord(vote, positions[index]));
  },
};
