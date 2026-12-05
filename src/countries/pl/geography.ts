import data from "./data/geography.json";

export interface PlPostcode {
  city: string;
  county: string;
  voivodeship: string;
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, PlPostcode>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupPostcode(postcode: string): PlPostcode | null {
  return GEOGRAPHY.postcodes[postcode] ?? null;
}
