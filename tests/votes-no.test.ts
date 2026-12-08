import { describe, expect, it } from "vitest";
import { toVoteRecord, votes } from "@/countries/no/votes";

const vote = {
  id: "no:storting:1498",
  date: "2026-12-01",
  title: "Representantforslag om et nasjonalt trafikklyssystem",
  result: "passed" as const,
  ayes: 57,
  noes: 48,
  sourceUrl: "https://data.stortinget.no/eksport/voteringsresultat?voteringid=1498",
  positions: { ABIR: "yes" as const },
};

describe("Norway: vote mapping", () => {
  it("builds a record for a member with a position", () => {
    expect(toVoteRecord(vote, "ABIR")).toMatchObject({
      id: "no:storting:1498",
      position: "yes",
      result: "passed",
      ayes: 57,
      noes: 48,
    });
    expect(toVoteRecord(vote, "XXXX")).toBeNull();
  });

  it("finds a member and serves the recent snapshot", async () => {
    expect(votes.findOfficial("no:storting:ABIR")).toMatchObject({
      id: "no:storting:ABIR",
      votesHref: "/official/no/no%3Astorting%3AABIR",
    });
    const recent = await votes.getRecentVotes("no:storting:ABIR", 10);
    expect(recent).toHaveLength(8);
    expect(recent[0].position).toMatch(/^(yes|no|abstain|absent)$/);
    expect(votes.findOfficial("no:storting:XXXX")).toBeNull();
  });
});

describe("Norway: provider note", () => {
  it("explains the coverage window", () => {
    expect(votes.note).toContain("Current-session snapshot");
  });
});
