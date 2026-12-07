import { describe, expect, it } from "vitest";
import type { CountryModule, ResolveData } from "@/core/types";
import { getCountry } from "@/core/registry";
import { lookupPostcode } from "@/countries/tw/geography";
import { MEMBERS } from "@/countries/tw/officials/members";

async function taiwan(): Promise<CountryModule> {
  const module = await getCountry("tw");
  if (!module) throw new Error("missing Taiwan");
  return module;
}

function resolve(module: CountryModule, postcode: string): ResolveData {
  const result = module.resolve?.(postcode);
  if (!result) throw new Error(`no result for ${postcode}`);
  return result;
}

const group = (result: ResolveData, id: string) =>
  result.groups.find((entry) => entry.id === id);

describe("Taiwan: postcode handling", () => {
  it("normalises Taiwanese postcodes", async () => {
    const module = await taiwan();
    expect(module.normalizePostcode("100")).toBe("100");
    expect(module.normalizePostcode("10041")).toBe("100");
    expect(module.normalizePostcode("100001")).toBe("100");
    expect(module.normalizePostcode("TW-100")).toBe("100");
  });

  it("rejects malformed postcodes", async () => {
    const module = await taiwan();
    expect(module.normalizePostcode("10")).toBeNull();
    expect(module.normalizePostcode("1000")).toBeNull();
    expect(module.normalizePostcode("ABCD")).toBeNull();
  });

  it("autocompletes by code, city and district", async () => {
    const module = await taiwan();
    expect(module.suggest("100").some((item) => item.postcode === "100")).toBe(true);
    expect(module.suggest("taipei", 50).some((item) => item.detail === "Taipei")).toBe(true);
    expect(module.suggest("中正", 50).some((item) => item.postcode === "100")).toBe(true);
    expect(module.suggest("1")).toEqual([]);
  });
});

describe("Taiwan: geography", () => {
  it("maps the major cities to their districts", () => {
    expect(lookupPostcode("100")).toMatchObject({
      places: [{ city: "臺北市", district: "中正區" }],
    });
    expect(lookupPostcode("800")).toMatchObject({
      places: [{ city: "高雄市" }],
    });
    expect(lookupPostcode("300")?.places).toHaveLength(3);
    expect(lookupPostcode("300")?.places.every((place) => place.city === "新竹市")).toBe(true);
  });
});

describe("Taiwan: result assembly", () => {
  it("shows the Taipei delegation and the government", async () => {
    const module = await taiwan();
    const result = resolve(module, "100");

    expect(result.geography.postcode).toBe("100");
    expect(result.groups.map((entry) => entry.id)).toEqual([
      "legislative",
      "proportional",
      "indigenous",
      "government",
    ]);

    expect(group(result, "legislative")?.officials).toHaveLength(8);
    expect(group(result, "proportional")?.officials).toHaveLength(34);
    expect(group(result, "indigenous")?.officials).toHaveLength(6);

    const government = group(result, "government")?.officials ?? [];
    expect(government).toHaveLength(2);
    expect(government[0]).toMatchObject({
      name: "Lai Ching-te",
      role: "President of Taiwan",
      party: "Democratic Progressive Party",
    });
    expect(government[1]).toMatchObject({
      name: "Cho Jung-tai",
      role: "Premier of Taiwan",
      party: "Democratic Progressive Party",
    });
  });

  it("uses the Kaohsiung and Hsinchu delegations", async () => {
    const module = await taiwan();
    expect(group(resolve(module, "800"), "legislative")?.officials).toHaveLength(8);
    expect(group(resolve(module, "300"), "legislative")?.officials).toHaveLength(1);
  });

  it("returns null for an unknown postcode", async () => {
    const module = await taiwan();
    expect(module.resolve?.("999")).toBeNull();
  });
});

describe("Taiwan: snapshot integrity", () => {
  it("has 113 members with the expected chamber split", () => {
    expect(MEMBERS).toHaveLength(113);
    expect(MEMBERS.filter((member) => member.kind === "district")).toHaveLength(73);
    expect(MEMBERS.filter((member) => member.kind === "national")).toHaveLength(34);
    expect(MEMBERS.filter((member) => member.kind === "indigenous")).toHaveLength(6);
    expect(MEMBERS.every((member) => !member.name.includes("\uFFFD"))).toBe(true);
  });
});
