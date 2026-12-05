import type { Official } from "@/core/types";
import mayorsData from "../data/mayors.json";

interface Mayor {
  name: string;
  wikidataId: string;
}

const MAYORS = (mayorsData as unknown as { byKommune: Record<string, Mayor> }).byKommune;
const UPDATED_AT = (mayorsData as unknown as { generatedAt: string }).generatedAt;

export const MAYOR_SOURCE = {
  source: (mayorsData as unknown as { source: string }).source,
  generatedAt: UPDATED_AT,
};

export function mayorFor(kommune: string): Official | null {
  const mayor = MAYORS[kommune];
  if (!mayor) return null;

  return {
    id: `dk:wikidata:${mayor.wikidataId}`,
    name: mayor.name,
    role: `Mayor of ${kommune}`,
    category: "local",
    scope: "district",
    constituency: kommune,
    sourceUrl: `https://www.wikidata.org/wiki/${mayor.wikidataId}`,
    source: "Wikidata",
    updatedAt: UPDATED_AT,
  };
}
