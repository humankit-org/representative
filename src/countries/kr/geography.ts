import postcodeData from "./data/postcodes.json";

export interface PrefixEntry {
  province: string;
  district: string;
  localities: string[];
  sample: string;
  ambiguous: boolean;
}

export interface ExceptionEntry {
  province: string;
  district: string;
  locality: string;
}

interface PostcodeFile {
  generatedAt: string;
  source: string;
  note: string;
  prefixes: Record<string, PrefixEntry>;
  exceptions: Record<string, ExceptionEntry>;
}

export const POSTCODES = postcodeData as unknown as PostcodeFile;
export const POSTCODE_SOURCE = {
  source: POSTCODES.source,
  generatedAt: POSTCODES.generatedAt,
};

export const PROVINCE_LABELS: Record<string, string> = {
  서울: "Seoul",
  부산: "Busan",
  대구: "Daegu",
  인천: "Incheon",
  대전: "Daejeon",
  울산: "Ulsan",
  세종: "Sejong",
  경기: "Gyeonggi",
  강원: "Gangwon",
  충북: "North Chungcheong",
  충남: "South Chungcheong",
  전북: "North Jeolla",
  전남광주통합특별시: "Gwangju–Jeonnam",
  경북: "North Gyeongsang",
  경남: "South Gyeongsang",
  제주: "Jeju",
};

export function lookupPostcode(postcode: string): ExceptionEntry | null {
  const digits = postcode.replace(/\D/g, "");
  if (digits.length !== 5) return null;

  const exception = POSTCODES.exceptions[digits];
  if (exception) return exception;

  const prefix = digits.slice(0, 3);
  const entry = POSTCODES.prefixes[prefix];
  if (!entry || entry.ambiguous) return null;
  return {
    province: entry.province,
    district: entry.district,
    locality: entry.localities[0] ?? entry.district ?? entry.province,
  };
}
