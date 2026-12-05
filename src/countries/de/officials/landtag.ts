import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import landtagData from "../data/landtag.json";

export interface LandtagRecord {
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

const MEMBERS = (landtagData as unknown as { members: LandtagRecord[] }).members;
const UPDATED_AT = (landtagData as unknown as { generatedAt: string }).generatedAt;

export const LANDTAG_SOURCE = {
  source: (landtagData as unknown as { source: string }).source,
  generatedAt: UPDATED_AT,
};

/**
 * Landtag members are listed for the whole state. Landtag constituency numbers
 * and names differ between OpenWahlkreisMap and abgeordnetenwatch, so there is
 * no reliable district-level join. The district name is still shown per member.
 */
export function landtagMembersForState(state: string): Official[] {
  return MEMBERS.filter((member) => member.state === state)
    .map(
      (member): Official => ({
        id: `de:abgeordnetenwatch:${member.id}`,
        name: member.name,
        role: "Member of the Landtag",
        scope: "district",
        party: member.party ?? undefined,
        partyLogoUrl: logoFor(member.party),
        constituency: member.constituencyName
          ? `${member.constituencyName}, ${state}`
          : `${state} state list`,
        sourceUrl: member.sourceUrl ?? undefined,
        source: "abgeordnetenwatch (CC0)",
        updatedAt: UPDATED_AT,
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
}

export function landtagStateCount(state: string): number {
  return MEMBERS.filter((member) => member.state === state).length;
}
