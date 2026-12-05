import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import deputiesData from "../data/deputies.json";

interface Deputy {
  id: string;
  name: string;
  group: string | null;
  groupShort: string | null;
  department: string;
  departmentCode: string;
  circoCode: string;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const BY_CIRCO = (deputiesData as unknown as { byCirco: Record<string, Deputy> }).byCirco;
const UPDATED_AT = (deputiesData as unknown as { generatedAt: string }).generatedAt;

export function deputyFor(circoCode: string): Official | null {
  const deputy = BY_CIRCO[circoCode];
  if (!deputy) return null;

  return {
    id: `fr:an:${deputy.id}`,
    name: deputy.name,
    role: "Deputy (Assemblée nationale)",
    scope: "district",
    party: deputy.group ?? undefined,
    partyLogoUrl: logoFor(deputy.group),
    constituency: `${deputy.circoCode} · ${deputy.department}`,
    photoUrl: deputy.photoUrl ?? undefined,
    sourceUrl: deputy.sourceUrl ?? undefined,
    source: "Assemblée nationale (17e législature)",
    updatedAt: UPDATED_AT,
  };
}
