import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/cn/geography";

async function china(): Promise<CountryModule> {
  const module = await getCountry("cn");
  if (!module) throw new Error("missing China");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("China: postcode handling", () => {
  it("normalises Chinese postal codes", async () => {
    const module = await china();
    expect(module.normalizePostcode("100000")).toBe("100000");
    expect(module.normalizePostcode("CN-510000")).toBe("510000");
    expect(module.normalizePostcode(" 200000 ")).toBe("200000");
  });

  it("rejects malformed postal codes", async () => {
    const module = await china();
    expect(module.normalizePostcode("10000")).toBeNull();
    expect(module.normalizePostcode("1000000")).toBeNull();
    expect(module.normalizePostcode("ABCDEF")).toBeNull();
  });

  it("autocompletes by code, district and province", async () => {
    const module = await china();
    expect(module.suggest("100000").some((item) => item.postcode === "100000")).toBe(true);
    expect(module.suggest("guangzhou", 50).some((item) => item.postcode === "510000")).toBe(true);
    expect(module.suggest("beijing", 50).some((item) => item.postcode === "100000")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("China: geography", () => {
  it("maps the major cities to their provinces", () => {
    expect(lookupPostcode("100000")).toMatchObject({
      states: ["Beijing"],
      exact: true,
    });
    expect(lookupPostcode("200000")).toMatchObject({ states: ["Shanghai"] });
    expect(lookupPostcode("510000")).toMatchObject({ states: ["Guangdong"] });
    expect(lookupPostcode("850000")).toMatchObject({ states: ["Tibet"] });
  });

  it("falls back to the province prefix for an unlisted code", () => {
    expect(lookupPostcode("100001")).toMatchObject({
      states: ["Beijing"],
      exact: false,
    });
    expect(lookupPostcode("990000")).toBeNull();
  });
});

describe("China: result assembly", () => {
  it("shows the Beijing delegation and the government", async () => {
    const module = await china();
    const result = resolve(module, "100000");

    expect(result.geography.postcode).toBe("100000");
    expect(result.geography.districts).toEqual([
      { label: "NPC delegation", value: "Beijing delegation" },
    ]);
    expect(result.groups.map((entry) => entry.id)).toEqual(["npc", "government"]);

    const npc = group(result, "npc")?.officials ?? [];
    expect(npc).toHaveLength(54);
    expect(npc.some((official) => official.name === "雷军")).toBe(true);
    expect(npc.every((official) => official.scope === "district")).toBe(true);
    expect(npc.every((official) => official.constituency === "Beijing delegation")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(4);
    expect(government[0]).toMatchObject({
      name: "Xi Jinping",
      role: "President of the People's Republic of China",
    });
    expect(
      government.some(
        (official) => official.name === "Li Qiang" && official.role === "Premier of the State Council",
      ),
    ).toBe(true);
  });

  it("uses the Guangdong and Tibet delegations", async () => {
    const module = await china();
    expect(group(resolve(module, "510000"), "npc")?.officials).toHaveLength(165);
    expect(group(resolve(module, "850000"), "npc")?.officials).toHaveLength(24);
  });

  it("resolves a prefix-only code with a note", async () => {
    const module = await china();
    const result = resolve(module, "100001");
    expect(group(result, "npc")?.officials).toHaveLength(54);
    expect(result.meta.notes.some((note) => note.includes("two-digit prefix"))).toBe(true);
  });

  it("returns null for an unknown prefix", async () => {
    const module = await china();
    expect(module.resolve?.("990000")).toBeNull();
  });
});
