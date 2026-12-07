import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  constituency: string;
  county: string | null;
  countyKey: string | null;
  party: string;
  nationalList: boolean;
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
    role: "Member of the National Assembly",
    scope: member.nationalList ? "at-large" : "district",
    party: member.party,
    constituency: member.nationalList ? "National list" : member.constituency,
    sourceUrl: member.sourceUrl,
    source: "National Assembly of Hungary",
    updatedAt: DATA.generatedAt,
  };
}

export function districtMembersForCounty(countyKey: string): Official[] {
  return MEMBERS.filter(
    (member) => !member.nationalList && member.countyKey === countyKey,
  ).map(toOfficial);
}

export function nationalListMembers(): Official[] {
  return MEMBERS.filter((member) => member.nationalList).map(toOfficial);
}
