import { describe, expect, it } from "vitest";
import { MEMBERS } from "@/countries/se/officials/riksdag";
import { positionFor, toVoteRecord, votes } from "@/countries/se/votes";

describe("Sweden: vote mapping", () => {
  it("maps the Riksdag vote types", () => {
    expect(positionFor("Ja")).toBe("yes");
    expect(positionFor("Nej")).toBe("no");
    expect(positionFor("Avstår")).toBe("abstain");
    expect(positionFor("Frånvarande")).toBe("absent");
    expect(positionFor("Outro")).toBe("unknown");
  });

  it("builds a record with the vote total", () => {
    const record = toVoteRecord(
      { votering_id: "3C26FA04-DAA4-4E03-B135-C55FD0B8567F", rost: "Ja" },
      {
        votering: {
          dokument: {
            titel: "Omröstning: Prövning av talmannens förslag till statsminister",
            datum: "2026-10-15 00:00:00",
          },
        },
      },
      { ayes: 99, noes: 248 },
    );
    expect(record).toMatchObject({
      id: "se:riksdag:3C26FA04-DAA4-4E03-B135-C55FD0B8567F",
      position: "yes",
      result: "failed",
      ayes: 99,
      noes: 248,
      sourceUrl:
        "https://data.riksdagen.se/votering/3C26FA04-DAA4-4E03-B135-C55FD0B8567F/",
    });
  });

  it("finds a member for the detail page", () => {
    const first = MEMBERS[0];
    expect(votes.findOfficial(`se:riksdag:${first.id}`)).toMatchObject({
      id: `se:riksdag:${first.id}`,
      votesHref: `/official/se/${encodeURIComponent(`se:riksdag:${first.id}`)}`,
    });
    expect(votes.findOfficial("se:riksdag:missing")).toBeNull();
  });
});
