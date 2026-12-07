import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "house" | "senate";
  state: string;
  stateName: string;
  electorate: string | null;
  party: string;
  role: string | null;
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
    role: member.chamber === "house" ? "Member of the House of Representatives" : "Senator",
    scope: member.chamber === "house" ? "district" : "at-large",
    party: member.party,
    constituency:
      member.chamber === "house"
        ? member.electorate ?? member.stateName
        : member.stateName,
    sourceUrl: member.sourceUrl,
    source: "Parliament of Australia",
    updatedAt: DATA.generatedAt,
  };
}

export function houseForElectorates(electorates: string[]): Official[] {
  const wanted = new Set(electorates.map((name) => name.toLowerCase()));
  return MEMBERS.filter(
    (member) =>
      member.chamber === "house" &&
      member.electorate &&
      wanted.has(member.electorate.toLowerCase()),
  ).map(toOfficial);
}

export function senatorsForStates(states: string[]): Official[] {
  const wanted = new Set(states);
  return MEMBERS.filter(
    (member) => member.chamber === "senate" && wanted.has(member.state),
  ).map(toOfficial);
}
