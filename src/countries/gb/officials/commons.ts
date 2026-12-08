import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import membersData from "../data/members.json";

interface Member {
  id: string;
  name: string;
  party: string | null;
  constituency: string | null;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const BY_CONSTITUENCY = (
  membersData as unknown as { byConstituency: Record<string, Member[]> }
).byConstituency;
const UPDATED_AT = (membersData as unknown as { generatedAt: string }).generatedAt;

function toOfficial(member: Member, fallbackConstituency?: string): Official {
  return {
    id: `gb:commons:${member.id}`,
    name: member.name,
    role: "Member of Parliament",
    scope: "district",
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    constituency: member.constituency ?? fallbackConstituency,
    photoUrl: member.photoUrl ?? undefined,
    sourceUrl: member.sourceUrl ?? undefined,
    votesHref: `/official/gb/${encodeURIComponent(`gb:commons:${member.id}`)}`,
    source: "UK Parliament Members API",
    updatedAt: UPDATED_AT,
  };
}

const BY_ID = new Map<string, Member>();
for (const members of Object.values(BY_CONSTITUENCY)) {
  for (const member of members) {
    BY_ID.set(`gb:commons:${member.id}`, member);
  }
}

export function mpById(id: string): Official | null {
  const member = BY_ID.get(id);
  return member ? toOfficial(member) : null;
}

export function mpsForConstituency(constituency: string): Official[] {
  return (BY_CONSTITUENCY[constituency] ?? []).map((member) =>
    toOfficial(member, constituency),
  );
}
