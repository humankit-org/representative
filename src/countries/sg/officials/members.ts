import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  kind: "elected" | "ncmp" | "nmp";
  constituency: string | null;
  constituencyLabel: string | null;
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
      member.kind === "elected"
        ? "Elected Member of Parliament"
        : member.kind === "ncmp"
          ? "Non-Constituency Member of Parliament"
          : "Nominated Member of Parliament",
    scope: member.kind === "elected" ? "district" : "at-large",
    party: member.party,
    constituency: member.constituencyLabel ?? undefined,
    sourceUrl: member.sourceUrl,
    source: "Parliament of Singapore",
    updatedAt: DATA.generatedAt,
  };
}

export function electedForConstituency(constituency: string): Official[] {
  return MEMBERS.filter(
    (member) => member.kind === "elected" && member.constituency === constituency,
  ).map(toOfficial);
}

export function ncmpMembers(): Official[] {
  return MEMBERS.filter((member) => member.kind === "ncmp").map(toOfficial);
}

export function nmpMembers(): Official[] {
  return MEMBERS.filter((member) => member.kind === "nmp").map(toOfficial);
}
