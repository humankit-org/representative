import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

const PATTERNS: Array<[RegExp, string]> = [
  [/^(bharatiya janata party|bjp)$/i, "Bharatiya Janata Party"],
  [/^(indian national congress|inc|congress)$/i, "Indian National Congress"],
  [/^(dravida munnetra kazhagam|dmk)$/i, "Dravida Munnetra Kazhagam"],
  [/^(all india trinamool congress|aitc|tmc)$/i, "All India Trinamool Congress"],
  [/^(telugu desam party|tdp)$/i, "Telugu Desam Party"],
  [/^(communist party of india \(marxist\)|cpi\(m\))$/i, "Communist Party of India (Marxist)"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
