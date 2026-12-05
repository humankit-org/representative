import type { Official } from "@/core/types";
import mepsData from "./data/meps-de.json";

interface MepRecord {
  id: string;
  name: string;
  party: string | null;
  sourceUrl: string | null;
}

const MEPS = (mepsData as unknown as { meps: MepRecord[] }).meps;
const UPDATED_AT = (mepsData as unknown as { generatedAt: string }).generatedAt;

/**
 * Germany elects 96 MEPs from national and state lists. They all represent
 * every German voter, so scope is "at-large".
 */
export function germanMeps(): Official[] {
  return MEPS.map(
    (mep): Official => ({
      id: `eu:de:${mep.id}`,
      name: mep.name,
      role: "Member of the European Parliament",
      category: "supranational",
      scope: "at-large",
      party: mep.party ?? undefined,
      constituency: "All of Germany",
      sourceUrl: mep.sourceUrl ?? undefined,
      source: "abgeordnetenwatch (CC0)",
      updatedAt: UPDATED_AT,
    }),
  ).sort((a, b) => a.name.localeCompare(b.name, "de"));
}
