import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/mx/geography";
import { logoFor } from "@/countries/mx/parties";

async function mexico(): Promise<CountryModule> {
  const module = await getCountry("mx");
  if (!module) throw new Error("missing Mexico");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Mexico: postcode handling", () => {
  it("normalises Mexican postcodes", async () => {
    const module = await mexico();
    expect(module.normalizePostcode("06000")).toBe("06000");
    expect(module.normalizePostcode("MX-44100")).toBe("44100");
    expect(module.normalizePostcode(" 06700 ")).toBe("06700");
  });

  it("rejects malformed postcodes", async () => {
    const module = await mexico();
    expect(module.normalizePostcode("6000")).toBeNull();
    expect(module.normalizePostcode("060000")).toBeNull();
    expect(module.normalizePostcode("ABCDE")).toBeNull();
  });

  it("autocompletes by postcode, municipality and state", async () => {
    const module = await mexico();
    expect(module.suggest("06000").some((item) => item.postcode === "06000")).toBe(true);
    expect(module.suggest("guadalajara", 50).some((item) => item.postcode === "44100")).toBe(
      true,
    );
    expect(module.suggest("jalisco", 100).some((item) => item.postcode === "44100")).toBe(
      true,
    );
    expect(module.suggest("0")).toEqual([]);
  });
});

describe("Mexico: geography", () => {
  it("maps the major cities to their states", () => {
    expect(lookupPostcode("06000")).toMatchObject({
      municipalities: ["Cuauhtémoc"],
      states: ["cdmx"],
    });
    expect(lookupPostcode("44100")).toMatchObject({
      municipalities: ["Guadalajara"],
      states: ["jalisco"],
    });
    expect(lookupPostcode("64000")).toMatchObject({
      municipalities: ["Monterrey"],
      states: ["nuevo-leon"],
    });
    expect(lookupPostcode("97000")).toMatchObject({
      municipalities: ["Mérida"],
      states: ["yucatan"],
    });
  });
});

describe("Mexico: result assembly", () => {
  it("shows both chambers, the national list and the President for CDMX", async () => {
    const module = await mexico();
    const result = resolve(module, "06000");

    expect(result.geography.postcode).toBe("06000");
    expect(result.geography.areas).toContainEqual({
      label: "State",
      value: "Ciudad de México",
    });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "deputies",
      "senate",
      "national",
      "government",
    ]);

    const deputies = group(result, "deputies")?.officials ?? [];
    expect(deputies).toHaveLength(49);
    expect(deputies.some((official) => official.name === "Jesús Emiliano Álvarez López")).toBe(
      true,
    );
    expect(deputies.every((official) => official.constituency?.includes("Ciudad de México"))).toBe(
      true,
    );
    expect(deputies.filter((official) => official.partyLogoUrl).length).toBeGreaterThan(40);

    const senators = group(result, "senate")?.officials ?? [];
    expect(senators).toHaveLength(3);
    expect(senators.some((official) => official.name === "Francisco Chíguil Figueroa")).toBe(
      true,
    );

    const national = group(result, "national")?.officials ?? [];
    expect(national).toHaveLength(48);
    expect(national.every((official) => official.scope === "at-large")).toBe(true);
    expect(national.every((official) => official.constituency === "National list")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(1);
    expect(government[0]).toMatchObject({
      name: "Claudia Sheinbaum Pardo",
      role: "President of Mexico",
      party: "Morena",
    });
  });

  it("uses the Jalisco and Nuevo León delegations", async () => {
    const module = await mexico();

    const jalisco = resolve(module, "44100");
    expect(group(jalisco, "deputies")?.officials).toHaveLength(32);
    expect(group(jalisco, "senate")?.officials).toHaveLength(3);
    expect(group(jalisco, "deputies")?.officials[0]?.constituency).toContain("Jalisco");

    const nuevoLeon = resolve(module, "64000");
    expect(group(nuevoLeon, "deputies")?.officials).toHaveLength(25);
    expect(group(nuevoLeon, "senate")?.officials).toHaveLength(3);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await mexico();
    expect(module.resolve?.("00000")).toBeNull();
  });
});

describe("Mexico: party logos", () => {
  it("resolves the six main parties by name", () => {
    for (const party of [
      "Morena",
      "National Action Party",
      "Institutional Revolutionary Party",
      "Ecologist Green Party of Mexico",
      "Labor Party",
      "Citizens' Movement",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });
});
