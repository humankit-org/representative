import type { Official } from "@/core/types";
import memberData from "../data/members.json";
import { cityKey } from "../geography";

export interface MemberRecord {
  id: string;
  name: string;
  constituency: string;
  party: string;
  kind: "district" | "national" | "indigenous";
  city: string | null;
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
  const role =
    member.kind === "national"
      ? "Member of the Legislative Yuan (national proportional)"
      : member.kind === "indigenous"
        ? "Member of the Legislative Yuan (indigenous)"
        : "Member of the Legislative Yuan";
  return {
    id: member.id,
    name: member.name,
    role,
    scope: member.kind === "district" ? "district" : "at-large",
    party: member.party,
    constituency:
      member.kind === "national" ? "National proportional representation" : member.constituency,
    sourceUrl: member.sourceUrl,
    source: "Legislative Yuan",
    updatedAt: DATA.generatedAt,
  };
}

export function districtMembersForCities(cities: string[]): Official[] {
  const keys = new Set(cities.map(cityKey));
  return MEMBERS.filter(
    (member) =>
      member.kind === "district" && member.city && keys.has(cityKey(member.city)),
  ).map(toOfficial);
}

export function nationalMembers(): Official[] {
  return MEMBERS.filter((member) => member.kind === "national").map(toOfficial);
}

export function indigenousMembers(): Official[] {
  return MEMBERS.filter((member) => member.kind === "indigenous").map(toOfficial);
}
