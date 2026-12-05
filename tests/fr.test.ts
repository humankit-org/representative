import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { frenchMeps } from "@/countries/eu/fr";
import { logoFor } from "@/countries/fr/parties";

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

describe("France: postcode handling", () => {
  it("resolves a Paris arrondissement", async () => {
    const result = expectOk(await resolve("75001", "fr"));
    expect(area(result, "Commune")).toBe("Paris 01");
    expect(area(result, "Département")).toBe("Paris");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("F-13001 Marseille", "fr"));
    expect(result.geography.postcode).toBe("13001");
  });

  it("rejects four digit postcodes", async () => {
    expectFailure(await resolve("7500", "fr"), "invalid_postcode");
  });

  it("rejects unknown postcodes", async () => {
    expectFailure(await resolve("99999", "fr"), "unknown_postcode");
  });
});

describe("France: geography", () => {
  it("resolves a provincial city", async () => {
    const result = expectOk(await resolve("35000", "fr"));
    expect(area(result, "Commune")).toBe("Rennes");
    expect(area(result, "Département")).toBe("Ille-et-Vilaine");
  });

  it("resolves a Corsican postcode", async () => {
    const result = expectOk(await resolve("20000", "fr"));
    expect(area(result, "Département")).toBe("Corse-du-Sud");
  });
});

describe("France: officials", () => {
  it("uses the levels the country declared", async () => {
    const result = expectOk(await resolve("75001", "fr"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "national",
      "senate",
      "government",
      "supranational",
    ]);
  });

  it("lists every deputy when a postcode spans seats", async () => {
    const result = expectOk(await resolve("75001", "fr"));
    expect(group(result, "national")?.officials.length).toBeGreaterThanOrEqual(17);
    expect(result.meta.notes.some((note) => note.includes("spans 18"))).toBe(true);
  });

  it("lists a single deputy where the seat is unambiguous", async () => {
    const result = expectOk(await resolve("20000", "fr"));
    expect(group(result, "national")?.officials.length).toBeGreaterThanOrEqual(1);
  });

  it("finds the parent-city mayor for an arrondissement", async () => {
    const result = expectOk(await resolve("75001", "fr"));
    const mayor = group(result, "local")?.officials[0];
    expect(mayor?.name).toBe("Emmanuel Grégoire");
    expect(mayor?.role).toContain("Paris");
  });

  it("returns senators for the département", async () => {
    const result = expectOk(await resolve("35000", "fr"));
    expect((group(result, "senate")?.officials.length ?? 0)).toBeGreaterThan(0);
  });

  it("returns the President and Prime Minister", async () => {
    const result = expectOk(await resolve("75001", "fr"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("President of the Republic");
    expect(roles).toContain("Prime Minister");
  });

  it("lists the 81 French MEPs", () => {
    const meps = frenchMeps();
    expect(meps).toHaveLength(81);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("35000", "fr"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("France: autocomplete", () => {
  it("needs at least two characters", async () => {
    const fr = await country("fr");
    expect(fr.suggest("7")).toEqual([]);
  });

  it("suggests postcodes by prefix", async () => {
    const fr = await country("fr");
    const suggestions = fr.suggest("750");
    expect(suggestions.some((entry) => entry.postcode === "75001")).toBe(true);
  });
});

describe("France: party logos", () => {
  it("resolves chamber groups and MEP parties", () => {
    expect(logoFor("Rassemblement National")).toContain("wikimedia.org");
    expect(logoFor("Ensemble pour la République")).toContain("wikimedia.org");
    expect(logoFor("Socialistes et apparentés")).toContain("wikimedia.org");
    expect(logoFor("National Rally (RN) · PfE")).toContain("wikimedia.org");
  });

  it("returns undefined for unlisted groups", () => {
    expect(logoFor("Non inscrit")).toBeUndefined();
  });
});
