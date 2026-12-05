import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
  party?: string | null;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  monarch: Person | null;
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
    id: `nl:wikidata:${person.wikidataId}`,
    name: person.name,
    role,
    scope: "at-large",
    party: person.party ?? undefined,
    partyLogoUrl: logoFor(person.party),
    constituency: "The Netherlands",
    sourceUrl: `https://www.wikidata.org/wiki/${person.wikidataId}`,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

export function monarch(): Official | null {
  return toOfficial(DATA.monarch, "King");
}

export function primeMinister(): Official | null {
  return toOfficial(DATA.primeMinister, "Prime Minister");
}
