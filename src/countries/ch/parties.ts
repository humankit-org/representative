import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/^(swiss people's party|svp|udc)$/i, "Swiss People's Party"],
  [/^(social democratic party|sp|pss)$/i, "Social Democratic Party"],
  [/^(fdp\.the liberals|fdp|plr)$/i, "FDP.The Liberals"],
  [/^(the centre|centre|die mitte|le centre|m-e)$/i, "The Centre"],
  [/^(green party|greens|les vert-e-s|gps)$/i, "Green Party"],
  [/^(green liberal party|glp|pvl)$/i, "Green Liberal Party"],
  [/^(evangelical people's party|evp|pev)$/i, "Evangelical People's Party"],
  [/^(geneva citizens' movement|mcg)$/i, "Geneva Citizens' Movement"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
