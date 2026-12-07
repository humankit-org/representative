import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/pt/geography";

async function portugal(): Promise<CountryModule> {
  const module = await getCountry("pt");
  if (!module) throw new Error("missing Portugal");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Portugal: postcode handling", () => {
  it("normalises Portuguese postcodes", async () => {
    const module = await portugal();
    expect(module.normalizePostcode("1000-001")).toBe("1000-001");
    expect(module.normalizePostcode("1000001")).toBe("1000-001");
    expect(module.normalizePostcode("PT-4000-001")).toBe("4000-001");
    expect(module.normalizePostcode("1000")).toBe("1000");
  });

  it("rejects malformed postcodes", async () => {
    const module = await portugal();
    expect(module.normalizePostcode("100")).toBeNull();
    expect(module.normalizePostcode("10000")).toBeNull();
    expect(module.normalizePostcode("ABCD-EFG")).toBeNull();
  });

  it("autocompletes by prefix, locality and district", async () => {
    const module = await portugal();
    expect(module.suggest("1000").some((item) => item.postcode === "1000")).toBe(true);
    expect(module.suggest("lisboa", 50).some((item) => item.detail === "Lisboa")).toBe(true);
    expect(module.suggest("porto", 50).some((item) => item.postcode === "4000")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Portugal: geography", () => {
  it("maps the major cities to their districts", () => {
    expect(lookupPostcode("1000-001")).toMatchObject({ district: "Lisboa" });
    expect(lookupPostcode("4000-001")).toMatchObject({ district: "Porto" });
    expect(lookupPostcode("9000-001")).toMatchObject({ district: "Madeira" });
    expect(lookupPostcode("8000-001")).toMatchObject({ district: "Faro" });
  });
});

describe("Portugal: result assembly", () => {
  it("shows the Lisbon delegation and the government", async () => {
    const module = await portugal();
    const result = resolve(module, "1000-001");

    expect(result.geography.postcode).toBe("1000-001");
    expect(result.groups.map((entry) => entry.id)).toEqual(["assembly", "government"]);

    const assembly = group(result, "assembly")?.officials ?? [];
    expect(assembly).toHaveLength(48);
    expect(assembly.every((official) => official.constituency === "Lisboa")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "António José Seguro",
      role: "President of Portugal",
    });
    expect(
      government.some(
        (official) => official.name === "Luís Montenegro" && official.role === "Prime Minister of Portugal",
      ),
    ).toBe(true);
  });

  it("uses the Porto and Madeira delegations", async () => {
    const module = await portugal();
    expect(group(resolve(module, "4000-001"), "assembly")?.officials).toHaveLength(40);
    expect(group(resolve(module, "9000-001"), "assembly")?.officials).toHaveLength(6);
  });

  it("returns null for an unknown prefix", async () => {
    const module = await portugal();
    expect(module.resolve?.("0000-000")).toBeNull();
  });
});
