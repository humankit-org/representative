import postcodeData from "./data/postcodes.json";

export interface Place {
  city: string;
  district: string;
}

export interface PostcodeEntry {
  places: Place[];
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

export const CITY_LABELS: Record<string, string> = {
  臺北市: "Taipei",
  新北市: "New Taipei",
  桃園市: "Taoyuan",
  臺中市: "Taichung",
  臺南市: "Tainan",
  高雄市: "Kaohsiung",
  基隆市: "Keelung",
  新竹市: "Hsinchu",
  嘉義市: "Chiayi",
  新竹縣: "Hsinchu County",
  苗栗縣: "Miaoli",
  彰化縣: "Changhua",
  南投縣: "Nantou",
  雲林縣: "Yunlin",
  嘉義縣: "Chiayi County",
  屏東縣: "Pingtung",
  宜蘭縣: "Yilan",
  花蓮縣: "Hualien",
  臺東縣: "Taitung",
  澎湖縣: "Penghu",
  金門縣: "Kinmen",
  連江縣: "Lienchiang",
};

export function cityKey(city: string): string {
  return city.replace(/臺/g, "台");
}

export function lookupPostcode(postcode: string): PostcodeEntry | null {
  const digits = postcode.replace(/\D/g, "");
  if (!/^\d{3}$/.test(digits)) return null;
  return POSTCODES.postcodes[digits] ?? null;
}
