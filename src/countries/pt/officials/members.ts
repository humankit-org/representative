import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  constituency: string;
  constituencyKey: string;
  party: string;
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
    role: "Member of the Assembly of the Republic",
    scope: "district",
    party: member.party,
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    source: "Assembly of the Republic",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForDistrict(district: string): Official[] {
  return MEMBERS.filter((member) => member.constituency === district).map(toOfficial);
}
