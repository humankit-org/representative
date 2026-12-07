import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/th/geography";

async function thailand(): Promise<CountryModule> {
  const module = await getCountry("th");
  if (!module) throw new Error("missing Thailand");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Thailand: postcode handling", () => {
  it("normalises Thai postcodes", async () => {
    const module = await thailand();
    expect(module.normalizePostcode("10100")).toBe("10100");
    expect(module.normalizePostcode("TH-50000")).toBe("50000");
    expect(module.normalizePostcode(" 40000 ")).toBe("40000");
  });

  it("rejects malformed postcodes", async () => {
    const module = await thailand();
    expect(module.normalizePostcode("1010")).toBeNull();
    expect(module.normalizePostcode("101000")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode, locality and province", async () => {
    const module = await thailand();
    expect(module.suggest("10100").some((item) => item.postcode === "10100")).toBe(true);
    expect(module.suggest("chiang mai", 50).some((item) => item.postcode === "50000")).toBe(true);
    expect(module.suggest("bangkok", 50).some((item) => item.detail === "Bangkok")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Thailand: geography", () => {
  it("maps the major cities to their provinces", () => {
    expect(lookupPostcode("10100")).toMatchObject({ provinces: ["10"], exact: true });
    expect(lookupPostcode("50000")).toMatchObject({ provinces: ["50"] });
    expect(lookupPostcode("40000")).toMatchObject({ provinces: ["40"] });
    expect(lookupPostcode("83000")).toMatchObject({ provinces: ["83"] });
  });

  it("falls back to the two-digit prefix", () => {
    expect(lookupPostcode("10101")).toMatchObject({ provinces: ["10"], exact: false });
    expect(lookupPostcode("99000")).toBeNull();
  });
});

describe("Thailand: result assembly", () => {
  it("shows the House, party list, Senate and government for Bangkok", async () => {
    const module = await thailand();
    const result = resolve(module, "10100");

    expect(result.geography.postcode).toBe("10100");
    expect(result.geography.areas).toContainEqual({ label: "Province", value: "Bangkok" });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "house",
      "party-list",
      "senate",
      "government",
    ]);

    const house = group(result, "house")?.officials ?? [];
    expect(house).toHaveLength(33);
    expect(house.some((official) => official.name === "Pitikorn Bannaphesat")).toBe(true);
    expect(house.every((official) => official.constituency?.startsWith("Bangkok"))).toBe(true);

    const partyList = group(result, "party-list")?.officials ?? [];
    expect(partyList).toHaveLength(100);
    expect(partyList.every((official) => official.scope === "at-large")).toBe(true);
    expect(partyList.some((official) => official.name === "Sakoltee Phattiyakul")).toBe(true);

    const senate = group(result, "senate")?.officials ?? [];
    expect(senate).toHaveLength(200);
    expect(senate.every((official) => official.party === "Non-partisan")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({ name: "Vajiralongkorn", role: "King of Thailand" });
    expect(
      government.some(
        (official) =>
          official.name === "Anutin Charnvirakul" &&
          official.role === "Prime Minister of Thailand",
      ),
    ).toBe(true);
  });

  it("uses the Khon Kaen and Chiang Mai delegations", async () => {
    const module = await thailand();
    expect(group(resolve(module, "40000"), "house")?.officials).toHaveLength(11);
    expect(group(resolve(module, "50000"), "house")?.officials).toHaveLength(10);
  });

  it("returns null for an unknown prefix", async () => {
    const module = await thailand();
    expect(module.resolve?.("99000")).toBeNull();
  });
});
