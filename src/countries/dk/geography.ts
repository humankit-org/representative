import postcodeData from "./data/postnumre.json";
import kommuneData from "./data/kommuner.json";

export interface PostcodeEntry {
  city: string;
  kommune: string;
  region: string;
}

export interface KommuneEntry {
  code: string;
  name: string;
  region: string;
  storkreds: string;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, PostcodeEntry>;
}

interface KommuneFile {
  generatedAt: string;
  source: string;
  kommuner: KommuneEntry[];
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const KOMMUNER = (kommuneData as unknown as KommuneFile).kommuner;

export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};
export const KOMMUNE_SOURCE = {
  source: (kommuneData as unknown as KommuneFile).source,
  generatedAt: (kommuneData as unknown as KommuneFile).generatedAt,
};

const KOMMUNE_BY_NAME = new Map(KOMMUNER.map((kommune) => [kommune.name, kommune]));

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  return POSTCODES.postcodes[postcode] ?? null;
}

export function findKommune(name: string): KommuneEntry | null {
  return KOMMUNE_BY_NAME.get(name) ?? null;
}
