import data from "./data/geography.json";

export type UsDistrictType = "cd" | "sd" | "hd";

export interface UsDistrict {
  id: string;
  label: string;
  short: string;
  type: UsDistrictType;
  state: string;
}

export interface UsZcta {
  states: string[];
  place: string;
  county: string;
  counties: string[];
  /** District ids, e.g. "cd:0611", "sd:06011", "hd:06017". */
  cd: string[];
  sd: string[];
  hd: string[];
}

type RawZcta = [string, string, string, number[], number[], number[], string[]?];
type RawDistrict = [string, string, string, string, string];

interface GeographyFile {
  generatedAt: string;
  source: string;
  zctas: Record<string, RawZcta>;
  districts: RawDistrict[];
}

const RAW = data as unknown as GeographyFile;

export const ZCTAS = RAW.zctas;

export const DISTRICTS: UsDistrict[] = RAW.districts.map(
  ([id, label, short, type, state]) => ({
    id,
    label,
    short,
    type: type as UsDistrictType,
    state,
  }),
);

const DISTRICT_BY_ID = new Map(DISTRICTS.map((district) => [district.id, district]));

export const GEOGRAPHY_SOURCE = {
  source: RAW.source,
  generatedAt: RAW.generatedAt,
};

export function districtFor(id: string): UsDistrict | undefined {
  return DISTRICT_BY_ID.get(id);
}

export function lookupZcta(zip: string): UsZcta | null {
  const raw = ZCTAS[zip];
  if (!raw) return null;

  const [states, place, county, cd, sd, hd, counties] = raw;
  return {
    states: states.split(","),
    place,
    county,
    counties: counties ?? [county],
    cd: cd.map((index) => DISTRICTS[index].id),
    sd: sd.map((index) => DISTRICTS[index].id),
    hd: hd.map((index) => DISTRICTS[index].id),
  };
}
