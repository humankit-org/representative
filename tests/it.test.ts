import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { italianMeps } from "@/countries/eu/it";
import { logoFor } from "@/countries/it/parties";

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

describe("Italy: postcode handling", () => {
  it("resolves a Rome CAP", async () => {
    const result = expectOk(await resolve("00184", "it"));
    expect(area(result, "Comune")).toBe("Roma");
    expect(area(result, "Regione")).toBe("Lazio");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("I-20121 Milano", "it"));
    expect(result.geography.postcode).toBe("20121");
  });

  it("rejects four digit postcodes", async () => {
    expectFailure(await resolve("0018", "it"), "invalid_postcode");
  });

  it("rejects unknown postcodes", async () => {
    expectFailure(await resolve("99999", "it"), "unknown_postcode");
  });
});

describe("Italy: geography", () => {
  it("resolves different regions", async () => {
    expect(area(expectOk(await resolve("20121", "it")), "Regione")).toBe("Lombardia");
    expect(area(expectOk(await resolve("80121", "it")), "Regione")).toBe("Campania");
    expect(area(expectOk(await resolve("10121", "it")), "Regione")).toBe("Piemonte");
  });
});

describe("Italy: officials", () => {
  it("uses the levels the country declared", async () => {
    const result = expectOk(await resolve("00184", "it"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "national",
      "senate",
      "government",
      "supranational",
    ]);
  });

  it("finds the mayor for a large comune", async () => {
    const result = expectOk(await resolve("00184", "it"));
    const mayor = group(result, "local")?.officials[0];
    expect(mayor?.name).toBe("Roberto Gualtieri");
    expect(mayor?.role).toContain("Roma");
  });

  it("lists the regional chamber and senate delegations", async () => {
    const result = expectOk(await resolve("00184", "it"));
    expect(group(result, "national")?.officials.length).toBeGreaterThan(20);
    expect(group(result, "senate")?.officials.length).toBeGreaterThan(10);
  });

  it("returns the President and Prime Minister", async () => {
    const result = expectOk(await resolve("00184", "it"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("President of the Republic");
    expect(roles).toContain("Prime Minister");
  });

  it("lists the 76 Italian MEPs", () => {
    const meps = italianMeps();
    expect(meps).toHaveLength(76);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("20121", "it"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Italy: autocomplete", () => {
  it("needs at least two characters", async () => {
    const it = await country("it");
    expect(it.suggest("0")).toEqual([]);
  });

  it("suggests CAPs by prefix", async () => {
    const it = await country("it");
    const suggestions = it.suggest("0018");
    expect(suggestions.some((entry) => entry.postcode === "00184")).toBe(true);
  });
});

describe("Italy: party logos", () => {
  it("resolves long and short party labels", () => {
    expect(logoFor("Partito Democratico - Italia Democratica E Progressista")).toContain("wikimedia.org");
    expect(logoFor("M5S")).toContain("wikimedia.org");
    expect(logoFor("FI-BP-PPE")).toContain("wikimedia.org");
    expect(logoFor("LSP-PSd'Az")).toContain("wikimedia.org");
    expect(logoFor("Azione")).toContain("wikimedia.org");
  });

  it("returns undefined where no logo exists", () => {
    expect(logoFor("FDI")).toBeUndefined();
  });
});
