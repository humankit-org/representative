import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "lok-sabha" | "rajya-sabha";
  state: string | null;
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
  const isLokSabha = member.chamber === "lok-sabha";
  return {
    id: member.id,
    name: member.name,
    role: isLokSabha ? "Member of the Lok Sabha" : "Member of the Rajya Sabha",
    scope: member.state ? "district" : "at-large",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency,
    photoUrl: member.photoUrl,
    contact: member.email ? { email: member.email } : undefined,
    sourceUrl: member.sourceUrl,
    source: isLokSabha ? "Digital Sansad" : "Rajya Sabha membership list",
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

export function nominatedMembers(): Official[] {
  return MEMBERS.filter((member) => member.chamber === "rajya-sabha" && !member.state).map(
    toOfficial,
  );
}
