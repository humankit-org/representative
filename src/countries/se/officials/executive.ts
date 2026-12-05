import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

interface King {
  name: string;
  wikidataId: string;
  photoUrl: string | null;
  sourceUrl: string;
}

interface Minister {
  id: string;
  name: string;
  role: string;
  party: string | null;
  partyShort: string | null;
  photoUrl: string | null;
  sourceUrl: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  king: King;
  ministers: Minister[];
}

const DATA = executiveData as unknown as ExecutiveFile;

export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function kingOfficial(): Official {
  return {
    id: `se:wikidata:${DATA.king.wikidataId}`,
    name: DATA.king.name,
    role: "King",
    scope: "at-large",
    constituency: "Sweden",
    photoUrl: DATA.king.photoUrl ?? undefined,
    sourceUrl: DATA.king.sourceUrl,
    source: "Wikidata",
    updatedAt: DATA.generatedAt,
  };
}

function ministerOfficial(minister: Minister): Official {
  return {
    id: `se:minister:${minister.id}`,
    name: minister.name,
    role: minister.role,
    scope: "at-large",
    party: minister.party ?? undefined,
    partyLogoUrl: logoFor(minister.party),
    constituency: "Sweden",
    photoUrl: minister.photoUrl ?? undefined,
    sourceUrl: minister.sourceUrl,
    source: "Government Offices of Sweden",
    updatedAt: DATA.generatedAt,
  };
}

/** The King first, then the Prime Minister and the rest of the cabinet. */
export function governmentOfficials(): Official[] {
  return [kingOfficial(), ...DATA.ministers.map(ministerOfficial)];
}
