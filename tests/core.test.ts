import { describe, expect, it } from "vitest";
import { resolve, supportedCountries } from "@/core/registry";
import { COUNTRY_META } from "@/core/country-meta";

describe("registry", () => {
  it("advertises all countries from metadata alone", () => {
    expect(supportedCountries().map((country) => country.code)).toEqual(["dk", "de", "fr", "it", "es", "pl", "gb", "nl", "us", "ca", "no", "se", "ch", "mx", "at", "in", "cn", "za", "br", "th", "sg", "au", "my", "id", "pt", "pk", "jp", "kr", "vn", "hu", "tw"]);
    expect(COUNTRY_META.dk.postcodeHint).toContain("four digits");
    expect(COUNTRY_META.de.postcodeHint).toContain("five digits");
  });

  it("rejects unsupported countries", async () => {
    const outcome = await resolve("2100", "zz");
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.reason).toBe("unsupported_country");
  });

  it("defaults to Denmark", async () => {
    const outcome = await resolve("2100");
    expect(outcome.ok).toBe(true);
  });
});
