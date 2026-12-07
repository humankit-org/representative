import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/at/geography";
import { logoFor } from "@/countries/at/parties";

async function austria(): Promise<CountryModule> {
  const module = await getCountry("at");
  if (!module) throw new Error("missing Austria");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Austria: postcode handling", () => {
  it("normalises Austrian postcodes", async () => {
    const module = await austria();
    expect(module.normalizePostcode("1010")).toBe("1010");
    expect(module.normalizePostcode("AT-8010")).toBe("8010");
    expect(module.normalizePostcode(" 6020 ")).toBe("6020");
  });

  it("rejects malformed postcodes", async () => {
    const module = await austria();
    expect(module.normalizePostcode("101")).toBeNull();
    expect(module.normalizePostcode("10100")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by postcode, municipality and state", async () => {
    const module = await austria();
    expect(module.suggest("1010").some((item) => item.postcode === "1010")).toBe(true);
    expect(module.suggest("graz", 50).some((item) => item.postcode === "8010")).toBe(true);
    expect(module.suggest("vienna", 100).some((item) => item.postcode === "1010")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Austria: geography", () => {
  it("maps the major cities to their states", () => {
    expect(lookupPostcode("1010")).toMatchObject({
      locality: "Wien, Innere Stadt",
      states: ["Wien"],
    });
    expect(lookupPostcode("8010")).toMatchObject({
      locality: "Graz",
      states: ["Steiermark"],
    });
    expect(lookupPostcode("4020")).toMatchObject({
      municipalities: ["Linz Stadt", "Politischer Bezirk Linz-Land"],
      states: ["Oberösterreich"],
    });
    expect(lookupPostcode("6020")).toMatchObject({
      states: ["Tirol"],
    });
  });
});

describe("Austria: result assembly", () => {
  it("shows both chambers, the federal list and the government for Vienna", async () => {
    const module = await austria();
    const result = resolve(module, "1010");

    expect(result.geography.postcode).toBe("1010");
    expect(result.geography.areas).toContainEqual({
      label: "State",
      value: "Vienna",
    });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "federal",
      "federal-list",
      "government",
    ]);

    const national = group(result, "national")?.officials ?? [];
    expect(national).toHaveLength(31);
    expect(national.some((official) => official.name === "Doris Bures")).toBe(true);
    expect(national.every((official) => official.partyLogoUrl)).toBe(true);
    expect(
      national.every((official) => /Wien|Vienna/.test(official.constituency ?? "")),
    ).toBe(true);

    const federal = group(result, "federal")?.officials ?? [];
    expect(federal).toHaveLength(10);
    expect(federal.every((official) => official.constituency?.includes("Vienna"))).toBe(true);

    const federalList = group(result, "federal-list")?.officials ?? [];
    expect(federalList).toHaveLength(19);
    expect(federalList.every((official) => official.scope === "at-large")).toBe(true);
    expect(federalList.every((official) => official.constituency === "Federal list")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(15);
    expect(government[0]).toMatchObject({
      name: "Alexander Van der Bellen",
      role: "Federal President",
    });
    expect(
      government.some(
        (official) =>
          official.name === "Christian Stocker" && official.role === "Federal Chancellor",
      ),
    ).toBe(true);
  });

  it("uses the Styrian delegation for Graz", async () => {
    const module = await austria();
    const result = resolve(module, "8010");
    expect(group(result, "national")?.officials).toHaveLength(28);
    expect(group(result, "federal")?.officials).toHaveLength(9);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await austria();
    expect(module.resolve?.("0000")).toBeNull();
  });
});

describe("Austria: party logos", () => {
  it("resolves the five main parties by name and abbreviation", () => {
    for (const party of [
      "Social Democratic Party of Austria",
      "Austrian People's Party",
      "Freedom Party of Austria",
      "NEOS – The New Austria",
      "The Greens",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });
});
