import postcodeData from "./data/postcodes.json";

export interface PostcodeEntry {
  district: string;
  localities: string[];
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  postcodes: Record<string, PostcodeEntry>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const digits = postcode.replace("-", "");
  return POSTCODES.postcodes[digits.slice(0, 4)] ?? null;
}
