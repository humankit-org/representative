import type { Official } from "@/core/types";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  name: string;
  constituency: string;
  province: string | null;
  district: string | null;
  districtKey: string | null;
  party: string;
  proportional: boolean;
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

const strip = (value: string) => value.replace(/\s+/g, "");

function toOfficial(member: MemberRecord): Official {
  return {
    id: member.id,
    name: member.name,
    role: member.proportional
      ? "Member of the National Assembly (proportional)"
      : "Member of the National Assembly",
    scope: member.proportional ? "at-large" : "district",
    party: member.party,
    constituency: member.constituency,
    sourceUrl: member.sourceUrl,
    source: "National Assembly",
    updatedAt: DATA.generatedAt,
  };
}

export function membersForDistrict(province: string, district: string): Official[] {
  const candidates = MEMBERS.filter(
    (member) => !member.proportional && member.province === province,
  );
  if (!district.trim()) return candidates.map(toOfficial);

  const compact = strip(district);
  const exact = candidates.filter((member) => {
    const cons = member.districtKey ?? "";
    return cons.startsWith(compact) || compact.startsWith(cons) || cons.includes(compact);
  });
  if (exact.length) return exact.map(toOfficial);

  const base = strip(district.split(" ")[0]);
  const baseHits = candidates.filter((member) => {
    const cons = member.districtKey ?? "";
    return cons.startsWith(base) || cons.includes(base) || base.startsWith(cons);
  });
  return (baseHits.length ? baseHits : candidates).map(toOfficial);
}

export function proportionalMembers(): Official[] {
  return MEMBERS.filter((member) => member.proportional).map(toOfficial);
}
