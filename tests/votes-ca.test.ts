import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord } from "@/countries/ca/votes";

const vote = {
  session: "45-1",
  number: 242,
  date: "2026-12-07",
  description: {
    en: "2nd reading of Bill C-43, An Act to implement certain provisions of the budget",
    fr: "2e lecture du projet de loi C-43",
  },
  result: "Passed",
  yea_total: 170,
  nay_total: 152,
  url: "/votes/45-1/242/",
};

describe("Canada: vote mapping", () => {
  it("maps the OpenParliament ballot values", () => {
    expect(positionFor("Yes")).toBe("yes");
    expect(positionFor("No")).toBe("no");
    expect(positionFor("Paired")).toBe("absent");
    expect(positionFor("Didn't vote")).toBe("absent");
  });

  it("builds a record for a federal MP", () => {
    expect(toVoteRecord(vote, { vote_url: "/votes/45-1/242/", ballot: "No" })).toMatchObject({
      id: "ca:vote:45-1-242",
      date: "2026-12-07",
      position: "no",
      result: "passed",
      ayes: 170,
      noes: 152,
      sourceUrl: "https://openparliament.ca/votes/45-1/242/",
    });
  });
});
