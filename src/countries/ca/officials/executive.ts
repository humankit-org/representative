import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

interface Person {
  name: string;
  wikidataId: string;
  party: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  king: Person;
  governorGeneral: Person;
  primeMinister: Person;
}

const DATA = executiveData as unknown as ExecutiveFile;

export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(person: Person, role: string): Official {
  return {
    id: `ca:wikidata:${person.wikidataId}`,
    name: person.name,
    role,
    scope: "at-large",
    party: person.party ?? undefined,
    partyLogoUrl: logoFor(person.party),
    constituency: "Canada",
    photoUrl: person.photoUrl ?? undefined,
    sourceUrl: person.sourceUrl ?? undefined,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

export function king(): Official {
  return toOfficial(DATA.king, "King");
}

export function governorGeneral(): Official {
  return toOfficial(DATA.governorGeneral, "Governor General");
}

export function primeMinister(): Official {
  return toOfficial(DATA.primeMinister, "Prime Minister");
}

export function governmentOfficials(): Official[] {
  return [king(), governorGeneral(), primeMinister()];
}
