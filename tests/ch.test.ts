import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/ch/geography";
import { logoFor } from "@/countries/ch/parties";

async function switzerland(): Promise<CountryModule> {
  const module = await getCountry("ch");
  if (!module) throw new Error("missing Switzerland");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Switzerland: postcode handling", () => {
  it("normalises Swiss postcodes", async () => {
    const module = await switzerland();
    expect(module.normalizePostcode("8001")).toBe("8001");
    expect(module.normalizePostcode("CH-1201")).toBe("1201");
    expect(module.normalizePostcode(" ch 3001 ")).toBe("3001");
  });

  it("rejects malformed postcodes", async () => {
    const module = await switzerland();
    expect(module.normalizePostcode("800")).toBeNull();
    expect(module.normalizePostcode("80012")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by postcode and municipality", async () => {
    const module = await switzerland();
    expect(module.suggest("8001").some((item) => item.postcode === "8001")).toBe(true);
    expect(module.suggest("lugano", 50).some((item) => item.postcode === "6900")).toBe(true);
    expect(module.suggest("8")).toEqual([]);
  });
});

describe("Switzerland: geography", () => {
  it("maps the major cities to their cantons", () => {
    expect(lookupPostcode("8001")).toMatchObject({
      locality: "Zürich",
      cantons: ["ZH"],
    });
    expect(lookupPostcode("1201")).toMatchObject({
      locality: "Genève",
      cantons: ["GE"],
    });
    expect(lookupPostcode("3001")).toMatchObject({
      locality: "Bern",
      cantons: ["BE"],
    });
    expect(lookupPostcode("4001")).toMatchObject({
      locality: "Basel",
      cantons: ["BS"],
    });
    expect(lookupPostcode("9000")).toMatchObject({
      locality: "St. Gallen",
      cantons: ["SG"],
    });
  });

  it("keeps a postcode that straddles cantons", () => {
    expect(lookupPostcode("9100")?.cantons).toEqual(["AR", "SG"]);
  });
});

describe("Switzerland: result assembly", () => {
  it("shows both chambers and the government for Zurich", async () => {
    const module = await switzerland();
    const result = resolve(module, "8001");

    expect(result.geography.postcode).toBe("8001");
    expect(result.geography.locality).toBe("Zürich");
    expect(result.geography.districts).toEqual([
      { label: "Cantonal constituency", value: "Zurich" },
    ]);
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "states",
      "government",
    ]);

    const national = group(result, "national")?.officials ?? [];
    expect(national).toHaveLength(36);
    expect(national.filter((official) => official.partyLogoUrl).length).toBeGreaterThan(30);
    expect(national.every((official) => official.constituency === "Zurich")).toBe(true);

    const states = group(result, "states")?.officials ?? [];
    expect(states).toHaveLength(2);
    expect(states.every((official) => official.constituency === "Zurich")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(8);
    expect(government[0]).toMatchObject({
      name: "Guy Parmelin",
      role: expect.stringContaining("President of the Confederation"),
    });
    expect(government[1]).toMatchObject({
      name: "Ignazio Cassis",
      role: expect.stringContaining("Vice President"),
    });
    expect(government.some((official) => official.name === "Viktor Rossi")).toBe(true);
  });

  it("uses every covering canton for a cross-canton postcode", async () => {
    const module = await switzerland();
    const result = resolve(module, "9100");

    expect(result.geography.areas).toContainEqual({
      label: "Canton",
      value: "Appenzell Ausserrhoden, St. Gallen",
    });
    expect(group(result, "national")?.officials).toHaveLength(13);
    expect(group(result, "states")?.officials).toHaveLength(3);
    expect(result.meta.notes.some((note) => note.includes("crosses a cantonal boundary"))).toBe(
      true,
    );
  });

  it("returns null for an unknown postcode", async () => {
    const module = await switzerland();
    expect(module.resolve?.("0000")).toBeNull();
  });
});

describe("Switzerland: party logos", () => {
  it("resolves the eight main parties by name", () => {
    for (const party of [
      "Swiss People's Party",
      "Social Democratic Party",
      "FDP.The Liberals",
      "The Centre",
      "Green Party",
      "Green Liberal Party",
      "Evangelical People's Party",
      "Geneva Citizens' Movement",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });
});
