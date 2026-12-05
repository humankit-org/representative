import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/se/geography";
import { logoFor } from "@/countries/se/parties";

async function sweden(): Promise<CountryModule> {
  const module = await getCountry("se");
  if (!module) throw new Error("missing Sweden");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Sweden: postcode handling", () => {
  it("normalises Swedish postcodes", async () => {
    const module = await sweden();
    expect(module.normalizePostcode("111 20")).toBe("111 20");
    expect(module.normalizePostcode("11120")).toBe("111 20");
    expect(module.normalizePostcode("SE-111 20")).toBe("111 20");
    expect(module.normalizePostcode("SE11120")).toBe("111 20");
  });

  it("rejects malformed postcodes", async () => {
    const module = await sweden();
    expect(module.normalizePostcode("1112")).toBeNull();
    expect(module.normalizePostcode("111200")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode and city", async () => {
    const module = await sweden();
    expect(module.suggest("111").some((item) => item.postcode === "111 20")).toBe(true);
    expect(module.suggest("kiruna", 50).some((item) => item.postcode === "981 30")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Sweden: geography", () => {
  it("maps Stockholm, Gothenburg and Malmö to their own constituencies", () => {
    expect(lookupPostcode("111 20")).toMatchObject({
      city: "Stockholm",
      municipality: "Stockholm",
      municipalityCode: "0180",
      county: "Stockholms län",
      constituency: "Stockholms kommun",
    });
    expect(lookupPostcode("411 03")).toMatchObject({
      city: "Göteborg",
      municipality: "Göteborg",
      municipalityCode: "1480",
      county: "Västra Götalands län",
      constituency: "Göteborgs kommun",
    });
    expect(lookupPostcode("211 00")).toMatchObject({
      city: "Malmö",
      municipality: "Malmö",
      municipalityCode: "1280",
      county: "Skåne län",
      constituency: "Malmö kommun",
    });
  });

  it("keeps the municipality and the Riksdag constituency distinct", () => {
    expect(lookupPostcode("753 10")).toMatchObject({
      city: "Uppsala",
      municipality: "Uppsala",
      county: "Uppsala län",
      constituency: "Uppsala län",
    });
    expect(lookupPostcode("981 30")).toMatchObject({
      city: "Kiruna",
      municipality: "Kiruna",
      county: "Norrbottens län",
      constituency: "Norrbottens län",
    });
  });
});

describe("Sweden: result assembly", () => {
  it("shows Riksdag, government and European Parliament for Stockholm", async () => {
    const module = await sweden();
    const result = resolve(module, "111 20");

    expect(result.geography.postcode).toBe("111 20");
    expect(result.geography.locality).toBe("Stockholm");
    expect(result.geography.districts).toEqual([
      { label: "Riksdag constituency", value: "Stockholms kommun" },
    ]);
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "government",
      "supranational",
    ]);

    const national = group(result, "national")?.officials ?? [];
    expect(national).toHaveLength(33);
    expect(national.some((official) => official.name === "Carl Nordblom")).toBe(true);
    expect(national.every((official) => official.partyLogoUrl)).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(26);
    expect(government[0]).toMatchObject({ name: "Carl XVI Gustaf", role: "King" });
    expect(government[1]).toMatchObject({
      name: "Ulf Kristersson",
      role: "Prime Minister",
      party: "Moderaterna",
    });
    expect(
      government.some(
        (official) =>
          official.name === "Ebba Busch" && official.role === "Minister for Foreign Affairs",
      ),
    ).toBe(true);
    expect(
      government.some(
        (official) =>
          official.name === "Elisabeth Thand Ringqvist" &&
          official.party === "Centerpartiet",
      ),
    ).toBe(true);

    const meps = group(result, "supranational")?.officials ?? [];
    expect(meps).toHaveLength(20);
    expect(meps.some((official) => official.name === "Tomas Tobé")).toBe(true);
    expect(meps.every((official) => official.constituency === "All of Sweden")).toBe(true);
    expect(result.meta.notes.some((note) => note.includes("Emma Ytterell"))).toBe(true);
    expect(result.meta.notes.some((note) => note.includes("Riksdag"))).toBe(true);
  });

  it("uses the Gothenburg constituency for Gothenburg postcodes", async () => {
    const module = await sweden();
    const result = resolve(module, "411 03");

    expect(result.geography.areas).toContainEqual({
      label: "County",
      value: "Västra Götalands län",
    });
    expect(group(result, "national")?.officials).toHaveLength(18);
    expect(
      group(result, "national")?.officials.some((official) => official.name === "David Josefsson"),
    ).toBe(true);
  });

  it("returns all Uppsala and Norrbotten constituency members", async () => {
    const module = await sweden();
    expect(group(resolve(module, "753 10"), "national")?.officials).toHaveLength(13);
    expect(group(resolve(module, "981 30"), "national")?.officials).toHaveLength(8);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await sweden();
    expect(module.resolve?.("000 00")).toBeNull();
  });
});

describe("Sweden: party logos", () => {
  it("resolves all eight national parties by name", () => {
    for (const party of [
      "Socialdemokraterna",
      "Moderaterna",
      "Sverigedemokraterna",
      "Centerpartiet",
      "Vänsterpartiet",
      "Kristdemokraterna",
      "Miljöpartiet de gröna",
      "Liberalerna",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });

  it("resolves Riksdagen's short party codes", () => {
    for (const code of ["S", "M", "SD", "C", "V", "KD", "MP", "L"]) {
      expect(logoFor(code), code).toContain("wikimedia.org");
    }
  });
});
