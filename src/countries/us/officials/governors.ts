import type { Official } from "@/core/types";
import { STATES } from "../states";
import { logoFor } from "../parties";
import governorsData from "../data/governors.json";

interface GovernorRecord {
  state: string;
  name: string;
  party: string;
  role: string;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const DATA = governorsData as unknown as {
  generatedAt: string;
  governors: GovernorRecord[];
};

const UPDATED_AT = DATA.generatedAt;
const byState = new Map(DATA.governors.map((record) => [record.state, record]));

export function governorFor(state: string): Official | null {
  const record = byState.get(state);
  if (!record) return null;

  return {
    id: `us:governor:${record.state}`,
    name: record.name,
    role: record.role,
    scope: "at-large",
    party: record.party,
    partyLogoUrl: logoFor(record.party),
    constituency: STATES[record.state]?.name ?? record.state,
    photoUrl: record.photoUrl ?? undefined,
    sourceUrl: record.sourceUrl ?? undefined,
    source: "Wikipedia — current governors",
    updatedAt: UPDATED_AT,
  };
}
