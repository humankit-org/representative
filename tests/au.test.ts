import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/au/geography";

async function australia(): Promise<CountryModule> {
  const module = await getCountry("au");
  if (!module) throw new Error("missing Australia");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Australia: postcode handling", () => {
  it("normalises Australian postcodes", async () => {
    const module = await australia();
    expect(module.normalizePostcode("2000")).toBe("2000");
    expect(module.normalizePostcode("AU-0800")).toBe("0800");
    expect(module.normalizePostcode(" 2600 ")).toBe("2600");
  });

  it("rejects malformed postcodes", async () => {
    const module = await australia();
    expect(module.normalizePostcode("200")).toBeNull();
    expect(module.normalizePostcode("20000")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by postcode, electorate and state", async () => {
    const module = await australia();
    expect(module.suggest("2000").some((item) => item.postcode === "2000")).toBe(true);
    expect(module.suggest("grayndler", 50).some((item) => item.postcode === "2044")).toBe(true);
    expect(module.suggest("victoria", 50).some((item) => item.detail === "Victoria")).toBe(true);
    expect(module.suggest("2")).toEqual([]);
  });
});

describe("Australia: geography", () => {
  it("maps the major cities to their divisions", () => {
    expect(lookupPostcode("2000")).toMatchObject({
      states: ["NSW"],
      electorates: [{ name: "Sydney", share: 99 }],
    });
    expect(lookupPostcode("3000")).toMatchObject({
      states: ["VIC"],
      electorates: [{ name: "Melbourne", share: 100 }],
    });
    expect(lookupPostcode("0800")).toMatchObject({
      states: ["NT"],
      electorates: [{ name: "Solomon", share: 100 }],
    });
  });

  it("keeps a postcode that spans divisions", () => {
    expect(lookupPostcode("2600")?.electorates).toEqual([
      { name: "Canberra", share: 75 },
      { name: "Bean", share: 25 },
    ]);
  });
});

describe("Australia: result assembly", () => {
  it("shows the House, Senate and government for Sydney", async () => {
    const module = await australia();
    const result = resolve(module, "2000");

    expect(result.geography.postcode).toBe("2000");
    expect(result.geography.areas).toContainEqual({
      label: "State or territory",
      value: "New South Wales",
    });
    expect(result.groups.map((entry) => entry.id)).toEqual(["house", "senate", "government"]);

    const house = group(result, "house")?.officials ?? [];
    expect(house).toHaveLength(1);
    expect(house[0]).toMatchObject({ name: "Tanya Plibersek", constituency: "Sydney" });

    const senate = group(result, "senate")?.officials ?? [];
    expect(senate).toHaveLength(12);
    expect(senate.every((official) => official.constituency === "New South Wales")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(25);
    expect(government[0]).toMatchObject({ name: "Sam Mostyn", role: "Governor-General of Australia" });
    expect(
      government.some(
        (official) => official.name === "Anthony Albanese" && official.role === "Prime Minister",
      ),
    ).toBe(true);
  });

  it("lists both MPs and both senators for a split ACT postcode", async () => {
    const module = await australia();
    const result = resolve(module, "2600");
    expect(group(result, "house")?.officials).toHaveLength(2);
    expect(group(result, "senate")?.officials).toHaveLength(2);
    expect(result.meta.notes.some((note) => note.includes("2 federal divisions"))).toBe(true);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await australia();
    expect(module.resolve?.("9999")).toBeNull();
  });
});
