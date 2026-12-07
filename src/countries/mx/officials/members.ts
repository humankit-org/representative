import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  silId: string;
  personId: string;
  name: string;
  chamber: "deputies" | "senate";
  state: string | null;
  stateName: string | null;
  constituency: string;
  principle: string;
  substitute: boolean;
  party: string;
  partySource: string;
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
  const chamber = member.chamber === "deputies" ? "Chamber of Deputies" : "Senate";
  const role = member.substitute ? `Substitute member of the ${chamber}` : `Member of the ${chamber}`;
  return {
    id: member.id,
    name: member.name,
    role,
    scope: member.state ? "district" : "at-large",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency,
    photoUrl: member.photoUrl,
    sourceUrl: member.sourceUrl,
    source: "Sistema de Información Legislativa",
    updatedAt: DATA.generatedAt,
  };
}

/**
 * A postcode identifies a state, not a federal district. Every sitting member
 * returned for that state is therefore listed.
 */
export function membersForStates(
  chamber: MemberRecord["chamber"],
  states: string[],
): Official[] {
  const wanted = new Set(states);
  return MEMBERS.filter(
    (member) => member.chamber === chamber && member.state && wanted.has(member.state),
  ).map(toOfficial);
}

/** Proportional-representation members whose record does not name a state. */
export function nationalListMembers(): Official[] {
  return MEMBERS.filter((member) => !member.state).map(toOfficial);
}
