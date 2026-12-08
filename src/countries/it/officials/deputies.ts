import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import { fold } from "../geography";
import deputiesData from "../data/deputies.json";
import voteNamesData from "../data/vote-names.json";

interface Deputy {
  id: string;
  name: string;
  party: string | null;
  coverage: string;
  region: string;
  sourceUrl: string | null;
}

const BY_REGION = (deputiesData as unknown as { byRegion: Record<string, Deputy[]> }).byRegion;
const UPDATED_AT = (deputiesData as unknown as { generatedAt: string }).generatedAt;
const VOTE_NAMES = (voteNamesData as unknown as { names: Record<string, string> }).names;

function toOfficial(deputy: Deputy): Official {
  const id = `it:camera:${deputy.id}`;
  return {
    id,
    name: deputy.name,
    role: "Deputy (Camera dei Deputati)",
    scope: "at-large",
    party: deputy.party ?? undefined,
    partyLogoUrl: logoFor(deputy.party),
    constituency: deputy.coverage,
    sourceUrl: deputy.sourceUrl ?? "https://www.camera.it/leg19/",
    votesHref: VOTE_NAMES[deputy.id] ? `/official/it/${encodeURIComponent(id)}` : undefined,
    source: "Camera dei Deputati (XIX legislature)",
    updatedAt: UPDATED_AT,
  };
}

export function deputiesForRegion(region: string): Official[] {
  const list = BY_REGION[region] ?? BY_REGION[fold(region)] ?? [];
  return list.map(toOfficial);
}

export function deputyById(id: string): Official | null {
  const deputy = Object.values(BY_REGION)
    .flat()
    .find((candidate) => `it:camera:${candidate.id}` === id);
  return deputy ? toOfficial(deputy) : null;
}

export function allDeputies(): Deputy[] {
  return Object.values(BY_REGION).flat();
}
