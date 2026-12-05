import { describe, expect, it } from "vitest";
import { resolve, supportedCountries } from "@/core/registry";
import { danishMeps } from "@/countries/eu";

function expectOk(outcome: ReturnType<typeof resolve>) {
  if (!outcome.ok) throw new Error(`expected success, got ${outcome.reason}`);
  return outcome.result;
}

describe("registry", () => {
  it("advertises Denmark", () => {
    expect(supportedCountries().map((c) => c.code)).toEqual(["dk"]);
  });

  it("rejects unsupported countries", () => {
    const outcome = resolve("2100", "us");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unsupported_country");
  });
});

describe("postcode handling", () => {
  it("accepts a bare four digit postcode", () => {
    expect(expectOk(resolve("2100")).geography.kommune).toBe("København");
  });

  it("tolerates surrounding text", () => {
    expect(expectOk(resolve("DK-2100 København Ø")).geography.postcode).toBe("2100");
  });

  it("rejects input without four digits", () => {
    const outcome = resolve("Copenhagen");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("invalid_postcode");
  });

  it("rejects well formed but unknown postcodes", () => {
    const outcome = resolve("0000");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unknown_postcode");
  });
});

describe("geography", () => {
  it("resolves a provincial city", () => {
    const { geography } = expectOk(resolve("8000"));
    expect(geography.kommune).toBe("Aarhus");
    expect(geography.region).toBe("Region Midtjylland");
    expect(geography.storkreds).toBe("Østjyllands Storkreds");
  });

  it("resolves a suburb that shares its postcode with neighbours", () => {
    expect(expectOk(resolve("2600")).geography.kommune).toBe("Glostrup");
  });

  it("resolves an island municipality", () => {
    const { geography } = expectOk(resolve("3700"));
    expect(geography.kommune).toBe("Bornholm");
    expect(geography.storkreds).toBe("Bornholms Storkreds");
  });

  it("does not resolve Greenland", () => {
    expect(resolve("3900").ok).toBe(false);
  });
});

describe("officials", () => {
  it("groups in a fixed order", () => {
    const { groups } = expectOk(resolve("2100"));
    expect(groups.map((g) => g.category)).toEqual([
      "local",
      "national",
      "government",
      "supranational",
    ]);
  });

  it("gives the mayor of the resolved kommune", () => {
    const { groups, geography } = expectOk(resolve("8000"));
    const local = groups.find((g) => g.category === "local");
    expect(local?.officials).toHaveLength(1);
    expect(local?.officials[0]?.role).toContain("Aarhus");
    expect(local?.officials[0]?.scope).toBe("district");
    expect(geography.kommune).toBe("Aarhus");
  });

  it("returns MPs for the resolved storkreds only", () => {
    const { groups, geography } = expectOk(resolve("2100"));
    const national = groups.find((g) => g.category === "national");
    expect(national?.officials.length).toBeGreaterThan(5);
    expect(national?.officials.every((m) => m.constituency === geography.storkreds)).toBe(true);
  });

  it("lists all 15 MEPs as at-large", () => {
    const meps = danishMeps();
    expect(meps).toHaveLength(15);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", () => {
    const { groups } = expectOk(resolve("5000"));
    for (const official of groups.flatMap((g) => g.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});
