import type { Official } from "@/core/types";
import data from "./data/geography.json";

export interface DistrictMatch {
  nr: number;
  name: string;
  /** Share of the postcode's area falling in this district, 0-1. */
  overlap: number;
}

export interface BundestagDistrict {
  primary: number;
  name: string | null;
  matches: DistrictMatch[];
}

export interface LandtagDistrict extends BundestagDistrict {
  state: string;
}

export interface GermanPostcode {
  bundestag: BundestagDistrict;
  landtag: LandtagDistrict | null;
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  meta: {
    bundestagElection: string | null;
    constituencies: number | null;
    landtagStates: number;
  };
  postcodes: Record<string, GermanPostcode>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupPostcode(postcode: string): GermanPostcode | null {
  return GEOGRAPHY.postcodes[postcode] ?? null;
}

/** "52% of this postcode" when a postcode spans several districts. */
export function overlapDetail(matches: DistrictMatch[], primary: number): string | undefined {
  const share = matches.find((match) => match.nr === primary)?.overlap;
  if (share === undefined || share >= 0.995) return undefined;
  return `${Math.round(share * 100)}% of this postcode`;
}
