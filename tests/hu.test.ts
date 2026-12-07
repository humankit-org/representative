import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/hu/geography";
import { MEMBERS } from "@/countries/hu/officials/members";

async function hungary(): Promise<CountryModule> {
  const module = await getCountry("hu");
  if (!module) throw new Error("missing Hungary");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Hungary: postcode handling", () => {
  it("normalises Hungarian postcodes", async () => {
    const module = await hungary();
    expect(module.normalizePostcode("1051")).toBe("1051");
    expect(module.normalizePostcode("HU-1051")).toBe("1051");
    expect(module.normalizePostcode("H 1051")).toBe("1051");
  });

  it("rejects malformed postcodes", async () => {
    const module = await hungary();
    expect(module.normalizePostcode("105")).toBeNull();
    expect(module.normalizePostcode("10511")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by code, settlement and county", async () => {
    const module = await hungary();
    expect(module.suggest("105").some((item) => item.postcode === "1051")).toBe(true);
    expect(module.suggest("budapest", 50).some((item) => item.detail === "Budapest")).toBe(true);
    expect(module.suggest("debrecen", 50).some((item) => item.postcode === "4024")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Hungary: geography", () => {
  it("maps the major cities to their counties", () => {
    expect(lookupPostcode("1051")).toMatchObject({
      county: "Budapest",
      settlement: "Budapest",
    });
    expect(lookupPostcode("4024")).toMatchObject({
      county: "Hajdú-Bihar",
      settlement: "Debrecen",
    });
    expect(lookupPostcode("6720")).toMatchObject({
      county: "Csongrád",
      settlement: "Szeged",
    });
    expect(lookupPostcode("7621")).toMatchObject({
      county: "Baranya",
      settlement: "Pécs",
    });
  });
});

describe("Hungary: result assembly", () => {
  it("shows the Budapest delegation, national list and government", async () => {
    const module = await hungary();
    const result = resolve(module, "1051");

    expect(result.geography.postcode).toBe("1051");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "assembly",
      "national-list",
      "government",
    ]);

    expect(group(result, "assembly")?.officials).toHaveLength(16);
    expect(group(result, "national-list")?.officials).toHaveLength(93);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "András Baka",
      role: "President of Hungary",
      party: "Independent",
    });
    expect(government[1]).toMatchObject({
      name: "Péter Magyar",
      role: "Prime Minister of Hungary",
      party: "TISZA",
    });
  });

  it("uses the county delegations", async () => {
    const module = await hungary();
    expect(group(resolve(module, "4024"), "assembly")?.officials).toHaveLength(6);
    expect(group(resolve(module, "6720"), "assembly")?.officials).toHaveLength(4);
    expect(group(resolve(module, "7621"), "assembly")?.officials).toHaveLength(4);
    expect(group(resolve(module, "9021"), "assembly")?.officials).toHaveLength(5);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await hungary();
    expect(module.resolve?.("0000")).toBeNull();
  });
});

describe("Hungary: snapshot integrity", () => {
  it("has 199 members with the expected chamber split", () => {
    expect(MEMBERS).toHaveLength(199);
    expect(MEMBERS.filter((member) => !member.nationalList)).toHaveLength(106);
    expect(MEMBERS.filter((member) => member.nationalList)).toHaveLength(93);
    expect(MEMBERS.every((member) => !member.name.includes("\uFFFD"))).toBe(true);
  });
});
