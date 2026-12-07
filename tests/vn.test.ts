import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/vn/geography";
import { MEMBERS } from "@/countries/vn/officials/members";

async function vietnam(): Promise<CountryModule> {
  const module = await getCountry("vn");
  if (!module) throw new Error("missing Vietnam");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Vietnam: postcode handling", () => {
  it("normalises Vietnamese postcodes", async () => {
    const module = await vietnam();
    expect(module.normalizePostcode("11120")).toBe("11120");
    expect(module.normalizePostcode("VN-11120")).toBe("11120");
    expect(module.normalizePostcode("VN 75123")).toBe("75123");
  });

  it("rejects malformed postcodes", async () => {
    const module = await vietnam();
    expect(module.normalizePostcode("1112")).toBeNull();
    expect(module.normalizePostcode("111200")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by code, province and ward", async () => {
    const module = await vietnam();
    expect(module.suggest("111").some((item) => item.postcode === "11120")).toBe(true);
    expect(module.suggest("hanoi", 50).some((item) => item.detail === "Hanoi")).toBe(true);
    expect(module.suggest("ha noi", 50).some((item) => item.detail === "Hanoi")).toBe(true);
    expect(module.suggest("ba dinh", 50).some((item) => item.postcode === "11120")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Vietnam: geography", () => {
  it("maps postcodes to their commune/ward and province", () => {
    expect(lookupPostcode("11120")).toMatchObject({
      province: "Hà Nội",
      provinceEn: "Hanoi",
      ward: "Phường Ba Đình",
    });
    expect(lookupPostcode("75123")).toMatchObject({
      province: "Hồ Chí Minh",
      provinceEn: "Ho Chi Minh",
    });
    expect(lookupPostcode("50611")).toMatchObject({
      province: "Đà Nẵng",
      provinceEn: "Da Nang",
    });
  });
});

describe("Vietnam: result assembly", () => {
  it("shows the Hanoi delegation and the government", async () => {
    const module = await vietnam();
    const result = resolve(module, "11120");

    expect(result.geography.postcode).toBe("11120");
    expect(result.groups.map((entry) => entry.id)).toEqual(["assembly", "government"]);

    const assembly = group(result, "assembly")?.officials ?? [];
    expect(assembly).toHaveLength(32);
    expect(assembly[0]).toMatchObject({
      name: "Tô Lâm",
      role: "Member of the National Assembly",
      constituency: "Hà Nội",
    });

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Tô Lâm",
      role: "President of Vietnam",
      party: "Communist Party of Vietnam",
    });
    expect(government[1]).toMatchObject({
      name: "Lê Minh Hưng",
      role: "Prime Minister of Vietnam",
    });
  });

  it("uses the Ho Chi Minh and Da Nang delegations", async () => {
    const module = await vietnam();
    expect(group(resolve(module, "75123"), "assembly")?.officials).toHaveLength(38);
    expect(group(resolve(module, "50611"), "assembly")?.officials).toHaveLength(14);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await vietnam();
    expect(module.resolve?.("00000")).toBeNull();
  });
});

describe("Vietnam: snapshot integrity", () => {
  it("has all 500 deputies and no corrupted names", () => {
    expect(MEMBERS).toHaveLength(500);
    expect(MEMBERS.every((member) => !member.name.includes("\uFFFD"))).toBe(true);
    expect(new Set(MEMBERS.map((member) => member.province)).size).toBe(34);
  });
});
