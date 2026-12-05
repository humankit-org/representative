import type { Official } from "@/core/types";
import { logoFor } from "../parties";
import mayorData from "../data/mayors.json";

interface MayorRecord {
  name: string;
  party: string | null;
  municipality: string;
  county: string;
}

interface CountyMayorRecord {
  name: string;
  party: string | null;
}

interface MayorFile {
  generatedAt: string;
  source: string;
  mayors: Record<string, MayorRecord>;
  countyMayors: Record<string, CountyMayorRecord>;
}

const DATA = mayorData as unknown as MayorFile;
const MAYORS = DATA.mayors;
const COUNTY_MAYORS = DATA.countyMayors;

export const MAYOR_SOURCE = {
  source: DATA.source,
  generatedAt: DATA.generatedAt,
};

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function mayorFor(municipalityCode: string): Official | null {
  const mayor = MAYORS[municipalityCode];
  if (!mayor) return null;

  return {
    id: `no:mayor:${municipalityCode}`,
    name: mayor.name,
    role: `Mayor of ${mayor.municipality}`,
    scope: "district",
    party: mayor.party ?? undefined,
    partyLogoUrl: logoFor(mayor.party),
    constituency: mayor.municipality,
    sourceUrl: "https://no.wikipedia.org/wiki/Liste_over_ordf%C3%B8rere_i_Norge_2023%E2%80%932027",
    source: "Wikipedia — current mayors 2023–2027",
    updatedAt: DATA.generatedAt,
  };
}

export function countyMayorFor(county: string): Official | null {
  const mayor = COUNTY_MAYORS[county];
  if (!mayor) return null;

  return {
    id: `no:county-mayor:${slug(county)}`,
    name: mayor.name,
    role: `County Mayor of ${county}`,
    scope: "district",
    party: mayor.party ?? undefined,
    partyLogoUrl: logoFor(mayor.party),
    constituency: county,
    sourceUrl: "https://no.wikipedia.org/wiki/Liste_over_Norges_fylkesordf%C3%B8rere",
    source: "Wikipedia — county mayors 2023–2027",
    updatedAt: DATA.generatedAt,
  };
}
