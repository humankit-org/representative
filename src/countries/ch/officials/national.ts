import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import memberData from "../data/members.json";

export interface MemberRecord {
  id: string;
  personNumber: number;
  name: string;
  party: string;
  partyAbbreviation: string;
  council: "national" | "states";
  canton: string;
  cantonName: string;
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

const CANTON_NAMES: Record<string, string> = {
  AG: "Aargau",
  AI: "Appenzell Innerrhoden",
  AR: "Appenzell Ausserrhoden",
  BE: "Bern",
  BL: "Basel-Landschaft",
  BS: "Basel-Stadt",
  FR: "Fribourg",
  GE: "Geneva",
  GL: "Glarus",
  GR: "Graubünden",
  JU: "Jura",
  LU: "Lucerne",
  NE: "Neuchâtel",
  NW: "Nidwalden",
  OW: "Obwalden",
  SG: "St. Gallen",
  SH: "Schaffhausen",
  SO: "Solothurn",
  SZ: "Schwyz",
  TG: "Thurgau",
  TI: "Ticino",
  UR: "Uri",
  VD: "Vaud",
  VS: "Valais",
  ZG: "Zug",
  ZH: "Zurich",
};

function toOfficial(member: MemberRecord): Official {
  return {
    id: member.id,
    name: member.name,
    role:
      member.council === "national"
        ? "Member of the National Council"
        : "Member of the Council of States",
    scope: "district",
    party: member.party,
    partyLogoUrl: logoFor(member.party),
    constituency: CANTON_NAMES[member.canton] ?? member.cantonName ?? member.canton,
    sourceUrl: member.sourceUrl,
    source: "Swiss Parliament",
    updatedAt: DATA.generatedAt,
  };
}

/**
 * Both chambers are elected per canton. A canton is a multi-member
 * constituency, so every sitting member from the covering canton(s) is listed.
 */
export function membersForCantons(
  council: MemberRecord["council"],
  cantons: string[],
): Official[] {
  const wanted = new Set(cantons);
  return MEMBERS.filter(
    (member) => member.council === council && wanted.has(member.canton),
  ).map(toOfficial);
}
