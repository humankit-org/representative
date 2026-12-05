import { describe, expect, it } from "vitest";
import { resolve, supportedCountries } from "@/core/registry";
import { danishMeps } from "@/countries/eu";
import { germanMeps } from "@/countries/eu/de";

function expectOk(outcome: ReturnType<typeof resolve>) {
  if (!outcome.ok) throw new Error(`expected success, got ${outcome.reason}`);
  return outcome.result;
}

const area = (result: ReturnType<typeof expectOk>, label: string) =>
  result.geography.areas.find((fact) => fact.label === label)?.value;

const district = (result: ReturnType<typeof expectOk>, label: string) =>
  result.geography.districts.find((fact) => fact.label === label)?.value;

const group = (result: ReturnType<typeof expectOk>, category: string) =>
  result.groups.find((entry) => entry.category === category);

describe("registry", () => {
  it("advertises both countries", () => {
    expect(supportedCountries().map((c) => c.code)).toEqual(["dk", "de"]);
  });

  it("rejects unsupported countries", () => {
    const outcome = resolve("2100", "us");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unsupported_country");
  });
});

describe("Denmark", () => {
  it("accepts a bare four digit postcode", () => {
    const result = expectOk(resolve("2100", "dk"));
    expect(area(result, "Municipality")).toBe("København");
    expect(district(result, "Storkreds")).toBe("Københavns Storkreds");
  });

  it("tolerates surrounding text", () => {
    expect(expectOk(resolve("DK-2100 København Ø", "dk")).geography.postcode).toBe("2100");
  });

  it("rejects input without four digits", () => {
    const outcome = resolve("Copenhagen", "dk");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("invalid_postcode");
  });

  it("rejects well formed but unknown postcodes", () => {
    const outcome = resolve("0000", "dk");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unknown_postcode");
  });

  it("resolves a provincial city", () => {
    const result = expectOk(resolve("8000", "dk"));
    expect(area(result, "Municipality")).toBe("Aarhus");
    expect(area(result, "Region")).toBe("Region Midtjylland");
    expect(district(result, "Storkreds")).toBe("Østjyllands Storkreds");
  });

  it("resolves an island municipality", () => {
    const result = expectOk(resolve("3700", "dk"));
    expect(area(result, "Municipality")).toBe("Bornholm");
    expect(district(result, "Storkreds")).toBe("Bornholms Storkreds");
  });

  it("does not resolve Greenland", () => {
    expect(resolve("3900", "dk").ok).toBe(false);
  });

  it("groups in a fixed order", () => {
    const result = expectOk(resolve("2100", "dk"));
    expect(result.groups.map((g) => g.category)).toEqual([
      "local",
      "national",
      "government",
      "supranational",
    ]);
  });

  it("lists all 15 MEPs as at-large", () => {
    const meps = danishMeps();
    expect(meps).toHaveLength(15);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });
});

describe("Germany", () => {
  it("resolves a Berlin postcode", () => {
    const result = expectOk(resolve("10117", "de"));
    expect(area(result, "State")).toBe("Berlin");
    expect(district(result, "Bundestag constituency")).toContain("Berlin-Mitte");
  });

  it("tolerates surrounding text", () => {
    expect(expectOk(resolve("D-80331 München", "de")).geography.postcode).toBe("80331");
  });

  it("rejects four digit postcodes", () => {
    const outcome = resolve("1011", "de");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("invalid_postcode");
  });

  it("rejects unknown postcodes", () => {
    const outcome = resolve("00000", "de");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unknown_postcode");
  });

  it("resolves different states", () => {
    expect(area(expectOk(resolve("80331", "de")), "State")).toBe("Bayern");
    expect(area(expectOk(resolve("20095", "de")), "State")).toBe("Hamburg");
    expect(area(expectOk(resolve("04109", "de")), "State")).toBe("Sachsen");
  });

  it("has no local tier", () => {
    const result = expectOk(resolve("10117", "de"));
    expect(result.groups.map((g) => g.category)).toEqual([
      "regional",
      "national",
      "government",
      "supranational",
    ]);
  });

  it("returns a directly elected member first", () => {
    const national = group(expectOk(resolve("10117", "de")), "national");
    expect(national?.officials[0]?.role).toContain("directly elected");
    expect(national?.officials[0]?.constituency).toBe("Berlin-Mitte");
  });

  it("returns the state premier and Landtag members", () => {
    const regional = group(expectOk(resolve("10117", "de")), "regional");
    expect(regional?.officials[0]?.role).toBe("Minister-President of Berlin");
    expect(regional?.officials.length).toBeGreaterThan(10);
  });

  it("returns the Chancellor and Federal President", () => {
    const government = group(expectOk(resolve("10117", "de")), "government");
    const roles = government?.officials.map((official) => official.role);
    expect(roles).toContain("Federal Chancellor");
    expect(roles).toContain("Federal President");
  });

  it("lists the 96 German MEPs", () => {
    const meps = germanMeps();
    expect(meps).toHaveLength(96);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", () => {
    const result = expectOk(resolve("80331", "de"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});
