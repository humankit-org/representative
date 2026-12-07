import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "national-assembly" | "ncop";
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
      member.chamber === "national-assembly"
        ? "Member of the National Assembly"
        : "Permanent delegate to the National Council of Provinces",
    scope: member.province ? "district" : "at-large",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    source: "Parliament of South Africa",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForProvince(
  chamber: MemberRecord["chamber"],
  provinces: string[],
): Official[] {
  const wanted = new Set(provinces);
  return MEMBERS.filter(
    (member) => member.chamber === chamber && member.province && wanted.has(member.province),
  ).map(toOfficial);
}

export function nationalListMembers(): Official[] {
  return MEMBERS.filter(
    (member) => member.chamber === "national-assembly" && !member.province,
  ).map(toOfficial);
}
