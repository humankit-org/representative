import postcodeData from "./data/postcodes.json";

export const PROVINCE_NAMES: Record<string, string> = {
  ec: "Eastern Cape",
  fs: "Free State",
  gp: "Gauteng",
  kzn: "KwaZulu-Natal",
  lp: "Limpopo",
  mp: "Mpumalanga",
  nc: "Northern Cape",
  nw: "North West",
  wc: "Western Cape",
};

export interface PostcodeEntry {
  locality: string;
  provinces: string[];
  exact: boolean;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  prefixes: Record<string, string>;
  postcodes: Record<string, { locality: string; province: string }>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const exact = POSTCODES.postcodes[postcode];
  if (exact) {
    return { locality: exact.locality, provinces: [exact.province], exact: true };
  }

  const province = POSTCODES.prefixes[postcode.slice(0, 2)];
  if (!province) return null;

  return {
    locality: PROVINCE_NAMES[province] ?? province,
    provinces: [province],
    exact: false,
  };
}
