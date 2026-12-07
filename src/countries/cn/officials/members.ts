import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  delegation: string;
  constituency: string;
  sourceUrl: string;
}

interface MemberFile {
  generatedAt: string;
  source: string;
  note: string;
  members: MemberRecord[];
}

const DATA = memberData as unknown as MemberFile;
export const MEMBERS = DATA.members;
export const MEMBER_NOTE = DATA.note;
export const MEMBER_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(member: MemberRecord): Official {
  return {
    id: member.id,
    name: member.name,
    role: "Deputy to the National People's Congress",
    scope: "district",
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    source: "National People's Congress",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForDelegation(delegations: string[]): Official[] {
  const wanted = new Set(delegations);
  return MEMBERS.filter((member) => wanted.has(member.delegation)).map(toOfficial);
}
