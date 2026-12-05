import type { Official } from "@/core/types";
import mayorsData from "../data/mayors.json";
import { fold, type ItComune } from "../geography";

interface Mayor {
  name: string;
  wikidataId: string;
}

const BY_CODE = (mayorsData as unknown as { byCode: Record<string, Mayor> }).byCode;
const BY_NAME = (mayorsData as unknown as { byName: Record<string, Mayor> }).byName;
const UPDATED_AT = (mayorsData as unknown as { generatedAt: string }).generatedAt;

/**
 * Best-effort mayor lookup. Wikidata covers the larger comuni only, so this
 * returns null for most small municipalities.
 */
export function mayorFor(comune: ItComune): Official | null {
  const mayor = BY_CODE[comune.code] ?? BY_NAME[fold(comune.name)];
  if (!mayor) return null;

  return {
    id: `it:wikidata:${mayor.wikidataId}`,
    name: mayor.name,
    role: `Mayor of ${comune.name}`,
    scope: "district",
    constituency: comune.name,
    sourceUrl: `https://www.wikidata.org/wiki/${mayor.wikidataId}`,
    source: "Wikidata",
    updatedAt: UPDATED_AT,
  };
}
