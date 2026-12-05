import { describe, expect, it } from "vitest";
import type { ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { buildResult } from "@/countries/ca/represent";
import { quebecMnaForDistrict, quebecMnaForPoint } from "@/countries/ca/quebec";
import { logoFor } from "@/countries/ca/parties";

async function ca() {
  const module = await getCountry("ca");
  if (!module) throw new Error("missing Canada");
  return module;
}

const postal = {
  code: "M5V3A8",
  city: "TORONTO",
  province: "ON",
  centroid: { coordinates: [-79.395496, 43.647791] as [number, number] },
  representatives_centroid: [
    {
      name: "Olivia Chow",
      district_name: "Toronto",
      elected_office: "Mayor",
      party_name: "",
      representative_set_name: "Toronto City Council",
    },
    {
      name: "Ausma Malik",
      district_name: "Spadina-Fort York",
      elected_office: "Councillor",
      party_name: "",
      representative_set_name: "Toronto City Council",
    },
    {
      name: "Chris Glover",
      district_name: "Spadina—Fort York",
      elected_office: "MPP",
      party_name: "New Democratic Party of Ontario",
      representative_set_name: "Legislative Assembly of Ontario",
    },
    {
      name: "Chi Nguyen",
      district_name: "Spadina—Harbourfront",
      elected_office: "MP",
      party_name: "Liberal",
      representative_set_name: "House of Commons",
    },
  ],
};

const provincial = {
  name: "Chris Glover",
  district: "Spadina—Fort York",
  role: "Member of Provincial Parliament",
  party: "New Democratic Party of Ontario",
  source: "Represent (Open North)",
  updatedAt: "2026-12-05",
};

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Canada: postcode handling", () => {
  it("normalises Canadian postal codes", async () => {
    const module = await ca();
    expect(module.normalizePostcode("m5v3a8")).toBe("M5V 3A8");
    expect(module.normalizePostcode("M5V 3A8")).toBe("M5V 3A8");
    expect(module.normalizePostcode("K1A 0A6")).toBe("K1A 0A6");
  });

  it("rejects malformed postal codes", async () => {
    const module = await ca();
    expect(module.normalizePostcode("12345")).toBeNull();
    expect(module.normalizePostcode("M5V 3A")).toBeNull();
  });

  it("does not pretend to have an autocomplete list", async () => {
    const module = await ca();
    expect(module.suggest("M5V")).toEqual([]);
  });
});

describe("Canada: result assembly", () => {
  it("builds House, provincial and government panels", () => {
    const result = buildResult(postal, provincial);
    expect(result.geography.postcode).toBe("M5V 3A8");
    expect(result.geography.locality).toBe("Toronto");
    expect(result.geography.districts.find((fact) => fact.label === "Federal riding")?.value).toBe(
      "Spadina—Harbourfront",
    );
    expect(
      result.geography.districts.find((fact) => fact.label === "Provincial district")?.value,
    ).toBe("Spadina—Fort York");
    expect(result.geography.districts.find((fact) => fact.label === "Municipal ward")?.value).toBe(
      "Spadina-Fort York",
    );

    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "provincial",
      "government",
    ]);
    expect(group(result, "national")?.title).toBe("House of Commons");
    expect(group(result, "national")?.officials[0]?.name).toBe("Chi Nguyen");
    expect(group(result, "national")?.officials[0]?.role).toBe("Member of Parliament");
    expect(group(result, "provincial")?.title).toBe("Legislative Assembly of Ontario");
    expect(group(result, "provincial")?.officials[0]?.name).toBe("Chris Glover");
    expect(group(result, "provincial")?.officials[0]?.role).toBe(
      "Member of Provincial Parliament",
    );

    const government = group(result, "government")?.officials ?? [];
    expect(government.map((official) => official.role)).toEqual([
      "King",
      "Governor General",
      "Prime Minister",
    ]);
    expect(government[2]?.name).toBe("Mark Carney");
    expect(government[2]?.party).toBe("Liberal");
    expect(government[2]?.partyLogoUrl).toContain("wikimedia.org");
  });

  it("omits the provincial panel when no provincial member is resolved", () => {
    const result = buildResult(postal, null);
    expect(result.groups.map((entry) => entry.id)).toEqual(["national", "government"]);
  });
});

describe("Canada: Quebec", () => {
  it("maps Old Montreal to the 2026 Sainte-Marie-Saint-Jacques MNA", () => {
    const mna = quebecMnaForPoint(-73.553915, 45.508412);
    expect(mna?.name).toBe("Roxane Milot");
    expect(mna?.district).toBe("Sainte-Marie-Saint-Jacques");
    expect(mna?.party).toBe("Québec solidaire");
  });

  it("matches district names across dash variants", () => {
    const mna = quebecMnaForDistrict("Sainte-Marie–Saint-Jacques");
    expect(mna?.name).toBe("Roxane Milot");
  });

  it("returns nothing for a seat with no current member", () => {
    expect(quebecMnaForDistrict("Granby")).toBeNull();
  });
});

describe("Canada: party logos", () => {
  it("resolves the major federal and Quebec parties", () => {
    expect(logoFor("Liberal")).toContain("wikimedia.org");
    expect(logoFor("Conservative")).toContain("wikimedia.org");
    expect(logoFor("NDP")).toContain("wikimedia.org");
    expect(logoFor("Bloc Québécois")).toContain("wikimedia.org");
    expect(logoFor("Parti Québécois")).toContain("wikimedia.org");
    expect(logoFor("Quebec Liberal Party")).toContain("wikimedia.org");
    expect(logoFor("Coalition Avenir Québec")).toContain("wikimedia.org");
  });

  it("leaves parties without a verified logo as text", () => {
    expect(logoFor("Saskatchewan Party")).toBeUndefined();
    expect(logoFor("Progressive Conservative Party of New Brunswick")).toBeUndefined();
  });
});
