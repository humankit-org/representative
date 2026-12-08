import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import bundestagData from "../data/bundestag.json";
import photoData from "../data/photos.json";

export interface MemberRecord {
  id: string;
  mandateId: string;
  name: string;
  party: string | null;
  state: string | null;
  constituencyNr: number | null;
  constituencyName: string | null;
  won: string | null;
  startDate: string | null;
  sourceUrl: string | null;
}

export const MEMBERS = (bundestagData as unknown as { members: MemberRecord[] }).members;
export const BUNDESTAG_UPDATED_AT = (bundestagData as unknown as { generatedAt: string })
  .generatedAt;
export const BUNDESTAG_SOURCE = {
  source: (bundestagData as unknown as { source: string }).source,
  generatedAt: BUNDESTAG_UPDATED_AT,
};
export const BUNDESTAG_PERIOD = (bundestagData as unknown as { period: string }).period;

const PHOTOS = (photoData as unknown as { photos: Record<string, string> }).photos;
export const BUNDESTAG_PHOTO_SOURCE = {
  source: (photoData as unknown as { source: string }).source,
  generatedAt: (photoData as unknown as { generatedAt: string }).generatedAt,
  count: Object.keys(PHOTOS).length,
};

function toOfficial(
  member: MemberRecord,
  role: string,
  constituency: string | undefined,
  scope: Official["scope"],
): Official {
  return {
    id: `de:abgeordnetenwatch:${member.id}`,
    name: member.name,
    role,
    scope,
    party: member.party ?? undefined,
    partyLogoUrl: logoFor(member.party),
    constituency,
    photoUrl: PHOTOS[member.id] ?? undefined,
    sourceUrl: member.sourceUrl ?? undefined,
    votesHref: `/official/de/${encodeURIComponent(`de:abgeordnetenwatch:${member.id}`)}`,
    source: "abgeordnetenwatch (CC0)",
    updatedAt: BUNDESTAG_UPDATED_AT,
  };
}

export function memberById(id: string): Official | null {
  const member = MEMBERS.find(
    (candidate) => `de:abgeordnetenwatch:${candidate.id}` === id,
  );
  if (!member) return null;
  return member.won === "constituency"
    ? toOfficial(
        member,
        "Member of the Bundestag — directly elected",
        member.constituencyName ?? undefined,
        "district",
      )
    : toOfficial(
        member,
        "Member of the Bundestag — state list",
        `${member.state ?? "state"} list`,
        "at-large",
      );
}

/**
 * The directly elected member for a constituency. Since the 2023 electoral law
 * a constituency winner can miss out on a seat if their party's second-vote
 * coverage is exhausted, so this can legitimately return null.
 */
export function directMemberFor(constituencyNr: number): Official | null {
  const member = MEMBERS.find(
    (candidate) =>
      candidate.won === "constituency" && candidate.constituencyNr === constituencyNr,
  );
  if (!member) return null;
  return toOfficial(
    member,
    "Member of the Bundestag — directly elected",
    member.constituencyName ?? undefined,
    "district",
  );
}

/** Members elected from a state's list, excluding direct constituency winners. */
export function listMembersForState(state: string): Official[] {
  return MEMBERS.filter((member) => member.state === state && member.won !== "constituency")
    .map((member) =>
      toOfficial(
        member,
        "Member of the Bundestag — state list",
        `${state} list`,
        "at-large",
      ),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}
