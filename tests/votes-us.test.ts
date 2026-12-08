import { describe, expect, it } from "vitest";
import { votes, parseHouseDate, parseRollCall, positionFor } from "@/countries/us/votes";

const xml = `<rollcall-vote>
  <vote-metadata>
    <rollcall-num>339</rollcall-num>
    <legis-num>H R 3495</legis-num>
    <vote-question>On Passage</vote-question>
    <vote-result>Passed</vote-result>
    <action-date>3-Dec-2026</action-date>
    <vote-desc>Direct Seller and Real Estate Agent Harmonization Act</vote-desc>
    <vote-totals>
      <totals-by-vote>
        <yea-total>237</yea-total>
        <nay-total>180</nay-total>
      </totals-by-vote>
    </vote-totals>
  </vote-metadata>
  <vote-data>
    <recorded-vote>
      <legislator name-id="A000370" party="D" state="NC">Adams</legislator>
      <vote>Nay</vote>
    </recorded-vote>
    <recorded-vote>
      <legislator name-id="A000055" party="R" state="AL">Aderholt</legislator>
      <vote>Yea</vote>
    </recorded-vote>
  </vote-data>
</rollcall-vote>`;

describe("United States: House vote mapping", () => {
  it("parses the House date and vote types", () => {
    expect(parseHouseDate("3-Dec-2026")).toBe("2026-12-03");
    expect(positionFor("Yea")).toBe("yes");
    expect(positionFor("Nay")).toBe("no");
    expect(positionFor("Present")).toBe("abstain");
    expect(positionFor("Not Voting")).toBe("absent");
  });

  it("parses a roll call for a member", () => {
    expect(parseRollCall(xml, "A000370")).toMatchObject({
      id: "us:house:2026339",
      date: "2026-12-03",
      title:
        "H R 3495 — On Passage: Direct Seller and Real Estate Agent Harmonization Act",
      result: "passed",
      ayes: 237,
      noes: 180,
      position: "no",
      sourceUrl: "https://clerk.house.gov/Votes/2026339",
    });
  });

  it("finds a House member for the detail page", () => {
    expect(votes.findOfficial("us:house:B001323")).toMatchObject({
      id: "us:house:B001323",
      votesHref: "/official/us/us%3Ahouse%3AB001323",
    });
    expect(votes.findOfficial("us:senate:B001323")).toBeNull();
  });
});
