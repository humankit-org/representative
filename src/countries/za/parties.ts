import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/^(african national congress|anc)$/i, "African National Congress"],
  [/^(economic freedom fighters|eff)$/i, "Economic Freedom Fighters"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
