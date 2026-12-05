import type { Official } from "@/core/types";
import mayorsData from "../data/mayors.json";
import { parentCommune, titleCase } from "../geography";

interface Mayor {
  name: string;
  commune: string;
  departmentCode: string;
}

const BY_COMMUNE = (mayorsData as unknown as { byCommune: Record<string, Mayor> }).byCommune;
const UPDATED_AT = (mayorsData as unknown as { generatedAt: string }).generatedAt;

export function mayorFor(communeCode: string): Official | null {
  const mayor = BY_COMMUNE[communeCode] ?? BY_COMMUNE[parentCommune(communeCode)];
  if (!mayor) return null;

  return {
    id: `fr:rne:mayor:${communeCode}`,
    name: titleCase(mayor.name),
    role: `Mayor of ${titleCase(mayor.commune)}`,
    scope: "district",
    constituency: titleCase(mayor.commune),
    source: "Répertoire national des élus",
    updatedAt: UPDATED_AT,
  };
}
