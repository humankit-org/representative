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

export function mpsForConstituency(constituency: string): Official[] {
  return (BY_CONSTITUENCY[constituency] ?? []).map(
    (member): Official => ({
      id: `gb:commons:${member.id}`,
      name: member.name,
      role: "Member of Parliament",
      scope: "district",
      party: member.party ?? undefined,
      partyLogoUrl: logoFor(member.party),
      constituency: member.constituency ?? constituency,
      photoUrl: member.photoUrl ?? undefined,
      sourceUrl: member.sourceUrl ?? undefined,
      source: "UK Parliament Members API",
      updatedAt: UPDATED_AT,
    }),
  );
}
