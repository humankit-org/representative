import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { polishMeps } from "@/countries/eu/pl";
import { logoFor } from "@/countries/pl/parties";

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

const group = (result: ReturnType<typeof expectOk>, id: string) =>
  result.groups.find((entry) => entry.id === id);

function expectFailure(outcome: ResolveOutcome, reason: string) {
  expect(outcome.ok).toBe(false);
  if (!outcome.ok) expect(outcome.reason).toBe(reason);
}

describe("Poland: postcode handling", () => {
  it("resolves a Warsaw postcode", async () => {
    const result = expectOk(await resolve("00-001", "pl"));
    expect(area(result, "Miasto")).toBe("Warszawa");
    expect(area(result, "Województwo")).toBe("Mazowieckie");
  });

  it("accepts a postcode without the hyphen", async () => {
    const result = expectOk(await resolve("00001", "pl"));
    expect(result.geography.postcode).toBe("00-001");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("PL 30-001 Kraków", "pl"));
    expect(result.geography.postcode).toBe("30-001");
  });

  it("rejects input without five digits", async () => {
    expectFailure(await resolve("0001", "pl"), "invalid_postcode");
  });

  it("rejects unknown postcodes", async () => {
    expectFailure(await resolve("99-999", "pl"), "unknown_postcode");
  });
});

describe("Poland: geography", () => {
  it("resolves different voivodeships", async () => {
    expect(area(expectOk(await resolve("30-001", "pl")), "Województwo")).toBe("Małopolskie");
    expect(area(expectOk(await resolve("80-001", "pl")), "Województwo")).toBe("Pomorskie");
    expect(area(expectOk(await resolve("50-001", "pl")), "Województwo")).toBe("Dolnośląskie");
  });
});

describe("Poland: officials", () => {
  it("uses the levels the country declared", async () => {
    const result = expectOk(await resolve("00-001", "pl"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "senate",
      "government",
      "supranational",
    ]);
  });

  it("lists the voivodeship's Sejm and Senate delegations", async () => {
    const result = expectOk(await resolve("00-001", "pl"));
    expect(group(result, "national")?.officials.length).toBe(63);
    expect(group(result, "senate")?.officials.length).toBe(13);
  });

  it("returns the President and Prime Minister", async () => {
    const result = expectOk(await resolve("00-001", "pl"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("President");
    expect(roles).toContain("Prime Minister");
  });

  it("lists the 53 Polish MEPs", () => {
    const meps = polishMeps();
    expect(meps).toHaveLength(53);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("30-001", "pl"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Poland: autocomplete", () => {
  it("needs at least two characters", async () => {
    const pl = await country("pl");
    expect(pl.suggest("0")).toEqual([]);
  });

  it("suggests postcodes by prefix", async () => {
    const pl = await country("pl");
    const suggestions = pl.suggest("00-0");
    expect(suggestions.some((entry) => entry.postcode === "00-001")).toBe(true);
  });
});

describe("Poland: party logos", () => {
  it("resolves the parties with verified logos", () => {
    expect(logoFor("PSL-TD")).toContain("wikimedia.org");
    expect(logoFor("Polska2050-TD")).toContain("wikimedia.org");
    expect(logoFor("Lewica")).toContain("wikimedia.org");
  });

  it("returns undefined where no logo exists", () => {
    expect(logoFor("PiS")).toBeUndefined();
    expect(logoFor("KO")).toBeUndefined();
  });
});
