import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  seatCode: string;
  constituency: string;
  state: string;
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
    role: "Member of the Dewan Rakyat",
    scope: "district",
    party: member.party,
    constituency: `${member.constituency} (${member.seatCode})`,
    sourceUrl: member.sourceUrl,
    source: "Parliament of Malaysia",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForState(state: string): Official[] {
  return MEMBERS.filter((member) => member.state === state).map(toOfficial);
}
