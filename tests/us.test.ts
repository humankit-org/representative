import { describe, expect, it } from "vitest";
import type { ResolveOutcome } from "@/core/types";
import { getCountry, resolve } from "@/core/registry";
import { logoFor } from "@/countries/us/parties";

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

describe("United States: postcode handling", () => {
  it("resolves a San Francisco ZIP", async () => {
    const result = expectOk(await resolve("94103", "us"));
    expect(result.geography.postcode).toBe("94103");
    expect(result.geography.locality).toBe("San Francisco");
    expect(area(result, "ZIP")).toBe("94103");
    expect(district(result, "State")).toBe("California");
    expect(district(result, "Congressional district")).toBe("CA-11");
    expect(district(result, "State legislature")).toContain("Senate 11");
    expect(district(result, "State legislature")).toContain("Assembly 17");
  });

  it("accepts ZIP+4 and normalises to five digits", async () => {
    const result = expectOk(await resolve("94103-1234", "us"));
    expect(result.geography.postcode).toBe("94103");
  });

  it("rejects malformed ZIPs", async () => {
    expectFailure(await resolve("9410", "us"), "invalid_postcode");
    expectFailure(await resolve("94103-12", "us"), "invalid_postcode");
  });

  it("rejects unknown ZCTAs", async () => {
    expectFailure(await resolve("00000", "us"), "unknown_postcode");
  });
});

describe("United States: federal officials", () => {
  it("returns the House, Senate, governor and President", async () => {
    const result = expectOk(await resolve("94103", "us"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "state-legislature",
      "state-executive",
      "national-house",
      "national-senate",
      "government",
    ]);

    const house = group(result, "national-house")?.officials ?? [];
    expect(house).toHaveLength(1);
    expect(house[0]?.name).toBe("Nancy Pelosi");
    expect(house[0]?.constituency).toBe("CA-11");

    const senate = group(result, "national-senate")?.officials ?? [];
    expect(senate).toHaveLength(2);
    expect(senate.some((official) => official.name === "Alex Padilla")).toBe(true);

    const governor = group(result, "state-executive")?.officials ?? [];
    expect(governor[0]?.name).toBe("Gavin Newsom");
    expect(governor[0]?.role).toBe("Governor");

    const president = group(result, "government")?.officials ?? [];
    expect(president.map((official) => official.role)).toEqual([
      "President",
      "Vice President",
    ]);
    expect(president[0]?.name).toBe("Donald Trump");
    expect(president[1]?.name).toBe("JD Vance");
  });

  it("stamps every official with provenance", async () => {
    const result = expectOk(await resolve("10001", "us"));
    for (const official of result.groups.flatMap((entry) => entry.officials)) {
      expect(official.source).toBeTruthy();
      expect(official.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(official.id).toBeTruthy();
    }
  });
});

describe("United States: state legislatures", () => {
  it("returns California's state senator and assemblymember", async () => {
    const result = expectOk(await resolve("94103", "us"));
    const members = group(result, "state-legislature")?.officials ?? [];
    expect(members.map((official) => official.role)).toEqual([
      "State Senator",
      "Assemblymember",
    ]);
    expect(members[0]?.name).toBe("Scott Wiener");
    expect(members[1]?.name).toBe("Matt Haney");
  });

  it("handles New York ZIPs spanning two state senate districts", async () => {
    const result = expectOk(await resolve("10001", "us"));
    const members = group(result, "state-legislature")?.officials ?? [];
    expect(members.filter((official) => official.role === "State Senator")).toHaveLength(2);
    expect(members.some((official) => official.role === "Assemblymember")).toBe(true);
    expect(district(result, "State legislature")).toContain("Senate 28");
    expect(district(result, "State legislature")).toContain("Senate 47");
  });

  it("handles Nebraska's unicameral legislature", async () => {
    const result = expectOk(await resolve("68102", "us"));
    const members = group(result, "state-legislature")?.officials ?? [];
    expect(members).toHaveLength(3);
    expect(members.every((official) => official.role === "State Senator")).toBe(true);
    expect(result.groups.some((entry) => entry.id === "national-house")).toBe(true);
  });

  it("includes New Hampshire floterial members by county", async () => {
    const result = expectOk(await resolve("03301", "us"));
    const members = group(result, "state-legislature")?.officials ?? [];
    expect(members.length).toBeGreaterThan(10);
    expect(members.some((official) => official.role === "State Representative")).toBe(true);
  });
});

describe("United States: DC", () => {
  it("returns the delegate, DC Council and Mayor", async () => {
    const result = expectOk(await resolve("20001", "us"));
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "state-legislature",
      "state-executive",
      "national-house",
      "government",
    ]);

    const council = group(result, "state-legislature")?.officials ?? [];
    expect(council.some((official) => official.name === "Phil Mendelson")).toBe(true);
    expect(council.some((official) => official.name === "Anita Bonds")).toBe(true);
    expect(council.some((official) => official.name === "Brianne Nadeau")).toBe(true);

    const house = group(result, "national-house")?.officials ?? [];
    expect(house[0]?.name).toBe("Eleanor Holmes Norton");
    expect(house[0]?.role).toBe("Delegate");

    const mayor = group(result, "state-executive")?.officials ?? [];
    expect(mayor[0]?.name).toBe("Muriel Bowser");
    expect(mayor[0]?.role).toBe("Mayor");
  });
});

describe("United States: autocomplete", () => {
  it("needs at least two digits", async () => {
    const us = await country("us");
    expect(us.suggest("9")).toEqual([]);
    expect(us.suggest("San Francisco")).toEqual([]);
  });

  it("suggests ZCTAs", async () => {
    const us = await country("us");
    const suggestions = us.suggest("941");
    const first = suggestions.find((entry) => entry.postcode === "94103");
    expect(first?.label).toContain("San Francisco");
    expect(first?.detail).toContain("California");
  });
});

describe("United States: party logos", () => {
  it("resolves the major parties", () => {
    expect(logoFor("Democratic")).toContain("wikimedia.org");
    expect(logoFor("Republican")).toContain("wikimedia.org");
    expect(logoFor("Democratic-Farmer-Labor")).toContain("wikimedia.org");
  });

  it("returns undefined for independents and nonpartisan legislators", () => {
    expect(logoFor("Independent")).toBeUndefined();
    expect(logoFor("Nonpartisan")).toBeUndefined();
  });
});
