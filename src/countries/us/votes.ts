import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord, VoteResult } from "@/core/votes-config";
import { houseOfficialById } from "./officials/congress";

const BASE = "https://clerk.house.gov";
const REVALIDATE = 900;

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

function tag(xml: string, name: string): string {
  const match = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return match?.[1]?.trim() ?? "";
}

const MONTHS: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

export function parseHouseDate(value: string): string {
  const match = value.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!match) return value;
  return `${match[3]}-${MONTHS[match[2]] ?? "01"}-${match[1].padStart(2, "0")}`;
}

export function positionFor(vote: string): VotePosition {
  const value = vote.trim().toLowerCase();
  if (value === "yea" || value === "aye") return "yes";
  if (value === "nay" || value === "no") return "no";
  if (value === "present") return "abstain";
  if (value === "not voting") return "absent";
  return "unknown";
}

function resultFor(value: string): VoteResult {
  const text = value.toLowerCase();
  if (text.includes("passed") || text.includes("agreed")) return "passed";
  if (text.includes("failed")) return "failed";
  return "unknown";
}

export function parseRollCall(xml: string, bioguide: string): VoteRecord {
  const roll = Number(tag(xml, "rollcall-num"));
  const totals = xml.match(/<totals-by-vote>([\s\S]*?)<\/totals-by-vote>/i)?.[1] ?? "";
  const ayes = Number(tag(totals, "yea-total") || 0);
  const noes = Number(tag(totals, "nay-total") || 0);
  const voteMatch = xml.match(
    new RegExp(
      `<recorded-vote>\\s*<legislator[^>]*name-id="${bioguide}"[^>]*>[\\s\\S]*?<vote>([^<]+)</vote>`,
      "i",
    ),
  );
  const date = tag(xml, "action-date");
  const bill = tag(xml, "legis-num");
  const question = tag(xml, "vote-question");
  const description = tag(xml, "vote-desc");
  const title = [bill, question].filter(Boolean).join(" — ");
  const fullTitle = description ? `${title}: ${description}` : title;
  const actionYear = date.match(/-(\d{4})$/)?.[1] ?? "2026";
  const sourceId = `${actionYear}${String(roll).padStart(3, "0")}`;

  return {
    id: `us:house:${sourceId}`,
    date: parseHouseDate(date),
    title: fullTitle || `Roll call ${roll}`,
    result: resultFor(tag(xml, "vote-result")),
    ayes,
    noes,
    position: voteMatch ? positionFor(voteMatch[1]) : "unknown",
    sourceUrl: `${BASE}/Votes/${sourceId}`,
  };
}

function latestRoll(html: string): { year: number; roll: number } | null {
  const match =
    html.match(/Roll Call Number:\s*<a[^>]+href="\/Votes\/(\d{7})/i) ??
    html.match(/\/Votes\/(\d{7})/i);
  if (!match) return null;
  const value = match[1];
  return { year: Number(value.slice(0, 4)), roll: Number(value.slice(4)) };
}

export const votes: VotesProvider = {
  sourceLabel: "House of Representatives",
  findOfficial: (id) => houseOfficialById(id),

  async getRecentVotes(officialId, limit) {
    const bioguide = officialId.split(":").pop() ?? "";
    if (!/^[A-Z][0-9]{6}$/.test(bioguide)) return [];
    const take = Math.min(Math.max(limit, 1), 20);

    const index = await fetchText(`${BASE}/Votes/MemberVotes`);
    const latest = latestRoll(index);
    if (!latest) return [];

    const rolls = Array.from({ length: take }, (_, index) => latest.roll - index).filter(
      (roll) => roll > 0,
    );
    const settled = await Promise.allSettled(
      rolls.map((roll) =>
        fetchText(
          `${BASE}/evs/${latest.year}/roll${String(roll).padStart(3, "0")}.xml`,
        ),
      ),
    );

    return settled
      .filter((entry): entry is PromiseFulfilledResult<string> => entry.status === "fulfilled")
      .map((entry) => parseRollCall(entry.value, bioguide));
  },
};
