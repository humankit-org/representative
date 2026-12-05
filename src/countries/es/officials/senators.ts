import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import senatorsData from "../data/senators.json";

interface Senator {
  id: string;
  name: string;
  party: string | null;
  group: string | null;
  province: string;
}

const BY_PROVINCE = (senatorsData as unknown as { byProvince: Record<string, Senator[]> })
  .byProvince;
const UPDATED_AT = (senatorsData as unknown as { generatedAt: string }).generatedAt;

export function senatorsForProvince(province: string): Official[] {
  return (BY_PROVINCE[province] ?? []).map(
    (senator): Official => ({
      id: `es:senado:${senator.id}`,
      name: senator.name,
      role: "Senator",
      scope: "at-large",
      party: senator.party ?? undefined,
      partyLogoUrl: logoFor(senator.party),
      constituency: senator.province,
      sourceUrl: "https://www.senado.es/",
      source: "Senado de España",
      updatedAt: UPDATED_AT,
    }),
  );
}
