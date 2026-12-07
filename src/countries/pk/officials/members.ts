import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "national-assembly" | "senate";
  constituency: string;
  province: string | null;
  provinceKey: string | null;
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
    role:
      member.chamber === "national-assembly"
        ? "Member of the National Assembly"
        : "Senator",
    scope: member.province ? "district" : "at-large",
    party: member.party,
    constituency: member.province ? member.constituency : "Reserved seat",
    sourceUrl: member.sourceUrl,
    source: member.chamber === "national-assembly" ? "National Assembly" : "Senate of Pakistan",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForProvince(
  chamber: MemberRecord["chamber"],
  province: string,
): Official[] {
  return MEMBERS.filter(
    (member) => member.chamber === chamber && member.province === province,
  ).map(toOfficial);
}

export function reservedMembers(): Official[] {
  return MEMBERS.filter(
    (member) => member.chamber === "national-assembly" && !member.province,
  ).map(toOfficial);
}
