import data from "./data/geography.json";

export interface FrCirconscription {
  code: string;
  name: string;
  department?: string;
  departmentCode?: string;
}

export interface FrCommune {
  code: string;
  name: string;
  department: string;
  departmentCode: string;
  region: string | null;
  circonscriptions: FrCirconscription[];
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, { communes: FrCommune[] }>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupPostcode(postcode: string): { communes: FrCommune[] } | null {
  return GEOGRAPHY.postcodes[postcode] ?? null;
}

/**
 * The RNE and the bureau file key Paris/Lyon/Marseille to the parent city,
 * while La Poste uses arrondissement INSEE codes. Used for mayor lookups and
 * as the circonscription fallback.
 */
export function parentCommune(code: string): string {
  if (/^751\d{2}$/.test(code)) return "75056";
  if (/^6938\d$/.test(code)) return "69123";
  if (/^132\d{2}$/.test(code)) return "13055";
  return code;
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s'’-])([a-zà-ÿ])/g, (_, prefix: string, letter: string) => {
      return prefix + letter.toUpperCase();
    });
}
