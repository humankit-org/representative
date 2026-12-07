import postcodeData from "./data/postcodes.json";

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  provinces: Record<string, string>;
  prefixes: Record<string, string>;
  postcodes: Record<string, { locality: string; districts: string[]; province: string }>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function provinceName(code: string): string {
  return POSTCODES.provinces[code] ?? code;
}

export interface PostcodeEntry {
  locality: string;
  provinces: string[];
  exact: boolean;
}

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const exact = POSTCODES.postcodes[postcode];
  if (exact) {
    return { locality: exact.locality, provinces: [exact.province], exact: true };
  }

  const province = POSTCODES.prefixes[postcode.slice(0, 2)];
  if (!province) return null;

  return {
    locality: provinceName(province),
    provinces: [province],
    exact: false,
  };
}
