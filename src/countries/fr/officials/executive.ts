import type { Official } from "@/core/types";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  president: Person | null;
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
    id: `fr:wikidata:${person.wikidataId}`,
    name: person.name,
    role,
    scope: "at-large",
    constituency: "France",
    sourceUrl: `https://www.wikidata.org/wiki/${person.wikidataId}`,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

export function president(): Official | null {
  return toOfficial(DATA.president, "President of the Republic");
}

export function primeMinister(): Official | null {
  return toOfficial(DATA.primeMinister, "Prime Minister");
}
