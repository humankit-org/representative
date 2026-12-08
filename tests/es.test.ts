import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { spanishMeps } from "@/countries/eu/es";
import { logoFor } from "@/countries/es/parties";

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

describe("Spain: postcode handling", () => {
  it("resolves a Madrid postcode", async () => {
    const result = expectOk(await resolve("28001", "es"));
    expect(area(result, "Municipio")).toBe("Madrid");
    expect(area(result, "Provincia")).toBe("Madrid");
  });

  it("tolerates surrounding text", async () => {
    const result = expectOk(await resolve("E-08001 Barcelona", "es"));
    expect(result.geography.postcode).toBe("08001");
  });

  it("rejects four digit postcodes", async () => {
    expectFailure(await resolve("2800", "es"), "invalid_postcode");
  });

  it("rejects unknown postcodes", async () => {
    expectFailure(await resolve("99999", "es"), "unknown_postcode");
  });
});

describe("Spain: geography", () => {
  it("resolves different provinces", async () => {
    expect(area(expectOk(await resolve("08001", "es")), "Provincia")).toBe("Barcelona");
    expect(area(expectOk(await resolve("41001", "es")), "Provincia")).toBe("Sevilla");
    expect(area(expectOk(await resolve("46001", "es")), "Provincia")).toBe("Valencia");
  });

  it("handles bilingual province names", async () => {
    expect(area(expectOk(await resolve("01001", "es")), "Provincia")).toBe("Álava");
    expect(area(expectOk(await resolve("48001", "es")), "Provincia")).toBe("Bizkaia");
  });
});

describe("Spain: officials", () => {
  it("uses the levels the country declared", async () => {
    const result = expectOk(await resolve("28001", "es"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "national",
      "senate",
      "government",
      "supranational",
    ]);
  });

  it("finds the mayor of Madrid", async () => {
    const result = expectOk(await resolve("28001", "es"));
    const mayor = group(result, "local")?.officials[0];
    expect(mayor?.name).toBe("José Luis Martínez-Almeida");
    expect(mayor?.role).toContain("Madrid");
  });

  it("lists the province's deputies and senators", async () => {
    const result = expectOk(await resolve("28001", "es"));
    expect(group(result, "national")?.officials.length).toBe(37);
    expect(group(result, "senate")?.officials.length).toBe(4);
  });

  it("returns the King and President of the Government", async () => {
    const result = expectOk(await resolve("28001", "es"));
    const roles = group(result, "government")?.officials.map((official) => official.role);
    expect(roles).toContain("King");
    expect(roles).toContain("President of the Government");
  });

  it("warns that the XV legislature is outgoing", async () => {
    const result = expectOk(await resolve("28001", "es"));
    expect(result.meta.warning).toContain("dissolved");
    expect(result.meta.warning).toContain("23 December 2026");
  });

  it("lists the 61 Spanish MEPs", () => {
    const meps = spanishMeps();
    expect(meps).toHaveLength(61);
    expect(meps.every((mep) => mep.scope === "at-large")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("08001", "es"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Spain: autocomplete", () => {
  it("needs at least two characters", async () => {
    const es = await country("es");
    expect(es.suggest("2")).toEqual([]);
  });

  it("suggests postcodes by prefix", async () => {
    const es = await country("es");
    const suggestions = es.suggest("2800");
    expect(suggestions.some((entry) => entry.postcode === "28001")).toBe(true);
  });
});

describe("Spain: party logos", () => {
  it("resolves abbreviations and full names", () => {
    expect(logoFor("PP")).toContain("wikimedia.org");
    expect(logoFor("PSOE")).toContain("wikimedia.org");
    expect(logoFor("VOX")).toContain("wikimedia.org");
    expect(logoFor("SUMAR")).toContain("wikimedia.org");
    expect(logoFor("People's Party (PP) · EPP")).toContain("wikimedia.org");
    expect(logoFor("PSC")).toContain("wikimedia.org");
  });

  it("returns undefined for parties without a logo", () => {
    expect(logoFor("JUNTS")).toBeUndefined();
    expect(logoFor("EH BILDU")).toBeUndefined();
  });
});
