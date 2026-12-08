import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord, votes } from "@/countries/dk/votes";

const row = {
  id: 2375596,
  typeid: 2,
  afstemningid: 10646,
  aktørid: 18,
  Afstemning: {
    id: 10646,
    nummer: 42,
    konklusion:
      "Forslaget er vedtaget. For stemte 97, imod stemte 13, hverken for eller imod stemte 0.",
    vedtaget: true,
    sagstrinid: 275975,
    Sagstrin: {
      id: 275975,
      titel: "3. behandling",
      dato: "2026-12-03T00:00:00",
      sagid: 106034,
    },
  },
};

const sag = {
  id: 106034,
  nummer: "L 49",
  titel: "Forslag til lov om ændring af lov om ophavsret",
  titelkort: "Om beskyttelse af personlige kendetegn",
};

describe("Denmark: vote mapping", () => {
  it("maps the Folketing vote types", () => {
    expect(positionFor(1)).toBe("yes");
    expect(positionFor(2)).toBe("no");
    expect(positionFor(3)).toBe("absent");
    expect(positionFor(4)).toBe("abstain");
  });

  it("builds a record with the bill title and counts", () => {
    expect(toVoteRecord(row, sag)).toMatchObject({
      id: "dk:folketing:10646",
      date: "2026-12-03T00:00:00",
      title: "L 49 — Om beskyttelse af personlige kendetegn",
      result: "passed",
      ayes: 97,
      noes: 13,
      position: "no",
      sourceUrl: "https://oda.ft.dk/api/Afstemning(10646)",
    });
  });

  it("finds a member for the detail page", () => {
    expect(votes.findOfficial("dk:oda:aktor:18")).toMatchObject({
      id: "dk:oda:aktor:18",
      votesHref: "/official/dk/dk%3Aoda%3Aaktor%3A18",
    });
    expect(votes.findOfficial("dk:oda:aktor:999999")).toBeNull();
  });
});
