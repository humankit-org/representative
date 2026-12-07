import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/br/geography";

async function brazil(): Promise<CountryModule> {
  const module = await getCountry("br");
  if (!module) throw new Error("missing Brazil");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Brazil: postcode handling", () => {
  it("normalises Brazilian CEPs", async () => {
    const module = await brazil();
    expect(module.normalizePostcode("01310-100")).toBe("01310-100");
    expect(module.normalizePostcode("01310100")).toBe("01310-100");
    expect(module.normalizePostcode("BR-20040-020")).toBe("20040-020");
  });

  it("rejects malformed CEPs", async () => {
    const module = await brazil();
    expect(module.normalizePostcode("0131010")).toBeNull();
    expect(module.normalizePostcode("013101000")).toBeNull();
    expect(module.normalizePostcode("ABCDEFGH")).toBeNull();
  });

  it("autocompletes by CEP, locality and state", async () => {
    const module = await brazil();
    expect(module.suggest("01310").some((item) => item.postcode === "01310-100")).toBe(false);
    expect(module.suggest("são paulo", 50).some((item) => item.detail?.includes("São Paulo"))).toBe(
      true,
    );
    expect(module.suggest("rio de janeiro", 50).some((item) => item.detail?.includes("Rio de Janeiro"))).toBe(
      true,
    );
    expect(module.suggest("0")).toEqual([]);
  });
});

describe("Brazil: geography", () => {
  it("maps the major cities to their states", () => {
    expect(lookupPostcode("01310-100")).toMatchObject({ states: ["SP"], exact: false });
    expect(lookupPostcode("20040-020")).toMatchObject({ states: ["RJ"] });
    expect(lookupPostcode("70040-010")).toMatchObject({ states: ["DF"] });
    expect(lookupPostcode("40010-000")).toMatchObject({ states: ["BA"] });
    expect(lookupPostcode("90010-000")).toMatchObject({ states: ["RS"] });
  });

  it("returns null for an unlisted prefix", () => {
    expect(lookupPostcode("00000-000")).toBeNull();
  });
});

describe("Brazil: result assembly", () => {
  it("shows both houses and the government for São Paulo", async () => {
    const module = await brazil();
    const result = resolve(module, "01310-100");

    expect(result.geography.postcode).toBe("01310-100");
    expect(result.geography.areas).toContainEqual({ label: "State", value: "São Paulo" });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "deputies",
      "senate",
      "government",
    ]);

    const deputies = group(result, "deputies")?.officials ?? [];
    expect(deputies).toHaveLength(70);
    expect(deputies.some((official) => official.name === "Adilson Barroso")).toBe(true);
    expect(deputies.every((official) => official.constituency === "São Paulo")).toBe(true);
    expect(deputies.every((official) => official.photoUrl)).toBe(true);

    const senate = group(result, "senate")?.officials ?? [];
    expect(senate).toHaveLength(3);
    expect(senate.some((official) => official.name === "Mara Gabrilli")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Luiz Inácio Lula da Silva",
      role: "President of Brazil",
    });
  });

  it("uses the Rio de Janeiro and Distrito Federal delegations", async () => {
    const module = await brazil();
    expect(group(resolve(module, "20040-020"), "deputies")?.officials).toHaveLength(46);
    expect(group(resolve(module, "70040-010"), "deputies")?.officials).toHaveLength(8);
    expect(group(resolve(module, "70040-010"), "senate")?.officials).toHaveLength(3);
  });

  it("returns null for an unknown CEP prefix", async () => {
    const module = await brazil();
    expect(module.resolve?.("00000-000")).toBeNull();
  });
});
