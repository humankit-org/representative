import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord } from "@/countries/de/votes";

const vote = {
  vote: "no",
  poll: {
    id: 6783,
    label: "Bundeshaushalt 2027",
    abgeordnetenwatch_url:
      "https://www.abgeordnetenwatch.de/bundestag/21/abstimmungen/bundeshaushalt-2027",
  },
};

const poll = {
  id: 6783,
  label: "Bundeshaushalt 2027",
  field_poll_date: "2026-11-27",
  field_accepted: true,
};

describe("Germany: vote mapping", () => {
  it("maps abgeordnetenwatch vote values", () => {
    expect(positionFor("yes")).toBe("yes");
    expect(positionFor("no")).toBe("no");
    expect(positionFor("abstain")).toBe("abstain");
    expect(positionFor("no_show")).toBe("absent");
  });

  it("builds a record for a Bundestag member", () => {
    expect(toVoteRecord(vote, poll)).toMatchObject({
      id: "de:vote:6783",
      date: "2026-11-27",
      title: "Bundeshaushalt 2027",
      position: "no",
      result: "passed",
      ayes: null,
      noes: null,
      sourceUrl:
        "https://www.abgeordnetenwatch.de/bundestag/21/abstimmungen/bundeshaushalt-2027",
    });
  });
});
