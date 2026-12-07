import postcodeData from "./data/postcodes.json";

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  constituencies: Record<string, string>;
  postcodes: Record<string, string>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function constituencyLabel(code: string): string {
  return POSTCODES.constituencies[code] ?? code;
}

export interface PostcodeEntry {
  constituency: string;
  constituencyLabel: string;
}

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const constituency = POSTCODES.postcodes[postcode];
  if (!constituency) return null;
  return { constituency, constituencyLabel: constituencyLabel(constituency) };
}
