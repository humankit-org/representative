import { describe, expect, it } from "vitest";
import { toVoteRecord, votes } from "@/countries/fr/votes";
import { getVotesNote } from "@/core/votes";

const scrutin = {
  id: "fr:an:VTANR5L17V2657",
  date: "2025-06-24",
  title: "l'article 22 du projet de loi de programmation pour la refondation de Mayotte",
  result: "passed" as const,
  ayes: 121,
  noes: 23,
  sourceUrl: "https://www.assemblee-nationale.fr/dyn/17/scrutins/2657",
  positions: { PA793218: "no" as const },
};

describe("France: vote mapping", () => {
  it("builds a record for a deputy with a position", () => {
    expect(toVoteRecord(scrutin, "PA793218")).toMatchObject({
      id: "fr:an:VTANR5L17V2657",
      position: "no",
      result: "passed",
      ayes: 121,
      noes: 23,
    });
    expect(toVoteRecord(scrutin, "PA000000")).toBeNull();
  });

  it("finds a deputy and serves recent snapshot votes", async () => {
    expect(votes.findOfficial("fr:an:793218")).toMatchObject({
      id: "fr:an:793218",
      votesHref: "/official/fr/fr%3Aan%3A793218",
    });
    const recent = await votes.getRecentVotes("fr:an:793218", 5);
    expect(recent.length).toBeGreaterThan(0);
    expect(recent[0].position).toMatch(/^(yes|no|abstain|absent)$/);
    expect(votes.findOfficial("fr:an:999999")).toBeNull();
  });
});

describe("France: provider note", () => {
  it("explains the coverage window", () => {
    expect(votes.note).toContain("200 scrutins");
  });

  it("exposes the note through the core registry", async () => {
    expect(await getVotesNote("fr")).toContain("200 scrutins");
  });
});
