import postcodeData from "./data/postcodes.json";

export const STATE_NAMES: Record<string, string> = {
  Burgenland: "Burgenland",
  Kärnten: "Carinthia",
  Niederösterreich: "Lower Austria",
  Oberösterreich: "Upper Austria",
  Salzburg: "Salzburg",
  Steiermark: "Styria",
  Tirol: "Tyrol",
  Vorarlberg: "Vorarlberg",
  Wien: "Vienna",
};

export interface PostcodeEntry {
  locality: string;
  localities: string[];
  municipalities: string[];
  states: string[];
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
