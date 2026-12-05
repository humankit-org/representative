import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * Italian party labels are inconsistent across sources: the Camera uses long
 * election-list names, the Senate short group codes, Wikipedia national party
 * names. Match by pattern rather than exact label.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/partito democratico|\bpd-idp\b|\bpd\b/i, "Partito Democratico"],
  [/movimento 5 stelle|\bm5s\b/i, "Movimento 5 Stelle"],
  [/forza italia|\bfi\b/i, "Forza Italia"],
  [/lega|\blsp\b/i, "Lega per Salvini Premier"],
  [/azione|\baz-iv\b/i, "Azione"],
  [/italia viva|\biv\b/i, "Italia Viva"],
  [/alleanza verdi|\bavs\b/i, "Alleanza Verdi e Sinistra"],
  [/südtiroler|svp/i, "Südtiroler Volkspartei"],
  [/noi moderati|\bnm\b/i, "Noi Moderati"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
