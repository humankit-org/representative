import postcodeData from "./data/postcodes.json";

export interface PrefixEntry {
  prefecture: string;
  localities: string[];
  sample: string;
  ambiguous: boolean;
}

export interface ExceptionEntry {
  prefecture: string;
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

export function lookupPostcode(postcode: string): ExceptionEntry | null {
  const digits = postcode.replace(/\D/g, "");
  if (digits.length !== 7) return null;

  const prefix = digits.slice(0, 3);
  const full = `${prefix}-${digits.slice(3)}`;
  const exception = POSTCODES.exceptions[full];
  if (exception) return exception;

  const entry = POSTCODES.prefixes[prefix];
  if (!entry || entry.ambiguous) return null;
  return {
    prefecture: entry.prefecture,
    locality: entry.localities[0] ?? entry.prefecture,
  };
}
