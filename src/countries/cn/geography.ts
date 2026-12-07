import postcodeData from "./data/postcodes.json";

export const PROVINCE_NAMES: Record<string, string> = {
  Anhui: "Anhui",
  Beijing: "Beijing",
  Chongqing: "Chongqing",
  Fujian: "Fujian",
  Gansu: "Gansu",
  Guangdong: "Guangdong",
  Guangxi: "Guangxi",
  Guizhou: "Guizhou",
  Hainan: "Hainan",
  Hebei: "Hebei",
  Heilongjiang: "Heilongjiang",
  Henan: "Henan",
  Hubei: "Hubei",
  Hunan: "Hunan",
  "Inner Mongolia": "Inner Mongolia",
  Jiangsu: "Jiangsu",
  Jiangxi: "Jiangxi",
  Jilin: "Jilin",
  Liaoning: "Liaoning",
  Ningxia: "Ningxia",
  Qinghai: "Qinghai",
  Shaanxi: "Shaanxi",
  Shandong: "Shandong",
  Shanghai: "Shanghai",
  Shanxi: "Shanxi",
  Sichuan: "Sichuan",
  Tibet: "Tibet",
  Tianjin: "Tianjin",
  Xinjiang: "Xinjiang",
  Yunnan: "Yunnan",
  Zhejiang: "Zhejiang",
};

export interface PostcodeEntry {
  locality: string;
  localities: string[];
  districts: string[];
  states: string[];
  /** False when the province was derived from the postal-code prefix. */
  exact: boolean;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  prefixes: Record<string, string>;
  postcodes: Record<string, { locality: string; localities: string[]; districts: string[]; states: string[] }>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const exact = POSTCODES.postcodes[postcode];
  if (exact) return { ...exact, exact: true };

  const province = POSTCODES.prefixes[postcode.slice(0, 2)];
  if (!province) return null;

  return {
    locality: PROVINCE_NAMES[province] ?? province,
    localities: [],
    districts: [],
    states: [province],
    exact: false,
  };
}
