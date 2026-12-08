import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import membersData from "../data/members.json";

interface Member {
  id: string;
  name: string;
  party: string | null;
  partyName: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const MEMBERS = (membersData as unknown as { members: Member[] }).members;
const UPDATED_AT = (membersData as unknown as { generatedAt: string }).generatedAt;

export function allMembers(): Official[] {
  return MEMBERS.map(
    (member): Official => ({
      id: `nl:tweedekamer:${member.id}`,
      name: member.name,
      role: "Member of the Tweede Kamer",
      scope: "at-large",
      party: member.party ?? undefined,
      partyLogoUrl: logoFor(member.party),
      photoUrl: member.photoUrl ?? undefined,
      sourceUrl: member.sourceUrl ?? undefined,
      votesHref: `/official/nl/${encodeURIComponent(`nl:tweedekamer:${member.id}`)}`,
      source: "Tweede Kamer Open Data",
      updatedAt: UPDATED_AT,
    }),
  );
}

export function memberById(id: string): Official | null {
  const member = MEMBERS.find((entry) => `nl:tweedekamer:${entry.id}` === id);
  if (!member) return null;
  return {
    id: `nl:tweedekamer:${member.id}`,
    name: member.name,
    role: "Member of the Tweede Kamer",
    scope: "at-large",
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    photoUrl: member.photoUrl ?? undefined,
    sourceUrl: member.sourceUrl ?? undefined,
    votesHref: `/official/nl/${encodeURIComponent(`nl:tweedekamer:${member.id}`)}`,
    source: "Tweede Kamer Open Data",
    updatedAt: UPDATED_AT,
  };
}
