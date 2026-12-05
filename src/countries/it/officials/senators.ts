import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import senatorsData from "../data/senators.json";

interface Senator {
  id: string;
  name: string;
  party: string | null;
  region: string;
}

const BY_REGION = (senatorsData as unknown as { byRegion: Record<string, Senator[]> }).byRegion;
const UPDATED_AT = (senatorsData as unknown as { generatedAt: string }).generatedAt;

export function senatorsForRegion(region: string): Official[] {
  return (BY_REGION[region] ?? []).map(
    (senator): Official => ({
      id: `it:senato:${senator.id}`,
      name: senator.name,
      role: "Senator",
      scope: "at-large",
      party: senator.party ?? undefined,
      partyLogoUrl: logoFor(senator.party),
      constituency: senator.region,
      sourceUrl: "https://www.senato.it/",
      source: "Senato della Repubblica",
      updatedAt: UPDATED_AT,
    }),
  );
}
