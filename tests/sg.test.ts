import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/sg/geography";

async function singapore(): Promise<CountryModule> {
  const module = await getCountry("sg");
  if (!module) throw new Error("missing Singapore");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Singapore: postcode handling", () => {
  it("normalises Singapore postcodes", async () => {
    const module = await singapore();
    expect(module.normalizePostcode("238823")).toBe("238823");
    expect(module.normalizePostcode("SG-310001")).toBe("310001");
    expect(module.normalizePostcode(" 018956 ")).toBe("018956");
  });

  it("rejects malformed postcodes", async () => {
    const module = await singapore();
    expect(module.normalizePostcode("23882")).toBeNull();
    expect(module.normalizePostcode("2388230")).toBeNull();
    expect(module.normalizePostcode("ABCDEF")).toBeNull();
  });

  it("autocompletes by postcode and constituency", async () => {
    const module = await singapore();
    expect(module.suggest("238823").some((item) => item.postcode === "238823")).toBe(true);
    expect(
      module
        .suggest("tanjong pagar", 50)
        .some((item) => item.label.includes("Tanjong Pagar GRC")),
    ).toBe(true);
    expect(module.suggest("2")).toEqual([]);
  });
});

describe("Singapore: geography", () => {
  it("maps postcodes to electoral divisions", () => {
    expect(lookupPostcode("238823")).toMatchObject({
      constituency: "tanjong pagar",
      constituencyLabel: "Tanjong Pagar GRC",
    });
    expect(lookupPostcode("018956")).toMatchObject({
      constituency: "jalan besar",
      constituencyLabel: "Jalan Besar GRC",
    });
    expect(lookupPostcode("310001")).toMatchObject({
      constituency: "bishan-toa payoh",
      constituencyLabel: "Bishan-Toa Payoh GRC",
    });
  });
});

describe("Singapore: result assembly", () => {
  it("shows elected, NCMP, NMP and government panels for Tanjong Pagar", async () => {
    const module = await singapore();
    const result = resolve(module, "238823");

    expect(result.geography.postcode).toBe("238823");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "elected",
      "ncmp",
      "nmp",
      "government",
    ]);

    const elected = group(result, "elected")?.officials ?? [];
    expect(elected).toHaveLength(5);
    expect(elected.some((official) => official.name === "Chan Chun Sing")).toBe(true);
    expect(elected.every((official) => official.constituency === "Tanjong Pagar GRC")).toBe(true);

    const ncmp = group(result, "ncmp")?.officials ?? [];
    expect(ncmp).toHaveLength(2);
    expect(ncmp.every((official) => official.scope === "at-large")).toBe(true);

    const nmp = group(result, "nmp")?.officials ?? [];
    expect(nmp).toHaveLength(9);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(4);
    expect(government[0]).toMatchObject({
      name: "Tharman Shanmugaratnam",
      role: "President of Singapore",
    });
    expect(
      government.some(
        (official) => official.name === "Lawrence Wong" && official.role === "Prime Minister of Singapore",
      ),
    ).toBe(true);
  });

  it("uses the Jalan Besar and Bishan-Toa Payoh teams", async () => {
    const module = await singapore();
    expect(group(resolve(module, "018956"), "elected")?.officials).toHaveLength(4);
    expect(group(resolve(module, "310001"), "elected")?.officials).toHaveLength(4);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await singapore();
    expect(module.resolve?.("570000")).toBeNull();
  });
});
