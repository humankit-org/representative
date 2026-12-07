import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "house" | "senate";
  province: string | null;
  provinceName: string | null;
  constituency: string;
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
      member.chamber === "house"
        ? member.constituency === "Party list"
          ? "Party-list member of the House of Representatives"
          : "Member of the House of Representatives"
        : "Senator",
    scope: member.province ? "district" : "at-large",
    party: member.party,
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    source: member.chamber === "house" ? "House of Representatives" : "Senate of Thailand",
    updatedAt: DATA.generatedAt,
  };
}

export function constituencyMembers(provinces: string[]): Official[] {
  const wanted = new Set(provinces);
  return MEMBERS.filter(
    (member) =>
      member.chamber === "house" && member.province && wanted.has(member.province),
  ).map(toOfficial);
}

export function partyListMembers(): Official[] {
  return MEMBERS.filter(
    (member) => member.chamber === "house" && !member.province,
  ).map(toOfficial);
}

export function senators(): Official[] {
  return MEMBERS.filter((member) => member.chamber === "senate").map(toOfficial);
}
