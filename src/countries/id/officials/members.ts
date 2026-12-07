import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  province: string;
  provinceKey: string;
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
    role: "Member of the Dewan Perwakilan Rakyat",
    scope: "district",
    party: member.party,
    constituency: member.province,
    sourceUrl: member.sourceUrl,
    source: "Dewan Perwakilan Rakyat",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForProvince(province: string): Official[] {
  return MEMBERS.filter((member) => member.province === province).map(toOfficial);
}
