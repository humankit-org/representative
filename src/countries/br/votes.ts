import type { VotesProvider } from "@/core/votes";
import type { VotePosition, VoteRecord } from "@/core/votes-config";
import { MEMBERS, toOfficial } from "./officials/members";

interface VotingSummary {
  id: string;
  data: string;
  dataHoraRegistro: string;
  siglaOrgao: string;
  descricao: string;
  aprovacao: number | null;
}

interface VoteEntry {
  tipoVoto: string;
  deputado_: {
    id: number;
    nome?: string;
  };
}

const BASE = "https://dadosabertos.camara.leg.br/api/v2";
const REVALIDATE = 900;

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "User-Agent": "representative/0.1 (votes research)" },
    next: { revalidate: REVALIDATE },
  } as RequestInit & { next: { revalidate: number } });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return (await response.json()) as T;
}

function clean(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/\s*(?:Sim|Não|Nao|Abstenção|Abstencao|Obstrução|Obstrucao):\s*\d+.*$/i, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[.;]\s*$/, "")
    .trim();
}

export function positionFor(tipoVoto: string): VotePosition {
  const value = tipoVoto.trim().toLowerCase();
  if (value === "sim") return "yes";
  if (value === "não" || value === "nao") return "no";
  if (value === "abstenção" || value === "abstencao") return "abstain";
  if (value === "obstrução" || value === "obstrucao") return "obstruction";
  return "unknown";
}

export function toVoteRecord(
  voting: VotingSummary,
  entries: VoteEntry[],
  deputyId: number,
): VoteRecord | null {
  const own = entries.find((entry) => entry.deputado_?.id === deputyId);
  if (!own) return null;

  const ayes = entries.filter((entry) => positionFor(entry.tipoVoto) === "yes").length;
  const noes = entries.filter((entry) => positionFor(entry.tipoVoto) === "no").length;
  const result =
    voting.aprovacao === 1
      ? "passed"
      : voting.aprovacao === 0
        ? "failed"
        : ayes > noes
          ? "passed"
          : ayes < noes
            ? "failed"
            : "tied";

  return {
    id: `br:camara:${voting.id}`,
    date: voting.dataHoraRegistro ?? voting.data,
    title: clean(voting.descricao) || `Votação ${voting.id}`,
    result,
    ayes,
    noes,
    position: positionFor(own.tipoVoto),
    sourceUrl: `${BASE}/votacoes/${voting.id}`,
  };
}

export const votes: VotesProvider = {
  sourceLabel: "Chamber of Deputies",
  note:
    'Recent nominal plenary votes. "Not recorded" means the deputy is not in the yes or no lists; symbolic votes are not listed.',
  findOfficial(id) {
    const member = MEMBERS.find(
      (entry) => entry.id === id && entry.chamber === "deputies",
    );
    return member ? toOfficial(member) : null;
  },

  async getRecentVotes(officialId, limit) {
    const rawId = officialId.split(":").pop() ?? "";
    if (!/^\d+$/.test(rawId)) return [];
    const deputyId = Number(rawId);
    const take = Math.min(Math.max(limit, 1), 20);

    const list = await fetchJson<{ dados: VotingSummary[] }>(
      `${BASE}/votacoes?itens=${Math.min(take * 2, 30)}&ordem=DESC&ordenarPor=dataHoraRegistro`,
    );

    const votings = list.dados.filter((voting) => voting.siglaOrgao === "PLEN");
    const settled = await Promise.allSettled(
      votings.map(async (voting) => {
        const detail = await fetchJson<{ dados: VoteEntry[] }>(
          `${BASE}/votacoes/${voting.id}/votos`,
        );
        return toVoteRecord(voting, detail.dados, deputyId);
      }),
    );

    return settled
      .filter(
        (entry): entry is PromiseFulfilledResult<VoteRecord | null> =>
          entry.status === "fulfilled",
      )
      .map((entry) => entry.value)
      .filter((record): record is VoteRecord => record !== null)
      .slice(0, take);
  },
};
