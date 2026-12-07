import postcodeData from "./data/postcodes.json";

export interface Place {
  locality: string;
  municipality: string;
  bfs: string;
  canton: string;
}

export interface PostcodeEntry {
  locality: string;
  places: Place[];
  cantons: string[];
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
