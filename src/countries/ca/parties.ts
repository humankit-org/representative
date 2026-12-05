import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/quebec liberal|parti lib[eé]ral du qu[eé]bec/i, "Quebec Liberal"],
  [/ontario liberal/i, "Ontario Liberal"],
  [/ontario progressive conservative|progressive conservative party of ontario/i, "Ontario PC"],
  [/united conservative/i, "UCP"],
  [/coalition avenir|\bcaq\b/i, "CAQ"],
  [/parti qu[eé]b[eé]cois|\bpq\b/i, "PQ"],
  [/bloc/i, "Bloc Québécois"],
  [/new democratic|\bndp\b/i, "NDP"],
  [/green/i, "Green"],
  [/^liberal$|liberal party of canada/i, "Liberal"],
  [/^conservative$|conservative party of canada/i, "Conservative"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
