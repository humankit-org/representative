import type { Official } from "./types";
import type { VoteRecord } from "./votes-config";

export interface VotesProvider {
  /** Human-readable chamber name for the detail page. */
  sourceLabel: string;
  /** Optional note shown above the vote list. */
  note?: string;
  /** Resolve an official by the id used in the URL. */
  findOfficial(id: string): Promise<Official | null> | Official | null;
  /** Most recent recorded votes for that official, newest first. */
  getRecentVotes(officialId: string, limit: number): Promise<VoteRecord[]>;
}

const PROVIDERS: Record<string, () => Promise<VotesProvider>> = {
  gb: () => import("@/countries/gb/votes").then((module) => module.votes),
  br: () => import("@/countries/br/votes").then((module) => module.votes),
  se: () => import("@/countries/se/votes").then((module) => module.votes),
  us: () => import("@/countries/us/votes").then((module) => module.votes),
  dk: () => import("@/countries/dk/votes").then((module) => module.votes),
  eu: () => import("@/countries/eu/votes").then((module) => module.votes),
  fr: () => import("@/countries/fr/votes").then((module) => module.votes),
  nl: () => import("@/countries/nl/votes").then((module) => module.votes),
  no: () => import("@/countries/no/votes").then((module) => module.votes),
  ca: () => import("@/countries/ca/votes").then((module) => module.votes),
  de: () => import("@/countries/de/votes").then((module) => module.votes),
  it: () => import("@/countries/it/votes").then((module) => module.votes),
  jp: () => import("@/countries/jp/votes").then((module) => module.votes),
};

export async function getVotesProvider(
  country: string,
): Promise<VotesProvider | null> {
  const load = PROVIDERS[country];
  return load ? load() : null;
}

export async function getVotesLabel(country: string): Promise<string | null> {
  const provider = await getVotesProvider(country);
  return provider?.sourceLabel ?? null;
}

export async function getVotesNote(country: string): Promise<string | null> {
  const provider = await getVotesProvider(country);
  return provider?.note ?? null;
}

export async function findOfficial(
  country: string,
  id: string,
): Promise<Official | null> {
  const provider = await getVotesProvider(country);
  return provider ? provider.findOfficial(id) : null;
}

export async function getRecentVotes(
  country: string,
  officialId: string,
  limit = 10,
): Promise<VoteRecord[]> {
  const provider = await getVotesProvider(country);
  if (!provider) return [];
  return provider.getRecentVotes(officialId, limit);
}
