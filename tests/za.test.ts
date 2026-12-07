import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/za/geography";
import { logoFor } from "@/countries/za/parties";

async function southAfrica(): Promise<CountryModule> {
  const module = await getCountry("za");
  if (!module) throw new Error("missing South Africa");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("South Africa: postcode handling", () => {
  it("normalises South African postcodes", async () => {
    const module = await southAfrica();
    expect(module.normalizePostcode("2001")).toBe("2001");
    expect(module.normalizePostcode("ZA-8001")).toBe("8001");
    expect(module.normalizePostcode(" 4001 ")).toBe("4001");
  });

  it("rejects malformed postcodes", async () => {
    const module = await southAfrica();
    expect(module.normalizePostcode("200")).toBeNull();
    expect(module.normalizePostcode("20001")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by postcode, locality and province", async () => {
    const module = await southAfrica();
    expect(module.suggest("2001").some((item) => item.postcode === "2001")).toBe(true);
    expect(module.suggest("johannesburg", 50).some((item) => item.postcode === "2001")).toBe(
      true,
    );
    expect(module.suggest("gauteng", 50).some((item) => item.detail === "Gauteng")).toBe(true);
    expect(module.suggest("2")).toEqual([]);
  });
});

describe("South Africa: geography", () => {
  it("maps the major cities to their provinces", () => {
    expect(lookupPostcode("2001")).toMatchObject({ provinces: ["gp"], exact: true });
    expect(lookupPostcode("8001")).toMatchObject({ provinces: ["wc"] });
    expect(lookupPostcode("4001")).toMatchObject({ provinces: ["kzn"] });
    expect(lookupPostcode("9301")).toMatchObject({ provinces: ["fs"] });
    expect(lookupPostcode("6001")).toMatchObject({ provinces: ["ec"] });
  });

  it("falls back to the two-digit prefix", () => {
    expect(lookupPostcode("0001")).toMatchObject({ provinces: ["gp"], exact: false });
    expect(lookupPostcode("3400")).toBeNull();
  });
});

describe("South Africa: result assembly", () => {
  it("shows both houses, the national list and the government for Johannesburg", async () => {
    const module = await southAfrica();
    const result = resolve(module, "2001");

    expect(result.geography.postcode).toBe("2001");
    expect(result.geography.areas).toContainEqual({ label: "Province", value: "Gauteng" });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national-assembly",
      "ncop",
      "national-list",
      "government",
    ]);

    const assembly = group(result, "national-assembly")?.officials ?? [];
    expect(assembly).toHaveLength(47);
    expect(assembly.some((official) => official.name === "Zelna Saira Abader")).toBe(true);
    expect(assembly.every((official) => official.constituency === "Gauteng regional list")).toBe(
      true,
    );

    const ncop = group(result, "ncop")?.officials ?? [];
    expect(ncop).toHaveLength(6);
    expect(ncop.every((official) => official.constituency === "Gauteng delegation")).toBe(true);

    const national = group(result, "national-list")?.officials ?? [];
    expect(national).toHaveLength(198);
    expect(national.every((official) => official.scope === "at-large")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(36);
    expect(
      government.some(
        (official) => official.name.includes("Ramaphosa") && official.role === "President of the Republic",
      ),
    ).toBe(true);
  });

  it("uses the Western Cape and KwaZulu-Natal delegations", async () => {
    const module = await southAfrica();
    expect(group(resolve(module, "8001"), "national-assembly")?.officials).toHaveLength(25);
    expect(group(resolve(module, "4001"), "national-assembly")?.officials).toHaveLength(37);
  });

  it("returns null for an unknown prefix", async () => {
    const module = await southAfrica();
    expect(module.resolve?.("3400")).toBeNull();
  });
});

describe("South Africa: party logos", () => {
  it("resolves the two supported parties", () => {
    expect(logoFor("African National Congress")).toContain("wikimedia.org");
    expect(logoFor("Economic Freedom Fighters")).toContain("wikimedia.org");
  });
});
