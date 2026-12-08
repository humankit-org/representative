import { describe, expect, it } from "vitest";
import { votes } from "@/countries/jp/votes";

describe("Japan: House of Councillors", () => {
  it("resolves a councillor but not a representative", async () => {
    const councillor = await votes.findOfficial("jp:hc:7007006");
    expect(councillor).toMatchObject({
      id: "jp:hc:7007006",
      name: "青木 愛",
      votesHref: "/official/jp/jp%3Ahc%3A7007006",
    });
    expect(await votes.findOfficial("jp:hr:Q1705028")).toBeNull();
  });

  it("returns recent recorded votes from the snapshot", async () => {
    const records = await votes.getRecentVotes("jp:hc:7007006", 5);
    expect(records).toHaveLength(5);
    expect(records[0]).toMatchObject({
      date: "2026-12-02",
      result: "passed",
      ayes: 231,
      noes: 8,
      position: "yes",
      sourceUrl:
        "https://www.sangiin.go.jp/japanese/touhyoulist/222/222-1202-v001.htm",
    });
    for (const record of records) {
      expect(["yes", "no", "absent", "unknown"]).toContain(record.position);
    }
  });
});

describe("Japan: provider note", () => {
  it("explains the coverage window", () => {
    expect(votes.note).toContain("House of Councillors roll calls");
  });
});
