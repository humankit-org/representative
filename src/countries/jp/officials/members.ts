import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  chamber: "representatives" | "councillors";
  kind: "district" | "proportional";
  constituency: string;
  prefecture: string | null;
  prefectures: string[];
  bloc: string | null;
  party: string;
  sourceUrl: string;
}

interface MemberFile {
  generatedAt: string;
  source: string;
  note: string;
  blocs: Record<string, string>;
  members: MemberRecord[];
}

const DATA = memberData as unknown as MemberFile;
export const MEMBERS = DATA.members;
export const BLOCS = DATA.blocs;
export const MEMBER_NOTE = DATA.note;
export const MEMBER_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function toOfficial(member: MemberRecord): Official {
  const role =
    member.chamber === "representatives"
      ? member.kind === "district"
        ? "Member of the House of Representatives"
        : "Member of the House of Representatives (proportional)"
      : member.kind === "district"
        ? "Member of the House of Councillors"
        : "Member of the House of Councillors (proportional)";

  return {
    id: member.id,
    name: member.name,
    role,
    scope: member.kind === "district" ? "district" : "at-large",
    party: member.party,
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    votesHref:
      member.chamber === "councillors"
        ? `/official/jp/${encodeURIComponent(member.id)}`
        : undefined,
    source:
      member.chamber === "representatives"
        ? "House of Representatives"
        : "House of Councillors",
    updatedAt: DATA.generatedAt,
  };
}

export function memberById(id: string): Official | null {
  const member = MEMBERS.find((candidate) => candidate.id === id);
  return member ? toOfficial(member) : null;
}

export function representativesForPrefecture(prefecture: string): Official[] {
  return MEMBERS.filter(
    (member) =>
      member.chamber === "representatives" &&
      member.kind === "district" &&
      member.prefecture === prefecture,
  ).map(toOfficial);
}

export function representativesForBloc(bloc: string): Official[] {
  return MEMBERS.filter(
    (member) =>
      member.chamber === "representatives" &&
      member.kind === "proportional" &&
      member.bloc === bloc,
  ).map(toOfficial);
}

export function councillorsForPrefecture(prefecture: string): Official[] {
  return MEMBERS.filter(
    (member) =>
      member.chamber === "councillors" &&
      member.kind === "district" &&
      member.prefectures.includes(prefecture),
  ).map(toOfficial);
}

export function proportionalCouncillors(): Official[] {
  return MEMBERS.filter(
    (member) => member.chamber === "councillors" && member.kind === "proportional",
  ).map(toOfficial);
}
