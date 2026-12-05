import type { Official } from "@/core/types";
import mayorsData from "../data/mayors.json";
import { fold, type EsMunicipio } from "../geography";

interface Mayor {
  name: string;
  wikidataId: string;
}

const BY_NAME = (mayorsData as unknown as { byName: Record<string, Mayor> }).byName;
const UPDATED_AT = (mayorsData as unknown as { generatedAt: string }).generatedAt;

/** Best-effort mayor lookup: Wikidata covers the larger municipalities only. */
export function mayorFor(municipio: EsMunicipio): Official | null {
  const mayor = BY_NAME[fold(municipio.name)];
  if (!mayor) return null;

  return {
    id: `es:wikidata:${mayor.wikidataId}`,
    name: mayor.name,
    role: `Mayor of ${municipio.name}`,
    scope: "district",
    constituency: municipio.name,
    sourceUrl: `https://www.wikidata.org/wiki/${mayor.wikidataId}`,
    source: "Wikidata",
    updatedAt: UPDATED_AT,
  };
}
