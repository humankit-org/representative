import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/labour/i, "Labour"],
  [/liberal democrat/i, "Liberal Democrats"],
  [/scottish national|\bsnp\b/i, "Scottish National Party"],
  [/green/i, "Green Party"],
  [/reform uk/i, "Reform UK"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
