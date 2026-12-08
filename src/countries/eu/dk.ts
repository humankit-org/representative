import type { Official } from "@/core/types";
import { logoFor } from "@/countries/dk/parties";
import mepsData from "./data/meps-dk.json";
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

/**
 * Danish MEPs are elected nationally, so this list is identical for every
 * postcode in Denmark. That is why scope is "at-large".
 */
export function danishMeps(): Official[] {
  return MEPS.map(
    (mep): Official => ({
      id: `eu:dk:${mep.id}`,
      name: mep.name,
      role: "Member of the European Parliament",
      scope: "at-large",
      party: `${mep.party} · ${mep.epGroup}`,
      partyLogoUrl: logoFor(mep.party),
      constituency: "All of Denmark",
      sourceUrl: SOURCE_URL,
      votesHref: mepHref(`eu:dk:${mep.id}`),
      photoUrl: mepPhoto(`eu:dk:${mep.id}`),
      source: "European Parliament term list",
      updatedAt: UPDATED_AT,
    }),
  ).sort((a, b) => a.name.localeCompare(b.name, "da"));
}
