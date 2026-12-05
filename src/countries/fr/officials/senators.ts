import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import senatorsData from "../data/senators.json";

interface Senator {
  id: string;
  name: string;
  group: string | null;
  department: string;
  departmentCode: string;
  email: string | null;
}

const BY_DEPARTMENT = (
  senatorsData as unknown as { byDepartment: Record<string, Senator[]> }
).byDepartment;
const UPDATED_AT = (senatorsData as unknown as { generatedAt: string }).generatedAt;

export function senatorsFor(departmentCode: string): Official[] {
  return (BY_DEPARTMENT[departmentCode] ?? []).map(
    (senator): Official => ({
      id: `fr:senat:${senator.id}`,
      name: senator.name,
      role: "Senator",
      scope: "district",
      party: senator.group ?? undefined,
      partyLogoUrl: logoFor(senator.group),
      constituency: senator.department,
      contact: senator.email ? { email: senator.email } : undefined,
      sourceUrl: "https://www.senat.fr/senateurs/",
      source: "Sénat",
      updatedAt: UPDATED_AT,
    }),
  );
}
