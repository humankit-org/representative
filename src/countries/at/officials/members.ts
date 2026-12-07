import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  personId: string;
  name: string;
  chamber: "national" | "federal";
  state: string | null;
  stateName: string | null;
  constituency: string;
  party: string;
  partyAbbreviation: string;
  photoUrl?: string;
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
      member.chamber === "national"
        ? "Member of the National Council"
        : "Member of the Federal Council",
    scope: member.state ? "district" : "at-large",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency,
    photoUrl: member.photoUrl,
    sourceUrl: member.sourceUrl,
    source: "Parliament Austria",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForStates(
  chamber: MemberRecord["chamber"],
  states: string[],
): Official[] {
  const wanted = new Set(states);
  return MEMBERS.filter(
    (member) => member.chamber === chamber && member.state && wanted.has(member.state),
  ).map(toOfficial);
}

export function federalListMembers(): Official[] {
  return MEMBERS.filter((member) => member.chamber === "national" && !member.state).map(toOfficial);
}
