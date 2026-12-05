import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import deputiesData from "../data/deputies.json";

interface Deputy {
  id: string;
  name: string;
  party: string | null;
  district: string | null;
  email: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const BY_VOIVODESHIP = (
  deputiesData as unknown as { byVoivodeship: Record<string, Deputy[]> }
).byVoivodeship;
const UPDATED_AT = (deputiesData as unknown as { generatedAt: string }).generatedAt;

export function deputiesForVoivodeship(voivodeship: string): Official[] {
  return (BY_VOIVODESHIP[voivodeship] ?? []).map(
    (deputy): Official => ({
      id: `pl:sejm:${deputy.id}`,
      name: deputy.name,
      role: "Deputy (Sejm)",
      scope: "at-large",
      party: deputy.party ?? undefined,
      partyLogoUrl: logoFor(deputy.party),
      constituency: deputy.district ?? undefined,
      photoUrl: deputy.photoUrl ?? undefined,
      contact: deputy.email ? { email: deputy.email } : undefined,
      sourceUrl: deputy.sourceUrl ?? undefined,
      source: "Sejm (10th term)",
      updatedAt: UPDATED_AT,
    }),
  );
}
