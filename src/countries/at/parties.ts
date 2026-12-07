import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/^(social democratic party of austria|spö|spoe)$/i, "Social Democratic Party of Austria"],
  [/^(austrian people's party|övp|oevp)$/i, "Austrian People's Party"],
  [/^(freedom party of austria|fpö|fpoe)$/i, "Freedom Party of Austria"],
  [/^(neos( – the new austria)?|neos)$/i, "NEOS – The New Austria"],
  [/^(the greens( – the green alternative)?|grüne|gruene)$/i, "The Greens"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
