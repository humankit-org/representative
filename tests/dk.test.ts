import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { danishMeps } from "@/countries/eu";
import { logoFor } from "@/countries/dk/parties";
import { memberById } from "@/countries/dk/officials/national";
import photoData from "@/countries/dk/data/photos.json";

async function country(code: string) {
  const module = await getCountry(code);
  if (!module) throw new Error(`missing country ${code}`);
  return module;
}

function expectOk(outcome: ResolveOutcome) {
  if (!outcome.ok) throw new Error(`expected success, got ${outcome.reason}`);
  return outcome.result;
}

const area = (result: ReturnType<typeof expectOk>, label: string) =>
  result.geography.areas.find((fact) => fact.label === label)?.value;

const district = (result: ReturnType<typeof expectOk>, label: string) =>
  result.geography.districts.find((fact) => fact.label === label)?.value;

const group = (result: ReturnType<typeof expectOk>, id: string) =>
  result.groups.find((entry) => entry.id === id);

function expectFailure(outcome: ResolveOutcome, reason: string) {
  expect(outcome.ok).toBe(false);
  if (!outcome.ok) expect(outcome.reason).toBe(reason);
}

describe("Denmark: postcode handling", () => {
  it("accepts a bare four digit postcode", async () => {
    const result = expectOk(await resolve("2100", "dk"));
    expect(area(result, "Municipality")).toBe("København");
    expect(district(result, "Storkreds")).toBe("Københavns Storkreds");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("DK-2100 København Ø", "dk"));
    expect(result.geography.postcode).toBe("2100");
  });

  it("rejects input without four digits", async () => {
    expectFailure(await resolve("Copenhagen", "dk"), "invalid_postcode");
  });

  it("rejects well formed but unknown postcodes", async () => {
    expectFailure(await resolve("0000", "dk"), "unknown_postcode");
  });
});

describe("Denmark: geography", () => {
  it("resolves a provincial city", async () => {
    const result = expectOk(await resolve("8000", "dk"));
    expect(area(result, "Municipality")).toBe("Aarhus");
    expect(area(result, "Region")).toBe("Region Midtjylland");
    expect(district(result, "Storkreds")).toBe("Østjyllands Storkreds");
  });

  it("resolves an island municipality", async () => {
    const result = expectOk(await resolve("3700", "dk"));
    expect(area(result, "Municipality")).toBe("Bornholm");
    expect(district(result, "Storkreds")).toBe("Bornholms Storkreds");
  });

  it("does not resolve Greenland", async () => {
    expect((await resolve("3900", "dk")).ok).toBe(false);
  });
});

describe("Denmark: officials", () => {
  it("groups in the order the country declared", async () => {
    const result = expectOk(await resolve("2100", "dk"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "national",
      "government",
      "supranational",
    ]);
  });

  it("gives the mayor of the resolved kommune", async () => {
    const result = expectOk(await resolve("8000", "dk"));
    const local = group(result, "local");
    expect(local?.officials).toHaveLength(1);
    expect(local?.officials[0]?.role).toContain("Aarhus");
  });

  it("returns MPs for the resolved storkreds only", async () => {
    const result = expectOk(await resolve("2100", "dk"));
    const national = group(result, "national");
    expect(national?.officials.length).toBeGreaterThan(5);
    expect(
      national?.officials.every((official) => official.constituency === "Københavns Storkreds"),
    ).toBe(true);
  });

  it("lists all 15 MEPs as at-large", () => {
    const meps = danishMeps();
    expect(meps).toHaveLength(15);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("5000", "dk"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Denmark: member photos", () => {
  it("stores a licensed fallback for most members", () => {
    const photos = (photoData as unknown as { photos: Record<string, string> }).photos;
    expect(Object.keys(photos).length).toBeGreaterThan(150);
    for (const url of Object.values(photos)) {
      expect(url.startsWith("https://")).toBe(true);
      expect(new URL(url).host.endsWith("wikimedia.org")).toBe(true);
    }
  });

  it("applies the fallback to a member", () => {
    expect(memberById("dk:oda:aktor:18")?.photoUrl).toContain("commons.wikimedia.org");
  });
});

describe("Denmark: autocomplete", () => {
  it("needs at least two characters", async () => {
    const dk = await country("dk");
    expect(dk.suggest("2")).toEqual([]);
  });

  it("suggests by postcode", async () => {
    const dk = await country("dk");
    const suggestions = dk.suggest("210");
    expect(suggestions[0]?.postcode).toBe("2100");
    expect(suggestions[0]?.detail).toBe("København");
  });

  it("suggests by city name", async () => {
    const dk = await country("dk");
    const suggestions = dk.suggest("aarhus");
    expect(suggestions.some((entry) => entry.postcode === "8000")).toBe(true);
  });
});

describe("Denmark: party logos", () => {
  it("resolves Danish parties and English aliases", () => {
    expect(logoFor("Socialdemokratiet")).toContain("commons.wikimedia.org");
    expect(logoFor("Social Democrats (S)")).toContain("commons.wikimedia.org");
  });

  it("returns undefined for unknown parties", () => {
    expect(logoFor("Uden for folketingsgrupperne")).toBeUndefined();
  });
});
