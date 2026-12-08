import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import folketingData from "../data/folketing.json";
import photoData from "../data/photos.json";

export interface MemberRecord {
  id: string;
  name: string;
  party: string | null;
  partyShort: string | null;
  storkreds: string | null;
  minister: string | null;
  email: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

export const MEMBERS = (folketingData as unknown as { members: MemberRecord[] }).members;
export const FOLKETING_UPDATED_AT = (folketingData as unknown as { generatedAt: string })
  .generatedAt;
export const FOLKETING_NOTE = (folketingData as unknown as { note: string }).note;
export const FOLKETING_SOURCE = {
  source: (folketingData as unknown as { source: string }).source,
  generatedAt: FOLKETING_UPDATED_AT,
};

const PHOTOS = (photoData as unknown as { photos: Record<string, string> }).photos;
export const PHOTO_SOURCE = {
  source: (photoData as unknown as { source: string }).source,
  generatedAt: (photoData as unknown as { generatedAt: string }).generatedAt,
  count: Object.keys(PHOTOS).length,
};

function toOfficial(member: MemberRecord, role: string): Official {
  return {
    id: `dk:oda:aktor:${member.id}`,
    name: member.name,
    role,
    scope: "district",
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    constituency: member.storkreds ?? undefined,
    photoUrl: PHOTOS[member.id] ?? member.photoUrl ?? undefined,
    contact: member.email ? { email: member.email } : undefined,
    sourceUrl: member.sourceUrl ?? "https://www.ft.dk/da/medlemmer",
    votesHref: `/official/dk/${encodeURIComponent(`dk:oda:aktor:${member.id}`)}`,
    votesNote: member.minister
      ? `Serving as ${member.minister}. While serving, the Folketing seat is held by a substitute, so recent divisions may not include them.`
      : undefined,
    source: "Folketinget (ODA)",
    updatedAt: FOLKETING_UPDATED_AT,
  };
}

export { toOfficial };

export function memberById(id: string): Official | null {
  const member = MEMBERS.find((entry) => `dk:oda:aktor:${entry.id}` === id);
  return member ? toOfficial(member, "Member of the Folketing") : null;
}

export function membersForStorkreds(storkreds?: string): Official[] {
  if (!storkreds) return [];

  return MEMBERS.filter((member) => member.storkreds === storkreds)
    .map((member) => toOfficial(member, "Member of the Folketing"))
    .sort((a, b) => a.name.localeCompare(b.name, "da"));
}

/** Members currently holding a ministerial post, regardless of constituency. */
export function currentMinisters(): Official[] {
  return MEMBERS.filter((member) => member.minister)
    .map((member) => ({
      ...toOfficial(member, member.minister as string),
      scope: "at-large" as const,
      constituency: undefined,
    }))
    .sort((a, b) => a.role.localeCompare(b.role, "da"));
}
