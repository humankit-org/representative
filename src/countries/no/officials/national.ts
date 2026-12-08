import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import stortingData from "../data/storting.json";

export interface MemberRecord {
  id: string;
  name: string;
  party: string | null;
  partyShort: string | null;
  constituency: string | null;
  email: string | null;
  substitute: boolean;
  substituteFor: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

interface StortingFile {
  generatedAt: string;
  source: string;
  period: string;
  members: MemberRecord[];
}

const DATA = stortingData as unknown as StortingFile;
export const MEMBERS = DATA.members;
export const STORTING_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(member: MemberRecord): Official {
  return {
    id: `no:storting:${member.id}`,
    name: member.name,
    role: member.substitute ? "Substitute Member of the Storting" : "Member of the Storting",
    scope: "district",
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency ?? undefined,
    photoUrl: member.photoUrl ?? undefined,
    contact: member.email ? { email: member.email } : undefined,
    sourceUrl: member.sourceUrl ?? undefined,
    votesHref: `/official/no/${encodeURIComponent(`no:storting:${member.id}`)}`,
    source: "Stortinget",
    updatedAt: DATA.generatedAt,
  };
}

export { toOfficial };

export function memberById(id: string): Official | null {
  const member = MEMBERS.find((entry) => `no:storting:${entry.id}` === id);
  return member ? toOfficial(member) : null;
}

/**
 * Norway's 19 constituencies are multi-member. Every MP elected there
 * represents the whole constituency, so all of them are returned.
 */
export function membersForConstituency(constituency?: string | null): Official[] {
  if (!constituency) return [];
  return MEMBERS.filter((member) => member.constituency === constituency).map(toOfficial);
}
