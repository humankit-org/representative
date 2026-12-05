import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
  party: string;
  role: string;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const DATA = executiveData as unknown as {
  generatedAt: string;
  president: Person | null;
  vicePresident: Person | null;
};

export const EXECUTIVE_SOURCE = {
  source: (executiveData as unknown as { source: string }).source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(person: Person | null): Official | null {
  if (!person) return null;
  return {
    id: `us:${person.role === "President" ? "president" : "vice-president"}:${person.wikidataId}`,
    name: person.name,
    role: person.role,
    scope: "at-large",
    party: person.party,
    partyLogoUrl: logoFor(person.party),
    constituency: "United States",
    photoUrl: person.photoUrl ?? undefined,
    sourceUrl: person.sourceUrl ?? undefined,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

export function president(): Official | null {
  return toOfficial(DATA.president);
}

export function vicePresident(): Official | null {
  return toOfficial(DATA.vicePresident);
}
