import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/jp/geography";
import { MEMBERS } from "@/countries/jp/officials/members";

async function japan(): Promise<CountryModule> {
  const module = await getCountry("jp");
  if (!module) throw new Error("missing Japan");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Japan: postcode handling", () => {
  it("normalises Japanese postcodes", async () => {
    const module = await japan();
    expect(module.normalizePostcode("100-0001")).toBe("100-0001");
    expect(module.normalizePostcode("1000001")).toBe("100-0001");
    expect(module.normalizePostcode("〒100-0001")).toBe("100-0001");
    expect(module.normalizePostcode("JP 100-0001")).toBe("100-0001");
  });

  it("rejects malformed postcodes", async () => {
    const module = await japan();
    expect(module.normalizePostcode("100")).toBeNull();
    expect(module.normalizePostcode("100-000")).toBeNull();
    expect(module.normalizePostcode("1000-0001")).toBeNull();
    expect(module.normalizePostcode("ABCDEFG")).toBeNull();
  });

  it("autocompletes by prefix, locality and prefecture", async () => {
    const module = await japan();
    expect(module.suggest("100").some((item) => item.postcode.startsWith("100-"))).toBe(true);
    expect(module.suggest("chiyoda", 50).some((item) => item.postcode === "100-0001")).toBe(true);
    expect(module.suggest("tokyo", 50).some((item) => item.detail === "Tokyo")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Japan: geography", () => {
  it("maps the major cities to their prefectures", () => {
    expect(lookupPostcode("100-0001")).toMatchObject({
      prefecture: "Tokyo",
      locality: "Chiyoda",
    });
    expect(lookupPostcode("530-0001")).toMatchObject({ prefecture: "Osaka" });
    expect(lookupPostcode("060-0001")).toMatchObject({ prefecture: "Hokkaido" });
    expect(lookupPostcode("900-0015")).toMatchObject({ prefecture: "Okinawa" });
    expect(lookupPostcode("680-0001")).toMatchObject({ prefecture: "Tottori" });
    expect(lookupPostcode("690-0001")).toMatchObject({ prefecture: "Shimane" });
  });
});

describe("Japan: result assembly", () => {
  it("shows the Tokyo delegations and the government", async () => {
    const module = await japan();
    const result = resolve(module, "100-0001");

    expect(result.geography.postcode).toBe("100-0001");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "representatives",
      "representatives-proportional",
      "councillors",
      "councillors-proportional",
      "government",
    ]);

    expect(group(result, "representatives")?.officials).toHaveLength(30);
    expect(group(result, "representatives-proportional")?.officials).toHaveLength(19);
    expect(group(result, "councillors")?.officials).toHaveLength(11);
    expect(group(result, "councillors-proportional")?.officials).toHaveLength(100);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(19);
    expect(government[0]).toMatchObject({
      name: "TAKAICHI Sanae",
      role: "Prime Minister",
      party: "Liberal Democratic Party",
    });
  });

  it("shares the Tottori–Shimane district", async () => {
    const module = await japan();
    const tottori = resolve(module, "680-0001");
    const shimane = resolve(module, "690-0001");

    const tottoriCouncillors = group(tottori, "councillors")?.officials ?? [];
    const shimaneCouncillors = group(shimane, "councillors")?.officials ?? [];
    expect(tottoriCouncillors).toHaveLength(2);
    expect(shimaneCouncillors).toHaveLength(2);
    expect(tottoriCouncillors.map((official) => official.name)).toContain("青木 一彦");
    expect(tottoriCouncillors.every((official) => official.constituency === "Tottori–Shimane")).toBe(
      true,
    );
    expect(group(tottori, "representatives")?.officials).toHaveLength(2);
    expect(group(tottori, "representatives-proportional")?.officials).toHaveLength(10);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await japan();
    expect(module.resolve?.("000-0000")).toBeNull();
  });
});

describe("Japan: snapshot integrity", () => {
  it("keeps Japanese names intact", () => {
    expect(MEMBERS).toHaveLength(246 + 464);
    expect(MEMBERS.every((member) => !member.name.includes("\uFFFD"))).toBe(true);
  });
});
