import { describe, expect, it } from "vitest";
import { getUnVotes } from "@/core/un-votes";

describe("UN General Assembly votes", () => {
  it("returns recent member-state votes", () => {
    const denmark = getUnVotes("dk");
    expect(denmark).not.toBeNull();
    expect(denmark?.name).toBe("Denmark");
    expect(denmark?.votes.length).toBe(30);
    expect(denmark?.votes[0]).toMatchObject({
      resolution: "A/RES/81/1",
      vote: "yes",
      ayes: 152,
      noes: 3,
      abstentions: 4,
    });
  });

  it("does not invent a UN vote for non-members or unknown countries", () => {
    expect(getUnVotes("tw")).toBeNull();
    expect(getUnVotes("zz")).toBeNull();
  });
});
