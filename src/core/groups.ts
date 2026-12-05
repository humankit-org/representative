import type { Level, Official, OfficialGroup } from "./types";

/**
 * Assembles groups in the order the country declared its levels, omitting
 * empty tiers. Level labels and blurbs come from the country, so adding a tier
 * is a country change rather than a core change.
 */
export function buildGroups(
  levels: Level[],
  byLevel: Partial<Record<string, Official[]>>,
): OfficialGroup[] {
  return levels
    .filter((level) => (byLevel[level.id]?.length ?? 0) > 0)
    .map((level) => ({
      id: level.id,
      title: level.label,
      blurb: level.blurb,
      officials: byLevel[level.id] ?? [],
    }));
}
