import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import { fold } from "../geography";
import deputiesData from "../data/deputies.json";

interface Deputy {
  id: string;
  name: string;
  party: string | null;
  coverage: string;
  region: string;
  sourceUrl: string | null;
}

const BY_REGION = (deputiesData as unknown as { byRegion: Record<string, Deputy[]> }).byRegion;
const UPDATED_AT = (deputiesData as unknown as { generatedAt: string }).generatedAt;

export function deputiesForRegion(region: string): Official[] {
  const list = BY_REGION[region] ?? BY_REGION[fold(region)] ?? [];
  return list.map(
    (deputy): Official => ({
      id: `it:camera:${deputy.id}`,
      name: deputy.name,
      role: "Deputy (Camera dei Deputati)",
      scope: "at-large",
      party: deputy.party ?? undefined,
      partyLogoUrl: logoFor(deputy.party),
      constituency: deputy.coverage,
      sourceUrl: deputy.sourceUrl ?? "https://www.camera.it/leg19/",
      source: "Camera dei Deputati (XIX legislature)",
      updatedAt: UPDATED_AT,
    }),
  );
}
