import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/kr/geography";
import { MEMBERS } from "@/countries/kr/officials/members";

async function southKorea(): Promise<CountryModule> {
  const module = await getCountry("kr");
  if (!module) throw new Error("missing South Korea");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("South Korea: postcode handling", () => {
  it("normalises South Korean postcodes", async () => {
    const module = await southKorea();
    expect(module.normalizePostcode("06236")).toBe("06236");
    expect(module.normalizePostcode("KR-63000")).toBe("63000");
    expect(module.normalizePostcode("KR 63000")).toBe("63000");
  });

  it("rejects malformed postcodes", async () => {
    const module = await southKorea();
    expect(module.normalizePostcode("6300")).toBeNull();
    expect(module.normalizePostcode("630000")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by prefix, area and English province", async () => {
    const module = await southKorea();
    expect(module.suggest("630").some((item) => item.postcode === "63000")).toBe(true);
    expect(module.suggest("jeju", 50).some((item) => item.detail === "Jeju")).toBe(true);
    expect(module.suggest("seoul", 50).some((item) => item.detail === "Seoul")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("South Korea: geography", () => {
  it("maps postcodes to their city or district", () => {
    expect(lookupPostcode("63000")).toMatchObject({ province: "제주", district: "제주시" });
    expect(lookupPostcode("06236")).toMatchObject({ province: "서울", district: "강남구" });
    expect(lookupPostcode("28500")).toMatchObject({
      province: "충북",
      district: "청주시 청원구",
    });
    expect(lookupPostcode("58000")).toMatchObject({
      province: "전남광주통합특별시",
      district: "순천시",
    });
    expect(lookupPostcode("30000")).toMatchObject({ province: "세종" });
  });
});

describe("South Korea: result assembly", () => {
  it("shows the Jeju constituencies and the government", async () => {
    const module = await southKorea();
    const result = resolve(module, "63000");

    expect(result.geography.postcode).toBe("63000");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "assembly",
      "proportional",
      "government",
    ]);

    const assembly = group(result, "assembly")?.officials ?? [];
    expect(assembly).toHaveLength(2);
    expect(assembly.map((official) => official.constituency)).toEqual([
      "제주 제주시갑",
      "제주 제주시을",
    ]);

    expect(group(result, "proportional")?.officials).toHaveLength(46);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Lee Jae-myung",
      role: "President of South Korea",
      party: "Democratic Party",
    });
    expect(government[1]).toMatchObject({
      name: "Han Seong-sook",
      role: "Prime Minister of South Korea",
      party: "Independent",
    });
  });

  it("narrows to a gu or a single constituency where possible", async () => {
    const module = await southKorea();
    expect(group(resolve(module, "06236"), "assembly")?.officials).toHaveLength(3);
    expect(group(resolve(module, "34126"), "assembly")?.officials).toHaveLength(2);
    expect(group(resolve(module, "28500"), "assembly")?.officials).toEqual([
      expect.objectContaining({ constituency: "충북 청주시청원구" }),
    ]);
    expect(group(resolve(module, "58000"), "assembly")?.officials).toHaveLength(2);
    expect(group(resolve(module, "30000"), "assembly")?.officials).toHaveLength(2);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await southKorea();
    expect(module.resolve?.("00000")).toBeNull();
  });
});

describe("South Korea: snapshot integrity", () => {
  it("has no corrupted names", () => {
    expect(MEMBERS).toHaveLength(299);
    expect(MEMBERS.every((member) => !member.name.includes("\uFFFD"))).toBe(true);
  });
});
