import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/id/geography";

async function indonesia(): Promise<CountryModule> {
  const module = await getCountry("id");
  if (!module) throw new Error("missing Indonesia");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Indonesia: postcode handling", () => {
  it("normalises Indonesian postcodes", async () => {
    const module = await indonesia();
    expect(module.normalizePostcode("10110")).toBe("10110");
    expect(module.normalizePostcode("ID-40111")).toBe("40111");
    expect(module.normalizePostcode(" 80361 ")).toBe("80361");
  });

  it("rejects malformed postcodes", async () => {
    const module = await indonesia();
    expect(module.normalizePostcode("1011")).toBeNull();
    expect(module.normalizePostcode("101100")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode, locality and province", async () => {
    const module = await indonesia();
    expect(module.suggest("10110").some((item) => item.postcode === "10110")).toBe(true);
    expect(module.suggest("jawa barat", 50).some((item) => item.detail === "JAWA BARAT")).toBe(
      true,
    );
    expect(module.suggest("bali", 50).some((item) => item.detail === "BALI")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Indonesia: geography", () => {
  it("maps the major cities to their provinces", () => {
    expect(lookupPostcode("10110")).toMatchObject({
      locality: "Gambir",
      province: "DKI JAKARTA",
    });
    expect(lookupPostcode("40111")).toMatchObject({
      locality: "Braga",
      province: "JAWA BARAT",
    });
    expect(lookupPostcode("80361")).toMatchObject({
      locality: "Seminyak",
      province: "BALI",
    });
  });
});

describe("Indonesia: result assembly", () => {
  it("shows the Jakarta DPR delegation and the government", async () => {
    const module = await indonesia();
    const result = resolve(module, "10110");

    expect(result.geography.postcode).toBe("10110");
    expect(result.groups.map((entry) => entry.id)).toEqual(["dpr", "government"]);

    const dpr = group(result, "dpr")?.officials ?? [];
    expect(dpr).toHaveLength(21);
    expect(dpr.every((official) => official.constituency === "DKI JAKARTA")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Prabowo Subianto",
      role: "President of Indonesia",
    });
  });

  it("uses the West Java and Bali delegations", async () => {
    const module = await indonesia();
    expect(group(resolve(module, "40111"), "dpr")?.officials).toHaveLength(91);
    expect(group(resolve(module, "80361"), "dpr")?.officials).toHaveLength(9);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await indonesia();
    expect(module.resolve?.("99999")).toBeNull();
  });
});
