import { describe, expect, it } from "vitest";
import { findOfficial } from "@/core/official";

describe("official lookup", () => {
  it("finds a sitting MP by id", async () => {
    const official = await findOfficial("gb", "gb:commons:172");
    expect(official).toMatchObject({
      id: "gb:commons:172",
      name: "Ms Diane Abbott",
      role: "Member of Parliament",
      votesHref: "/official/gb/gb%3Acommons%3A172",
    });
  });

  it("returns null for an unknown id or an unsupported body", async () => {
    expect(await findOfficial("gb", "gb:commons:999999")).toBeNull();
    expect(await findOfficial("us", "us:senate:B001323")).toBeNull();
    expect(await findOfficial("ca", "ca:house:1")).toBeNull();
  });
});
