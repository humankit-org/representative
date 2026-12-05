import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * Labels come from three places: Tweede Kamer abbreviations, full party names
 * in the OData export, and the shorter national-party labels used by the
 * European Parliament delegation page.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/\bd66\b|democraten 66|democrats 66/i, "D66"],
  [/\bvvd\b|volkspartij voor vrijheid/i, "VVD"],
  [/\bpro\b|progressief nederland/i, "PRO"],
  [/\bpvv\b|partij voor de vrijheid/i, "PVV"],
  [/\bcda\b|christen-democratisch app/i, "CDA"],
  [/\bja21\b/i, "JA21"],
  [/\bfvd\b|forum voor democratie/i, "FVD"],
  [/\bdenk\b/i, "DENK"],
  [/\bpvdd\b|partij voor de dieren/i, "PvdD"],
  [/\bbbb\b|boerburgerbeweging/i, "BBB"],
  [/\bsp\b|socialistische partij/i, "SP"],
  [/christenunie|\bcu\b/i, "ChristenUnie"],
  [/\bsgp\b|staatkundig gereformeerde/i, "SGP"],
  [/50plus/i, "50PLUS"],
  [/\bvolt\b/i, "Volt"],
  [/\bpvda\b|partij van de arbeid/i, "PvdA"],
  [/\bgl\b|groenlinks/i, "GL"],
  [/\bnsc\b|nieuw sociaal contract/i, "NSC"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0] ?? party;
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(base)) return LOGOS[canonical];
  }
  return undefined;
}
