import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import riksdagData from "../data/riksdag.json";

export interface MemberRecord {
  id: string;
  name: string;
  party: string | null;
  partyShort: string | null;
  constituency: string | null;
  substitute: boolean;
  email: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

interface RiksdagFile {
  generatedAt: string;
  source: string;
  period: string;
  note: string;
  members: MemberRecord[];
}

const DATA = riksdagData as unknown as RiksdagFile;
export const MEMBERS = DATA.members;
export const RIKSDAG_NOTE = DATA.note;
export const RIKSDAG_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(member: MemberRecord): Official {
  return {
    id: `se:riksdag:${member.id}`,
    name: member.name,
    role: member.substitute ? "Substitute Member of the Riksdag" : "Member of the Riksdag",
    scope: "district",
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency ?? undefined,
    photoUrl: member.photoUrl ?? undefined,
    contact: member.email ? { email: member.email } : undefined,
    sourceUrl: member.sourceUrl ?? undefined,
    source: "Riksdagen",
    updatedAt: DATA.generatedAt,
  };
}

/**
 * Sweden's 29 constituencies are multi-member. Every member elected there
 * represents the whole constituency, so all of them are returned.
 */
export function membersForConstituency(constituency?: string | null): Official[] {
  if (!constituency) return [];
  return MEMBERS.filter((member) => member.constituency === constituency).map(toOfficial);
}
