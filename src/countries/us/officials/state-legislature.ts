import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import legislatorsData from "../data/legislators.json";
import type { UsZcta } from "../geography";

interface LegislatorRecord {
  id: string;
  name: string;
  party: string;
  state: string;
  chamber: "upper" | "lower";
  geoid: string | null;
  atLarge: boolean;
  county: string | null;
  districtLabel: string;
  role: string;
  photoUrl: string | null;
  sourceUrl: string | null;
}

const RECORDS = (legislatorsData as unknown as { legislators: LegislatorRecord[] })
  .legislators;
const UPDATED_AT = (legislatorsData as unknown as { generatedAt: string }).generatedAt;

function toOfficial(record: LegislatorRecord): Official {
  return {
    id: `us:state:${record.id}`,
    name: record.name,
    role: record.role,
    scope: record.atLarge ? "at-large" : "district",
    party: record.party,
    partyLogoUrl: logoFor(record.party),
    constituency: `${record.state} ${record.districtLabel}`,
    photoUrl: record.photoUrl ?? undefined,
    sourceUrl: record.sourceUrl ?? undefined,
    source: "Open States",
    updatedAt: UPDATED_AT,
  };
}

const byGeoid = new Map<string, Official[]>();
const atLargeByState = new Map<string, Official[]>();
const floterialByCounty = new Map<string, Official[]>();

function push(map: Map<string, Official[]>, key: string, official: Official) {
  const list = map.get(key);
  if (list) list.push(official);
  else map.set(key, [official]);
}

for (const record of RECORDS) {
  const official = toOfficial(record);
  if (record.geoid) {
    push(byGeoid, record.geoid, official);
  } else if (record.county) {
    push(floterialByCounty, `${record.state}:${record.county}`, official);
  } else {
    push(atLargeByState, record.state, official);
  }
}

const ROLE_RANK: Record<string, number> = {
  Chairman: 0,
  "State Senator": 0,
  Councilmember: 1,
  Assemblymember: 1,
  Delegate: 1,
  "State Representative": 1,
  "Tribal Representative": 1,
};

export function stateLegislatorsFor(entry: UsZcta): Official[] {
  const found = new Map<string, Official>();

  for (const geoid of [...entry.sd, ...entry.hd]) {
    for (const official of byGeoid.get(geoid) ?? []) found.set(official.id, official);
  }

  for (const state of entry.states) {
    for (const official of atLargeByState.get(state) ?? []) found.set(official.id, official);
  }

  for (const county of entry.counties) {
    const key = `NH:${county.replace(/\s+County$/i, "")}`;
    for (const official of floterialByCounty.get(key) ?? []) found.set(official.id, official);
  }

  return [...found.values()].sort(
    (a, b) =>
      (ROLE_RANK[a.role] ?? 2) - (ROLE_RANK[b.role] ?? 2) ||
      a.name.localeCompare(b.name, "en"),
  );
}
