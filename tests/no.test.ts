import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/no/geography";
import { logoFor } from "@/countries/no/parties";

async function norway(): Promise<CountryModule> {
  const module = await getCountry("no");
  if (!module) throw new Error("missing Norway");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Norway: postcode handling", () => {
  it("normalises four-digit postcodes", async () => {
    const module = await norway();
    expect(module.normalizePostcode("0150")).toBe("0150");
    expect(module.normalizePostcode(" 5003 ")).toBe("5003");
    expect(module.normalizePostcode("NO-0150")).toBe("0150");
    expect(module.normalizePostcode("no 0150")).toBe("0150");
  });

  it("rejects malformed postcodes", async () => {
    const module = await norway();
    expect(module.normalizePostcode("015")).toBeNull();
    expect(module.normalizePostcode("01500")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by postcode and city", async () => {
    const module = await norway();
    expect(module.suggest("015").some((item) => item.postcode === "0150")).toBe(true);
    expect(module.suggest("oslo", 500).some((item) => item.postcode === "0150")).toBe(true);
    expect(module.suggest("9")).toEqual([]);
  });
});

describe("Norway: geography", () => {
  it("maps Oslo to the capital municipality and constituency", () => {
    expect(lookupPostcode("0150")).toMatchObject({
      city: "Oslo",
      municipality: "Oslo",
      municipalityCode: "0301",
      county: "Oslo",
      constituency: "Oslo",
    });
  });

  it("keeps the Storting constituency separate from the current county", () => {
    expect(lookupPostcode("2317")).toMatchObject({
      city: "Hamar",
      municipality: "Hamar",
      county: "Innlandet",
      constituency: "Hedmark",
    });
    expect(lookupPostcode("5003")).toMatchObject({
      municipality: "Bergen",
      county: "Vestland",
      constituency: "Hordaland",
    });
  });
});

describe("Norway: result assembly", () => {
  it("shows the Oslo mayor, all Oslo MPs and the government", async () => {
    const module = await norway();
    const result = resolve(module, "0150");

    expect(result.geography.postcode).toBe("0150");
    expect(result.geography.locality).toBe("Oslo");
    expect(result.geography.districts).toEqual([
      { label: "Storting constituency", value: "Oslo" },
    ]);
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "national",
      "government",
    ]);

    const local = group(result, "local")?.officials[0];
    expect(local?.name).toBe("Anne Lindboe");
    expect(local?.role).toBe("Mayor of Oslo");
    expect(local?.party).toBe("Høyre");
    expect(local?.partyLogoUrl).toContain("wikimedia.org");

    const national = group(result, "national")?.officials ?? [];
    expect(national).toHaveLength(20);
    expect(national.some((official) => official.name === "Ine Eriksen Søreide")).toBe(true);
    expect(national.every((official) => official.partyLogoUrl)).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(21);
    expect(government[0]).toMatchObject({ name: "Haakon VIII", role: "King" });
    expect(government[1]).toMatchObject({
      name: "Jonas Gahr Støre",
      role: "Prime Minister",
      party: "Arbeiderpartiet",
    });
    expect(result.meta.notes.some((note) => note.includes("Oslo is both"))).toBe(true);
  });

  it("shows the municipality, county, Storting and government outside Oslo", async () => {
    const module = await norway();
    const result = resolve(module, "5003");

    expect(result.groups.map((entry) => entry.id)).toEqual([
      "local",
      "county",
      "national",
      "government",
    ]);
    expect(group(result, "local")?.officials[0]).toMatchObject({
      name: "Marit Warncke",
      role: "Mayor of Bergen",
      party: "Høyre",
    });
    expect(group(result, "county")?.officials[0]).toMatchObject({
      name: "Jon Askeland",
      role: "County Mayor of Vestland",
      party: "Senterpartiet",
    });
    expect(group(result, "national")?.officials).toHaveLength(16);
    expect(
      group(result, "national")?.officials.some((official) => official.name === "Erna Solberg"),
    ).toBe(true);
    expect(result.geography.areas).toContainEqual({ label: "County", value: "Vestland" });
  });

  it("keeps local-list mayors without inventing a party logo", async () => {
    const module = await norway();
    const result = resolve(module, "2317");

    expect(result.geography.districts).toEqual([
      { label: "Storting constituency", value: "Hedmark" },
    ]);
    expect(group(result, "local")?.officials[0]).toMatchObject({
      name: "Vigdis Stensby",
      party: "BBL",
      partyLogoUrl: undefined,
    });
    expect(group(result, "county")?.officials[0]).toMatchObject({
      name: "Thomas Breen",
      party: "Arbeiderpartiet",
    });
  });

  it("returns the government only for Svalbard, where there is no fixed constituency", async () => {
    const module = await norway();
    const result = resolve(module, "9170");

    expect(result.geography.locality).toBe("Longyearbyen");
    expect(result.geography.areas).toEqual([{ label: "Territory", value: "Svalbard" }]);
    expect(result.groups.map((entry) => entry.id)).toEqual(["government"]);
    expect(result.meta.notes.some((note) => note.includes("Svalbard"))).toBe(true);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await norway();
    expect(module.resolve?.("0000")).toBeNull();
  });
});

describe("Norway: party logos", () => {
  it("resolves all nine national parties", () => {
    for (const party of [
      "Arbeiderpartiet",
      "Høyre",
      "Fremskrittspartiet",
      "Sosialistisk Venstreparti",
      "Senterpartiet",
      "Venstre",
      "Kristelig Folkeparti",
      "Miljøpartiet De Grønne",
      "Rødt",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });

  it("resolves short labels from the mayor table", () => {
    expect(logoFor("Ap")).toContain("wikimedia.org");
    expect(logoFor("Frp")).toContain("wikimedia.org");
    expect(logoFor("KrF")).toContain("wikimedia.org");
    expect(logoFor("MDG")).toContain("wikimedia.org");
  });

  it("leaves local lists as text", () => {
    expect(logoFor("Bygdeliste")).toBeUndefined();
    expect(logoFor("BBL")).toBeUndefined();
    expect(logoFor("Tverrpolitisk liste")).toBeUndefined();
  });
});
