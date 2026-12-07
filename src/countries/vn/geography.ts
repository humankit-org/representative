import postcodeData from "./data/postcodes.json";

export interface PostcodeEntry {
  province: string;
  provinceEn: string;
  ward: string;
  wardEn: string;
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
  const digits = postcode.replace(/\D/g, "");
  if (!/^\d{5}$/.test(digits)) return null;
  return POSTCODES.postcodes[digits] ?? null;
}
