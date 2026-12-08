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
  return deputy ? toOfficial(deputy) : null;
}

export function toOfficial(deputy: Deputy): Official {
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
    votesHref: `/official/fr/${encodeURIComponent(`fr:an:${deputy.id}`)}`,
    source: "Assemblée nationale (17e législature)",
    updatedAt: UPDATED_AT,
  };
}

export function deputyById(id: string): Official | null {
  const deputy = Object.values(BY_CIRCO).find((entry) => `fr:an:${entry.id}` === id);
  return deputy ? toOfficial(deputy) : null;
}
