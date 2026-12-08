import type { Official } from "@/core/types";
import { logoFor } from "@/countries/de/parties";
import mepsData from "./data/meps-de.json";
import { mepHref, mepPhoto } from "./votes-href";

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
      scope: "at-large",
      party: mep.party ?? undefined,
      partyLogoUrl: logoFor(mep.party),
      constituency: "All of Germany",
      sourceUrl: mep.sourceUrl ?? undefined,
      votesHref: mepHref(`eu:de:${mep.id}`),
      photoUrl: mepPhoto(`eu:de:${mep.id}`),
      source: "abgeordnetenwatch (CC0)",
      updatedAt: UPDATED_AT,
    }),
  ).sort((a, b) => a.name.localeCompare(b.name, "de"));
}
