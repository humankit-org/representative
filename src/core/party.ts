export interface PartyLogoMap {
  aliases: Record<string, string>;
  logos: Record<string, string>;
}

/**
 * Resolves a party logo for a label as stored in a country's data. MEPs carry
 * "National party · EP group", so only the part before the separator is used.
 * The alias and logo tables belong to the country, not to core.
 */
export function partyLogoUrl(
  party: string | null | undefined,
  map: PartyLogoMap,
): string | undefined {
  if (!party) return undefined;

  const base = party.split(" · ")[0]?.trim();
  if (!base) return undefined;

  const canonical = map.aliases[base] ?? base;
  return map.logos[canonical];
}
