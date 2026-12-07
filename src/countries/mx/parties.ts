import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/^(morena|movimiento regeneración nacional)$/i, "Morena"],
  [/^(national action party|pan)$/i, "National Action Party"],
  [/^(institutional revolutionary party|pri)$/i, "Institutional Revolutionary Party"],
  [/^(ecologist green party of mexico|pvem)$/i, "Ecologist Green Party of Mexico"],
  [/^(labor party|pt)$/i, "Labor Party"],
  [/^(citizens' movement|mc)$/i, "Citizens' Movement"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
