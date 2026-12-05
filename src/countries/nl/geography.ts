import data from "./data/geography.json";

export interface NlPostcode {
  municipality: string;
  municipalityCode: string;
  province: string;
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, NlPostcode>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupPostcode(pc4: string): NlPostcode | null {
  return GEOGRAPHY.postcodes[pc4] ?? null;
}

/** "1012 AB" -> "1012"; "1012" stays as is. */
export function pc4Of(postcode: string): string {
  return postcode.slice(0, 4);
}
