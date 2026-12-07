import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/pk/geography";

async function pakistan(): Promise<CountryModule> {
  const module = await getCountry("pk");
  if (!module) throw new Error("missing Pakistan");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Pakistan: postcode handling", () => {
  it("normalises Pakistani postcodes", async () => {
    const module = await pakistan();
    expect(module.normalizePostcode("44000")).toBe("44000");
    expect(module.normalizePostcode("PK-54000")).toBe("54000");
    expect(module.normalizePostcode(" 74200 ")).toBe("74200");
  });

  it("rejects malformed postcodes", async () => {
    const module = await pakistan();
    expect(module.normalizePostcode("4400")).toBeNull();
    expect(module.normalizePostcode("440000")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode, locality and province", async () => {
    const module = await pakistan();
    expect(module.suggest("44000").some((item) => item.postcode === "44000")).toBe(true);
    expect(module.suggest("lahore", 50).some((item) => item.detail === "Punjab")).toBe(true);
    expect(module.suggest("sindh", 50).some((item) => item.detail === "Sindh")).toBe(true);
    expect(module.suggest("4")).toEqual([]);
  });
});

describe("Pakistan: geography", () => {
  it("maps the major cities to their provinces", () => {
    expect(lookupPostcode("44000")).toMatchObject({
      locality: "Islamabad Gpo",
      province: "Islamabad Capital Territory",
    });
    expect(lookupPostcode("54000")).toMatchObject({
      locality: "Lahore Gpo",
      province: "Punjab",
    });
    expect(lookupPostcode("74200")).toMatchObject({
      locality: "Karachi Gpo",
      province: "Sindh",
    });
    expect(lookupPostcode("25000")).toMatchObject({
      locality: "Peshawar Gpo",
      province: "Khyber Pakhtunkhwa",
    });
  });
});

describe("Pakistan: result assembly", () => {
  it("shows the Islamabad delegations and the government", async () => {
    const module = await pakistan();
    const result = resolve(module, "44000");

    expect(result.geography.postcode).toBe("44000");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national-assembly",
      "reserved",
      "senate",
      "government",
    ]);

    const assembly = group(result, "national-assembly")?.officials ?? [];
    expect(assembly).toHaveLength(3);
    expect(assembly.every((official) => official.constituency?.includes("ICT"))).toBe(true);

    expect(group(result, "reserved")?.officials).toHaveLength(10);

    const senate = group(result, "senate")?.officials ?? [];
    expect(senate).toHaveLength(4);
    expect(senate.every((official) => official.constituency === "Federal Capital")).toBe(
      true,
    );

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Asif Ali Zardari",
      role: "President of Pakistan",
    });
    expect(
      government.some(
        (official) => official.name === "Shehbaz Sharif" && official.role === "Prime Minister of Pakistan",
      ),
    ).toBe(true);
  });

  it("uses the Punjab and Sindh delegations", async () => {
    const module = await pakistan();
    const punjab = resolve(module, "54000");
    expect(group(punjab, "national-assembly")?.officials).toHaveLength(172);
    expect(group(punjab, "senate")?.officials).toHaveLength(23);

    const sindh = resolve(module, "74200");
    expect(group(sindh, "national-assembly")?.officials).toHaveLength(75);
    expect(group(sindh, "senate")?.officials).toHaveLength(23);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await pakistan();
    expect(module.resolve?.("99999")).toBeNull();
  });
});
