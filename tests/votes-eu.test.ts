import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord, votes } from "@/countries/eu/votes";

describe("European Parliament: vote mapping", () => {
  it("maps the HowTheyVote positions", () => {
    expect(positionFor("FOR")).toBe("yes");
    expect(positionFor("AGAINST")).toBe("no");
    expect(positionFor("ABSTENTION")).toBe("abstain");
    expect(positionFor("DID_NOT_VOTE")).toBe("absent");
    expect(positionFor("OTHER")).toBe("unknown");
  });

  it("builds a record with vote totals when available", () => {
    expect(
      toVoteRecord({
        id: "201321",
        timestamp: "2026-11-26T12:08:29",
        display_title:
          "Reduction of methane emissions in the energy sector: postponement of certain obligations",
        description: "Accord provisoire - Am 34",
        result: "ADOPTED",
        position: "FOR",
      }),
    ).toMatchObject({
      id: "eu:ep:201321",
      date: "2026-11-26T12:08:29",
      result: "passed",
      ayes: 341,
      noes: 224,
      position: "yes",
      sourceUrl: "https://howtheyvote.eu/votes/201321",
    });
  });

  it("finds an MEP for the detail page", async () => {
    const official = await votes.findOfficial("eu:dk:christel-schaldemose");
    expect(official).toMatchObject({
      id: "eu:dk:christel-schaldemose",
      role: "Member of the European Parliament",
      votesHref: "/official/eu/eu%3Adk%3Achristel-schaldemose",
    });
    expect(official?.photoUrl).toContain("howtheyvote.eu/files/members/");
    expect(await votes.findOfficial("eu:dk:missing")).toBeNull();
  });
});
