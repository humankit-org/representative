import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { germanMeps } from "@/countries/eu/de";
import { memberById } from "@/countries/de/officials/bundestag";
import { logoFor } from "@/countries/de/parties";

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

describe("Germany: postcode handling", () => {
  it("resolves a Berlin postcode", async () => {
    const result = expectOk(await resolve("10117", "de"));
    expect(area(result, "State")).toBe("Berlin");
    expect(district(result, "Bundestag constituency")).toContain("Berlin-Mitte");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("D-80331 München", "de"));
    expect(result.geography.postcode).toBe("80331");
  });

  it("rejects four digit postcodes", async () => {
    expectFailure(await resolve("1011", "de"), "invalid_postcode");
  });

  it("rejects unknown postcodes", async () => {
    expectFailure(await resolve("00000", "de"), "unknown_postcode");
  });
});

describe("Germany: geography", () => {
  it("resolves different states", async () => {
    expect(area(expectOk(await resolve("80331", "de")), "State")).toBe("Bayern");
    expect(area(expectOk(await resolve("20095", "de")), "State")).toBe("Hamburg");
    expect(area(expectOk(await resolve("04109", "de")), "State")).toBe("Sachsen");
  });
});

describe("Germany: officials", () => {
  it("uses the levels the country declared", async () => {
    const result = expectOk(await resolve("10117", "de"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "state",
      "national",
      "government",
      "supranational",
    ]);
  });

  it("returns a directly elected member first", async () => {
    const result = expectOk(await resolve("10117", "de"));
    const national = group(result, "national");
    expect(national?.officials[0]?.role).toContain("directly elected");
    expect(national?.officials[0]?.constituency).toBe("Berlin-Mitte");
  });

  it("returns the state premier and Landtag members", async () => {
    const result = expectOk(await resolve("10117", "de"));
    const regional = group(result, "state");
    expect(regional?.officials[0]?.role).toBe("Minister-President of Berlin");
    expect(regional?.officials.length).toBeGreaterThan(10);
  });

  it("returns the Chancellor and Federal President", async () => {
    const result = expectOk(await resolve("10117", "de"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("Federal Chancellor");
    expect(roles).toContain("Federal President");
  });

  it("lists the 96 German MEPs", () => {
    const meps = germanMeps();
    expect(meps).toHaveLength(96);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
    expect(
      meps.every((mep) => mep.photoUrl?.startsWith("https://howtheyvote.eu/files/members/")),
    ).toBe(true);
  });

  it("adds Bundestag portrait fallbacks where Wikidata has one", () => {
    expect(memberById("de:abgeordnetenwatch:29094")?.photoUrl).toContain(
      "commons.wikimedia.org",
    );
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("80331", "de"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Germany: autocomplete", () => {
  it("needs at least two characters", async () => {
    const de = await country("de");
    expect(de.suggest("1")).toEqual([]);
  });

  it("suggests postcodes by prefix", async () => {
    const de = await country("de");
    const suggestions = de.suggest("1011");
    expect(suggestions.some((entry) => entry.postcode === "10117")).toBe(true);
    expect(suggestions.every((entry) => entry.postcode.startsWith("1011"))).toBe(true);
  });
});

describe("Germany: party logos", () => {
  it("resolves a Bundestag fraction alias", () => {
    expect(logoFor("CDU/CSU")).toContain("commons.wikimedia.org");
  });

  it("resolves the national party inside an MEP label", () => {
    expect(logoFor("SPD · S&D")).toContain("commons.wikimedia.org");
    expect(logoFor("AfD · ESN")).toContain("commons.wikimedia.org");
  });

  it("returns undefined for unknown or independent members", () => {
    expect(logoFor("fraktionslos")).toBeUndefined();
    expect(logoFor(undefined)).toBeUndefined();
  });
});
