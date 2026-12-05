import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { logoFor } from "@/countries/gb/parties";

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

describe("Great Britain: postcode handling", () => {
  it("resolves a Westminster postcode", async () => {
    const result = expectOk(await resolve("SW1A 1AA", "gb"));
    expect(area(result, "Postcode sector")).toBe("SW1A 1");
    expect(district(result, "Constituency")).toBe("Cities of London and Westminster");
  });

  it("accepts a postcode without a space", async () => {
    const result = expectOk(await resolve("M11AE", "gb"));
    expect(result.geography.postcode).toBe("M1 1AE");
  });

  it("accepts a sector directly", async () => {
    const result = expectOk(await resolve("SW1A 1", "gb"));
    expect(district(result, "Constituency")).toBe("Cities of London and Westminster");
  });

  it("rejects nonsense", async () => {
    expectFailure(await resolve("12345", "gb"), "invalid_postcode");
  });

  it("rejects unknown sectors", async () => {
    expectFailure(await resolve("ZZ99 9ZZ", "gb"), "unknown_postcode");
  });
});

describe("Great Britain: geography", () => {
  it("resolves different nations", async () => {
    expect(district(expectOk(await resolve("EH1 1YZ", "gb")), "Constituency")).toBe(
      "Edinburgh East and Musselburgh",
    );
    expect(district(expectOk(await resolve("CF10 1EP", "gb")), "Constituency")).toBe(
      "Cardiff South and Penarth",
    );
    expect(district(expectOk(await resolve("B1 1BB", "gb")), "Constituency")).toBe(
      "Birmingham Ladywood",
    );
  });
});

describe("Great Britain: officials", () => {
  it("declares only the Commons and the government", async () => {
    const result = expectOk(await resolve("SW1A 1AA", "gb"));
    expect(result.groups.map((entry) => entry.id)).toEqual(["national", "government"]);
  });

  it("returns the sitting MP", async () => {
    const result = expectOk(await resolve("SW1A 1AA", "gb"));
    const mp = group(result, "national")?.officials[0];
    expect(mp?.name).toBe("Rachel Blake");
    expect(mp?.role).toBe("Member of Parliament");
  });

  it("returns the monarch and Prime Minister", async () => {
    const result = expectOk(await resolve("SW1A 1AA", "gb"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("Monarch");
    expect(roles).toContain("Prime Minister");
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("M1 1AE", "gb"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Great Britain: autocomplete", () => {
  it("needs at least two characters", async () => {
    const gb = await country("gb");
    expect(gb.suggest("S")).toEqual([]);
  });

  it("suggests postcode sectors", async () => {
    const gb = await country("gb");
    const suggestions = gb.suggest("SW1A");
    expect(suggestions.some((entry) => entry.postcode === "SW1A 1")).toBe(true);
  });
});

describe("Great Britain: party logos", () => {
  it("resolves the parties with verified logos", () => {
    expect(logoFor("Labour (Co-op)")).toContain("wikimedia.org");
    expect(logoFor("Liberal Democrat")).toContain("wikimedia.org");
    expect(logoFor("Scottish National Party")).toContain("wikimedia.org");
    expect(logoFor("Reform UK")).toContain("wikimedia.org");
  });

  it("returns undefined where no logo exists", () => {
    expect(logoFor("Conservative")).toBeUndefined();
    expect(logoFor("Independent")).toBeUndefined();
  });
});
