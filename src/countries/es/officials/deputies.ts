import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import deputiesData from "../data/deputies.json";

interface Deputy {
  id: string;
  name: string;
  party: string | null;
  group: string | null;
  province: string;
}

const BY_PROVINCE = (deputiesData as unknown as { byProvince: Record<string, Deputy[]> })
  .byProvince;
const UPDATED_AT = (deputiesData as unknown as { generatedAt: string }).generatedAt;

export function deputiesForProvince(province: string): Official[] {
  return (BY_PROVINCE[province] ?? []).map(
    (deputy): Official => ({
      id: `es:congreso:${deputy.id}`,
      name: deputy.name,
      role: "Deputy (Congreso de los Diputados)",
      scope: "at-large",
      party: deputy.party ?? undefined,
      partyLogoUrl: logoFor(deputy.party),
      constituency: deputy.province,
      sourceUrl:
        "https://www.congreso.es/es/busqueda-de-diputados?p_p_id=diputadomodule",
      source: "Congreso de los Diputados (XV legislature)",
      updatedAt: UPDATED_AT,
    }),
  );
}
