import type { Official } from "@/core/types";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  king: Person | null;
  primeMinister: Person | null;
}

const DATA = executiveData as unknown as ExecutiveFile;

export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(person: Person | null, role: string): Official | null {
  if (!person) return null;
  return {
    id: `es:wikidata:${person.wikidataId}`,
    name: person.name,
    role,
    scope: "at-large",
    constituency: "Spain",
    sourceUrl: `https://www.wikidata.org/wiki/${person.wikidataId}`,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

export function king(): Official | null {
  return toOfficial(DATA.king, "King");
}

export function primeMinister(): Official | null {
  return toOfficial(DATA.primeMinister, "President of the Government");
}
