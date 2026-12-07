import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import executiveData from "../data/executive.json";

export interface ExecutiveMember {
  id: string;
  personNumber: number;
  name: string;
  party: string;
  partyAbbreviation: string;
  role: string;
  department?: string;
  canton: string;
  sourceUrl: string;
}

interface ExecutiveFile {
  generatedAt: string;
  source: string;
  note: string;
  councillors: ExecutiveMember[];
  chancellor: ExecutiveMember;
}

const DATA = executiveData as unknown as ExecutiveFile;
export const EXECUTIVE_NOTE = DATA.note;
export const EXECUTIVE_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(member: ExecutiveMember): Official {
  const role = member.department
    ? `${member.role} · ${member.department}`
    : member.role;
  return {
    id: member.id,
    name: member.name,
    role,
    scope: "at-large",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    sourceUrl: member.sourceUrl,
    source: "Swiss Federal Council",
    updatedAt: DATA.generatedAt,
  };
}

export function governmentOfficials(): Official[] {
  return [...DATA.councillors, DATA.chancellor].map(toOfficial);
}
