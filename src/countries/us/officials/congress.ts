import type { Official } from "@/core/types";
import { STATES } from "../states";
import { logoFor } from "../parties";
import congressData from "../data/congress.json";

interface HouseRecord {
  bioguide: string;
  name: string;
  party: string;
  state: string;
  geoid: string;
  districtLabel: string;
  role: string;
  atLarge: boolean;
  photoUrl: string | null;
  sourceUrl: string | null;
}

interface SenateRecord {
  bioguide: string;
  name: string;
  party: string;
  state: string;
  role: string;
  photoUrl: string | null;
  sourceUrl: string | null;
}

interface Vacancy {
  state: string;
  geoid: string;
  districtLabel: string;
}

const DATA = congressData as unknown as {
  generatedAt: string;
  house: HouseRecord[];
  senate: SenateRecord[];
  vacancies: Vacancy[];
};

const UPDATED_AT = DATA.generatedAt;

const houseById = new Map<string, Official>();
const byGeoid = new Map<string, Official[]>();
for (const record of DATA.house) {
  const official: Official = {
    id: `us:house:${record.bioguide}`,
    name: record.name,
    role: record.role,
    scope: record.atLarge ? "at-large" : "district",
    party: record.party,
    partyLogoUrl: logoFor(record.party),
    constituency: record.districtLabel,
    photoUrl: record.photoUrl ?? undefined,
    sourceUrl: record.sourceUrl ?? undefined,
    votesHref: `/official/us/${encodeURIComponent(`us:house:${record.bioguide}`)}`,
    source: "U.S. House Clerk",
    updatedAt: UPDATED_AT,
  };
  houseById.set(official.id, official);
  const list = byGeoid.get(record.geoid);
  if (list) list.push(official);
  else byGeoid.set(record.geoid, [official]);
}

const senatorsByState = new Map<string, Official[]>();
for (const record of DATA.senate) {
  const official: Official = {
    id: `us:senate:${record.bioguide}`,
    name: record.name,
    role: "Senator",
    scope: "at-large",
    party: record.party,
    partyLogoUrl: logoFor(record.party),
    constituency: STATES[record.state]?.name ?? record.state,
    photoUrl: record.photoUrl ?? undefined,
    sourceUrl: record.sourceUrl ?? undefined,
    source: "U.S. Senate",
    updatedAt: UPDATED_AT,
  };
  const list = senatorsByState.get(record.state);
  if (list) list.push(official);
  else senatorsByState.set(record.state, [official]);
}

export function houseOfficialById(id: string): Official | null {
  return houseById.get(id) ?? null;
}

export function houseFor(geoids: string[]): Official[] {  const found = new Map<string, Official>();
  for (const geoid of geoids) {
    for (const official of byGeoid.get(geoid) ?? []) found.set(official.id, official);
  }
  return [...found.values()].sort((a, b) =>
    (a.constituency ?? "").localeCompare(b.constituency ?? ""),
  );
}

export function senatorsFor(states: string[]): Official[] {
  const found = new Map<string, Official>();
  for (const state of states) {
    for (const official of senatorsByState.get(state) ?? []) found.set(official.id, official);
  }
  return [...found.values()].sort(
    (a, b) =>
      (a.constituency ?? "").localeCompare(b.constituency ?? "") ||
      a.name.localeCompare(b.name, "en"),
  );
}

export function vacanciesFor(geoids: string[]): Vacancy[] {
  return DATA.vacancies.filter((vacancy) => geoids.includes(vacancy.geoid));
}
