import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "deputies" | "senate";
  state: string;
  stateName: string;
  constituency: string;
  party: string;
  partyAbbreviation: string;
  photoUrl?: string;
  email?: string;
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
      member.chamber === "deputies"
        ? "Deputy in the Chamber of Deputies"
        : "Senator for the state",
    scope: "district",
    party: member.party,
    constituency: member.constituency,
    photoUrl: member.photoUrl,
    contact: member.email ? { email: member.email } : undefined,
    sourceUrl: member.sourceUrl,
    votesHref:
      member.chamber === "deputies"
        ? `/official/br/${encodeURIComponent(member.id)}`
        : undefined,
    source: member.chamber === "deputies" ? "Câmara dos Deputados" : "Senado Federal",
    updatedAt: DATA.generatedAt,
  };
}

export { toOfficial };

export function memberById(id: string): Official | null {
  const member = MEMBERS.find((entry) => entry.id === id);
  return member ? toOfficial(member) : null;
}

export function membersForState(
  chamber: MemberRecord["chamber"],
  states: string[],
): Official[] {
  const wanted = new Set(states);
  return MEMBERS.filter(
    (member) => member.chamber === chamber && wanted.has(member.state),
  ).map(toOfficial);
}
