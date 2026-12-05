import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * Polish party labels are club abbreviations in the Sejm data, committee names
 * in the Senate data and full names in the MEP data.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/prawo i sprawiedliwo|law and justice|\bpis\b/i, "PiS"],
  [/platforma obywatelska|civic platform|koalicja obywatelska|\bko\b/i, "Platforma Obywatelska"],
  [/polska ?2050|poland 2050|trzecia droga|third way|\btd\b/i, "Polska 2050"],
  [/stronnictwo ludowe|people's party|\bpsl\b/i, "PSL"],
  [/konfederacja|confederation/i, "Konfederacja"],
  [/nowa lewica|\blewica\b|the left/i, "Nowa Lewica"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
