import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * Spanish party labels are abbreviations in the chamber data and full names in
 * the MEP data, so match by pattern.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/\bpp\b|partido popular|people's party/i, "Partido Popular"],
  [/psoe|psc|psdeg|pse-ee|spanish socialist|socialistes/i, "PSOE"],
  [/vox/i, "Vox"],
  [/sumar/i, "Sumar"],
  [/podemos/i, "Podemos"],
  [/\berc\b|esquerra|republican left/i, "ERC"],
  [/\bpnv\b|eaj-pnv|nacionalista vasco|basque nationalist/i, "PNV"],
  [/\bbng\b|bloque nacionalista|galician nationalist/i, "BNG"],
  [/coalici[oó]n canaria|\bcc\b|canarian coalition/i, "Coalición Canaria"],
  [/\bupn\b|navarrese people/i, "UPN"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
