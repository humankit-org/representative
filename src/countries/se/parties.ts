import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * Riksdagen uses short codes, the cabinet and the European Parliament use
 * names. Match both to the eight national parties with a verified logo.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/^(socialdemokraterna|arbetarepartiet-socialdemokraterna|s)$/i, "Socialdemokraterna"],
  [/^(moderaterna|moderate party|m)$/i, "Moderaterna"],
  [/^(sverigedemokraterna|sweden democrats|sd)$/i, "Sverigedemokraterna"],
  [/^(centerpartiet|centre party|center party|c)$/i, "Centerpartiet"],
  [/^(vänsterpartiet|vansterpartiet|left party|v)$/i, "Vänsterpartiet"],
  [/^(kristdemokraterna|christian democrats|kd)$/i, "Kristdemokraterna"],
  [/^(miljöpartiet de gröna|miljopartiet de grona|green party|mp)$/i, "Miljöpartiet de gröna"],
  [/^(liberalerna|liberals|l)$/i, "Liberalerna"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
