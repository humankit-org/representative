import data from "./data/geography.json";

export interface EsMunicipio {
  code: string;
  name: string;
  province: string;
  provinceCode: string;
}

interface GeographyFile {
  generatedAt: string;
  source: string;
  postcodes: Record<string, { municipios: EsMunicipio[] }>;
}

export const GEOGRAPHY = data as unknown as GeographyFile;

export const GEOGRAPHY_SOURCE = {
  source: GEOGRAPHY.source,
  generatedAt: GEOGRAPHY.generatedAt,
};

export function lookupPostcode(postcode: string): { municipios: EsMunicipio[] } | null {
  return GEOGRAPHY.postcodes[postcode] ?? null;
}

export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
