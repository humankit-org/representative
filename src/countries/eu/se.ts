import type { Official } from "@/core/types";
import { logoFor } from "@/countries/se/parties";
import mepsData from "./data/meps-se.json";
import { mepHref, mepPhoto } from "./votes-href";

interface MepRecord {
  id: string;
  name: string;
  party: string;
  epGroup: string;
}

const MEPS = (mepsData as unknown as { meps: MepRecord[] }).meps;
const UPDATED_AT = (mepsData as unknown as { generatedAt: string }).generatedAt;
const SOURCE_URL = (mepsData as unknown as { source: string }).source;

export function swedishMeps(): Official[] {
  return MEPS.map(
    (mep): Official => ({
      id: `eu:se:${mep.id}`,
      name: mep.name,
      role: "Member of the European Parliament",
      scope: "at-large",
      party: `${mep.party} · ${mep.epGroup}`,
      partyLogoUrl: logoFor(mep.party),
      constituency: "All of Sweden",
      sourceUrl: SOURCE_URL,
      votesHref: mepHref(`eu:se:${mep.id}`),
      photoUrl: mepPhoto(`eu:se:${mep.id}`),
      source: "European Parliament term list",
      updatedAt: UPDATED_AT,
    }),
  ).sort((a, b) => a.name.localeCompare(b.name, "sv"));
}
