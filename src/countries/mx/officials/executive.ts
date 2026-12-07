import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

interface PresidentRecord {
  id: string;
  name: string;
  role: string;
  party: string;
  termStart: string;
  sourceUrl: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  note: string;
  president: PresidentRecord;
}

const DATA = executiveData as unknown as ExecutiveFile;
export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

export function governmentOfficials(): Official[] {
  const president = DATA.president;
  return [
    {
      id: president.id,
      name: president.name,
      role: president.role,
      scope: "at-large",
      party: president.party,
      partyLogoUrl: logoFor(president.party),
      sourceUrl: president.sourceUrl,
      source: "Presidencia de la República",
      updatedAt: DATA.generatedAt,
    },
  ];
}
