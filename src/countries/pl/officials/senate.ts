import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import senatorsData from "../data/senators.json";

interface Senator {
  id: string;
  name: string;
  party: string | null;
  district: string | null;
  city: string | null;
}

const BY_VOIVODESHIP = (
  senatorsData as unknown as { byVoivodeship: Record<string, Senator[]> }
).byVoivodeship;
const UPDATED_AT = (senatorsData as unknown as { generatedAt: string }).generatedAt;

export function senatorsForVoivodeship(voivodeship: string): Official[] {
  return (BY_VOIVODESHIP[voivodeship] ?? []).map(
    (senator): Official => ({
      id: `pl:senat:${senator.id}`,
      name: senator.name,
      role: "Senator",
      scope: "at-large",
      party: senator.party ?? undefined,
      partyLogoUrl: logoFor(senator.party),
      constituency: [senator.district, senator.city].filter(Boolean).join(" · ") || undefined,
      sourceUrl: "https://www.senat.gov.pl/",
      source: "Senat (10th term)",
      updatedAt: UPDATED_AT,
    }),
  );
}
