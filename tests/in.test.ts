import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/in/geography";
import { logoFor } from "@/countries/in/parties";

async function india(): Promise<CountryModule> {
  const module = await getCountry("in");
  if (!module) throw new Error("missing India");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("India: postcode handling", () => {
  it("normalises Indian PIN codes", async () => {
    const module = await india();
    expect(module.normalizePostcode("110001")).toBe("110001");
    expect(module.normalizePostcode("IN-400001")).toBe("400001");
    expect(module.normalizePostcode(" 682001 ")).toBe("682001");
  });

  it("rejects malformed PIN codes", async () => {
    const module = await india();
    expect(module.normalizePostcode("11001")).toBeNull();
    expect(module.normalizePostcode("1100001")).toBeNull();
    expect(module.normalizePostcode("ABCDEF")).toBeNull();
  });

  it("autocompletes by PIN, district and state", async () => {
    const module = await india();
    expect(module.suggest("110001").some((item) => item.postcode === "110001")).toBe(true);
    expect(module.suggest("mumbai", 50).some((item) => item.postcode === "400001")).toBe(true);
    expect(module.suggest("tamil nadu", 100).some((item) => item.postcode !== undefined)).toBe(
      true,
    );
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("India: geography", () => {
  it("maps the major cities and Ladakh", () => {
    expect(lookupPostcode("110001")).toMatchObject({
      districts: ["New Delhi", "Central Delhi"],
      states: ["Delhi"],
    });
    expect(lookupPostcode("400001")).toMatchObject({
      districts: ["Mumbai"],
      states: ["Maharashtra"],
    });
    expect(lookupPostcode("682001")).toMatchObject({
      districts: ["Ernakulam"],
      states: ["Kerala"],
    });
    expect(lookupPostcode("194101")).toMatchObject({
      districts: ["Leh"],
      states: ["Ladakh"],
    });
  });
});

describe("India: result assembly", () => {
  it("shows both houses, nominated members and the Union government for Delhi", async () => {
    const module = await india();
    const result = resolve(module, "110001");

    expect(result.geography.postcode).toBe("110001");
    expect(result.geography.areas).toContainEqual({ label: "State", value: "Delhi" });
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "lok-sabha",
      "rajya-sabha",
      "nominated",
      "government",
    ]);

    const lokSabha = group(result, "lok-sabha")?.officials ?? [];
    expect(lokSabha).toHaveLength(7);
    expect(lokSabha.some((official) => official.name === "Manoj Tiwari")).toBe(true);
    expect(lokSabha.every((official) => official.scope === "district")).toBe(true);
    expect(lokSabha.every((official) => official.partyLogoUrl)).toBe(true);

    const rajyaSabha = group(result, "rajya-sabha")?.officials ?? [];
    expect(rajyaSabha).toHaveLength(3);
    expect(rajyaSabha.some((official) => official.name === "Sanjay Singh")).toBe(true);

    const nominated = group(result, "nominated")?.officials ?? [];
    expect(nominated).toHaveLength(12);
    expect(nominated.every((official) => official.scope === "at-large")).toBe(true);
    expect(nominated.some((official) => official.name === "Sudha Murty")).toBe(true);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(3);
    expect(government[0]).toMatchObject({
      name: "Droupadi Murmu",
      role: "President of India",
    });
    expect(
      government.some(
        (official) => official.name === "Narendra Modi" && official.role === "Prime Minister of India",
      ),
    ).toBe(true);
  });

  it("uses the Tamil Nadu delegation", async () => {
    const module = await india();
    const result = resolve(module, "600001");
    expect(group(result, "lok-sabha")?.officials).toHaveLength(39);
    expect(group(result, "rajya-sabha")?.officials).toHaveLength(18);
  });

  it("omits the Rajya Sabha panel for a union territory without seats", async () => {
    const module = await india();
    const result = resolve(module, "194101");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "lok-sabha",
      "nominated",
      "government",
    ]);
  });

  it("returns null for an unknown PIN code", async () => {
    const module = await india();
    expect(module.resolve?.("000000")).toBeNull();
  });
});

describe("India: party logos", () => {
  it("resolves the six supported parties", () => {
    for (const party of [
      "Bharatiya Janata Party",
      "Indian National Congress",
      "Dravida Munnetra Kazhagam",
      "All India Trinamool Congress",
      "Telugu Desam Party",
      "Communist Party of India (Marxist)",
    ]) {
      expect(logoFor(party), party).toContain("wikimedia.org");
    }
  });
});
