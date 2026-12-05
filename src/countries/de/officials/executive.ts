import type { Official } from "@/core/types";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  chancellor: Person | null;
  president: Person | null;
  premiers: Record<string, Person>;
}

const DATA = executiveData as unknown as ExecutiveFile;
const UPDATED_AT = DATA.generatedAt;

export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: UPDATED_AT,
};

function toOfficial(
  person: Person | null,
  role: string,
  category: Official["category"],
): Official | null {
  if (!person) return null;
  return {
    id: `de:wikidata:${person.wikidataId}`,
    name: person.name,
    role,
    category,
    scope: "at-large",
    constituency: "Germany",
    sourceUrl: `https://www.wikidata.org/wiki/${person.wikidataId}`,
    source: "Wikidata",
    updatedAt: UPDATED_AT,
  };
}

export function federalChancellor(): Official | null {
  return toOfficial(DATA.chancellor, "Federal Chancellor", "government");
}

export function federalPresident(): Official | null {
  return toOfficial(DATA.president, "Federal President", "government");
}

export function statePremier(state: string): Official | null {
  const premier = toOfficial(DATA.premiers[state], "Minister-President", "regional");
  if (!premier) return null;
  return {
    ...premier,
    role: `Minister-President of ${state}`,
    constituency: state,
    scope: "district",
  };
}
