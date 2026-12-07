import postcodeData from "./data/postcodes.json";

export const STATE_NAMES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

export interface PostcodeEntry {
  locality: string;
  states: string[];
  exact: boolean;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  prefixes: Record<string, string>;
  postcodes: Record<string, { locality: string; localities: string[]; states: string[] }>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const code = postcode.replace("-", "");
  const exact = POSTCODES.postcodes[code];
  if (exact) {
    return { locality: exact.locality, states: exact.states, exact: true };
  }

  const state = POSTCODES.prefixes[code.slice(0, 2)];
  if (!state) return null;

  return {
    locality: STATE_NAMES[state] ?? state,
    states: [state],
    exact: false,
  };
}
