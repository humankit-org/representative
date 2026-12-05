import postcodeData from "./data/postcodes.json";

export interface PostcodeEntry {
  city: string;
  municipality: string;
  municipalityCode: string;
  county: string;
  /** The 19 Storting constituencies follow the pre-2020 counties. */
  constituency: string | null;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, PostcodeEntry>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  return POSTCODES.postcodes[postcode] ?? null;
}
