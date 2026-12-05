import data from "./data/parties.json";

interface PartyFile {
  logos: Record<string, string>;
}

const LOGOS = (data as unknown as PartyFile).logos;

/**
 * The mayor table uses short labels, Stortinget uses full names, and the
 * government uses Stortinget's party names. Match all of them to the nine
 * national parties that have a verified Wikimedia Commons logo.
 */
const PATTERNS: Array<[RegExp, string]> = [
  [/^(arbeiderpartiet|arbeidarpartiet|ap|a)$/i, "Arbeiderpartiet"],
  [/^(høyre|hoyre|h)$/i, "Høyre"],
  [/^(fremskrittspartiet|frp)$/i, "Fremskrittspartiet"],
  [/^(sosialistisk venstreparti|sv)$/i, "Sosialistisk Venstreparti"],
  [/^(senterpartiet|sp)$/i, "Senterpartiet"],
  [/^(venstre|v)$/i, "Venstre"],
  [/^(kristelig folkeparti|krf)$/i, "Kristelig Folkeparti"],
  [/^(miljøpartiet de grønne|miljopartiet de gronne|mdg)$/i, "Miljøpartiet De Grønne"],
  [/^(rødt|rodt|r)$/i, "Rødt"],
];

export function logoFor(party?: string | null): string | undefined {
  if (!party) return undefined;

  const label = party.trim();
  for (const [pattern, canonical] of PATTERNS) {
    if (pattern.test(label)) return LOGOS[canonical];
  }
  return undefined;
}
