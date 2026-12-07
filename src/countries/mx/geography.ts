import postcodeData from "./data/postcodes.json";

export const STATE_NAMES: Record<string, string> = {
  aguascalientes: "Aguascalientes",
  "baja-california": "Baja California",
  "baja-california-sur": "Baja California Sur",
  campeche: "Campeche",
  cdmx: "Ciudad de México",
  chiapas: "Chiapas",
  chihuahua: "Chihuahua",
  coahuila: "Coahuila",
  colima: "Colima",
  durango: "Durango",
  edomex: "Estado de México",
  guanajuato: "Guanajuato",
  guerrero: "Guerrero",
  hidalgo: "Hidalgo",
  jalisco: "Jalisco",
  michoacan: "Michoacán",
  morelos: "Morelos",
  nayarit: "Nayarit",
  "nuevo-leon": "Nuevo León",
  oaxaca: "Oaxaca",
  puebla: "Puebla",
  queretaro: "Querétaro",
  "quintana-roo": "Quintana Roo",
  "san-luis-potosi": "San Luis Potosí",
  sinaloa: "Sinaloa",
  sonora: "Sonora",
  tabasco: "Tabasco",
  tamaulipas: "Tamaulipas",
  tlaxcala: "Tlaxcala",
  veracruz: "Veracruz",
  yucatan: "Yucatán",
  zacatecas: "Zacatecas",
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
  note: string;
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
