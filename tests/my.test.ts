import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/my/geography";

async function malaysia(): Promise<CountryModule> {
  const module = await getCountry("my");
  if (!module) throw new Error("missing Malaysia");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Malaysia: postcode handling", () => {
  it("normalises Malaysian postcodes", async () => {
    const module = await malaysia();
    expect(module.normalizePostcode("50000")).toBe("50000");
    expect(module.normalizePostcode("MY-01000")).toBe("01000");
    expect(module.normalizePostcode(" 40000 ")).toBe("40000");
  });

  it("rejects malformed postcodes", async () => {
    const module = await malaysia();
    expect(module.normalizePostcode("5000")).toBeNull();
    expect(module.normalizePostcode("500000")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode, city and state", async () => {
    const module = await malaysia();
    expect(module.suggest("50000").some((item) => item.postcode === "50000")).toBe(true);
    expect(module.suggest("shah alam", 50).some((item) => item.postcode === "40000")).toBe(true);
    expect(module.suggest("perlis", 50).some((item) => item.detail === "Perlis")).toBe(true);
    expect(module.suggest("5")).toEqual([]);
  });
});

describe("Malaysia: geography", () => {
  it("maps the major cities to their states", () => {
    expect(lookupPostcode("50000")).toMatchObject({
      state: "W.P. Kuala Lumpur",
      cities: ["Kuala Lumpur"],
    });
    expect(lookupPostcode("40000")).toMatchObject({
      state: "Selangor",
      cities: ["Shah Alam"],
    });
    expect(lookupPostcode("01000")).toMatchObject({
      state: "Perlis",
      cities: ["Kangar"],
    });
  });
});

describe("Malaysia: result assembly", () => {
  it("shows the Kuala Lumpur MPs and the government", async () => {
    const module = await malaysia();
    const result = resolve(module, "50000");

    expect(result.geography.postcode).toBe("50000");
    expect(result.groups.map((entry) => entry.id)).toEqual(["dewan-rakyat", "government"]);

    const parliament = group(result, "dewan-rakyat")?.officials ?? [];
    expect(parliament).toHaveLength(11);
    expect(parliament.every((official) => official.constituency?.includes("(P"))).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(4);
    expect(government[0]).toMatchObject({ name: "Sultan Ibrahim", role: "Yang di-Pertuan Agong" });
    expect(
      government.some(
        (official) => official.name === "Anwar Ibrahim" && official.role === "Prime Minister",
      ),
    ).toBe(true);
  });

  it("uses the Selangor and Perlis delegations", async () => {
    const module = await malaysia();
    expect(group(resolve(module, "40000"), "dewan-rakyat")?.officials).toHaveLength(22);
    expect(group(resolve(module, "01000"), "dewan-rakyat")?.officials).toHaveLength(3);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await malaysia();
    expect(module.resolve?.("99999")).toBeNull();
  });
});
