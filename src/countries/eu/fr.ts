import type { Official } from "@/core/types";
import { logoFor } from "@/countries/fr/parties";
import mepsData from "./data/meps-fr.json";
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

export function frenchMeps(): Official[] {
  return MEPS.map(
    (mep): Official => ({
      id: `eu:fr:${mep.id}`,
      name: mep.name,
      role: "Member of the European Parliament",
      scope: "at-large",
      party: `${mep.party} · ${mep.epGroup}`,
      partyLogoUrl: logoFor(mep.party),
      constituency: "All of France",
      sourceUrl: SOURCE_URL,
      votesHref: mepHref(`eu:fr:${mep.id}`),
      photoUrl: mepPhoto(`eu:fr:${mep.id}`),
      source: "European Parliament term list",
      updatedAt: UPDATED_AT,
    }),
  ).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
