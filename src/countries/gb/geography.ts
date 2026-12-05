import data from "./data/geography.json";

export interface GbSector {
  constituency: string;
  code: string;
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  sectors: Record<string, GbSector>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupSector(sector: string): GbSector | null {
  return GEOGRAPHY.sectors[sector] ?? null;
}

/** "SW1A 1AA" -> "SW1A 1"; "SW1A 1" stays as is. */
export function sectorOf(postcode: string): string {
  const [outward, inward] = postcode.split(" ");
  return `${outward} ${inward?.[0] ?? ""}`.trim();
}
