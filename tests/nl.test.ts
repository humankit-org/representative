import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { logoFor } from "@/countries/nl/parties";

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

describe("Netherlands: postcode handling", () => {
  it("resolves an Amsterdam postcode", async () => {
    const result = expectOk(await resolve("1012 AB", "nl"));
    expect(result.geography.postcode).toBe("1012 AB");
    expect(result.geography.locality).toBe("Amsterdam");
    expect(area(result, "Postcode")).toBe("1012");
    expect(district(result, "Municipality")).toBe("Amsterdam");
    expect(district(result, "Province")).toBe("Noord-Holland");
  });

  it("accepts a postcode without a space", async () => {
    const result = expectOk(await resolve("1012ab", "nl"));
    expect(result.geography.postcode).toBe("1012 AB");
  });

  it("accepts a PC4 on its own", async () => {
    const result = expectOk(await resolve("1012", "nl"));
    expect(district(result, "Municipality")).toBe("Amsterdam");
  });

  it("rejects malformed postcodes", async () => {
    expectFailure(await resolve("12345", "nl"), "invalid_postcode");
    expectFailure(await resolve("1012 A", "nl"), "invalid_postcode");
  });

  it("rejects unknown PC4 codes", async () => {
    expectFailure(await resolve("0000", "nl"), "unknown_postcode");
  });
});

describe("Netherlands: geography", () => {
  it("resolves different provinces", async () => {
    expect(district(expectOk(await resolve("2511 AB", "nl")), "Municipality")).toBe(
      "'s-Gravenhage",
    );
    expect(district(expectOk(await resolve("2511 AB", "nl")), "Province")).toBe(
      "Zuid-Holland",
    );
    expect(district(expectOk(await resolve("9711 AB", "nl")), "Municipality")).toBe(
      "Groningen",
    );
    expect(district(expectOk(await resolve("5611 AB", "nl")), "Province")).toBe(
      "Noord-Brabant",
    );
  });
});

describe("Netherlands: officials", () => {
  it("declares the Tweede Kamer, government and European Parliament", async () => {
    const result = expectOk(await resolve("1012 AB", "nl"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "national",
      "government",
      "supranational",
    ]);
  });

  it("returns all 150 members of the Tweede Kamer", async () => {
    const result = expectOk(await resolve("1012 AB", "nl"));
    const members = group(result, "national")?.officials ?? [];
    expect(members).toHaveLength(150);
    expect(members.every((official) => official.scope === "at-large")).toBe(true);
    expect(members.some((official) => official.name === "Ismail el Abassi")).toBe(true);
  });

  it("returns the King and Prime Minister", async () => {
    const result = expectOk(await resolve("1012 AB", "nl"));
    const government = group(result, "government")?.officials ?? [];
    expect(government.map((official) => official.role)).toContain("King");
    expect(government.map((official) => official.role)).toContain("Prime Minister");
    const pm = government.find((official) => official.role === "Prime Minister");
    expect(pm?.name).toBe("Rob Jetten");
    expect(pm?.party).toBe("D66");
  });

  it("returns all 31 Dutch MEPs", async () => {
    const result = expectOk(await resolve("1012 AB", "nl"));
    const meps = group(result, "supranational")?.officials ?? [];
    expect(meps).toHaveLength(31);
    expect(meps.every((official) => official.scope === "at-large")).toBe(true);
    expect(meps.some((official) => official.name === "Malik Azmani")).toBe(true);
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("9711 AB", "nl"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("Netherlands: autocomplete", () => {
  it("needs at least two digits", async () => {
    const nl = await country("nl");
    expect(nl.suggest("1")).toEqual([]);
    expect(nl.suggest("Amsterdam")).toEqual([]);
  });

  it("suggests PC4 postcodes", async () => {
    const nl = await country("nl");
    const suggestions = nl.suggest("101");
    const first = suggestions.find((entry) => entry.postcode === "1012");
    expect(first?.label).toContain("Amsterdam");
    expect(first?.detail).toBe("Noord-Holland");
  });
});

describe("Netherlands: party logos", () => {
  it("resolves parties from the Tweede Kamer and the European Parliament", () => {
    expect(logoFor("D66")).toContain("wikimedia.org");
    expect(logoFor("VVD")).toContain("wikimedia.org");
    expect(logoFor("PRO")).toContain("wikimedia.org");
    expect(logoFor("PvdA · S&D")).toContain("wikimedia.org");
    expect(logoFor("GL · Gr/EFA")).toContain("wikimedia.org");
    expect(logoFor("NSC")).toContain("wikimedia.org");
  });

  it("returns undefined for factions without a logo", () => {
    expect(logoFor("Groep Markuszower")).toBeUndefined();
    expect(logoFor("Lid Keijzer")).toBeUndefined();
  });
});
