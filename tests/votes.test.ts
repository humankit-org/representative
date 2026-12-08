import { afterEach, describe, expect, it, vi } from "vitest";
import { getRecentVotes, getVotesProvider } from "@/core/votes";
import { VOTES_COUNTRIES, votesAvailable } from "@/core/votes-config";
import { toVoteRecord } from "@/countries/gb/votes";
import type { DivisionDetail } from "@/countries/gb/votes";

const base: DivisionDetail = {
  DivisionId: 2486,
  Date: "2026-11-17T19:00:00",
  Title: "Immigration and Asylum Bill: Third Reading",
  AyeCount: 290,
  NoCount: 94,
  Ayes: [],
  Noes: [],
  NoVoteRecorded: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("votes: UK position mapping", () => {
  it("maps Aye, No, not recorded and unknown", () => {
    expect(toVoteRecord({ ...base, Ayes: [{ MemberId: 172 }] }, 172).position).toBe("yes");
    expect(toVoteRecord({ ...base, Noes: [{ MemberId: 172 }] }, 172).position).toBe("no");
    expect(
      toVoteRecord({ ...base, NoVoteRecorded: [{ MemberId: 172 }] }, 172).position,
    ).toBe("absent");
    expect(toVoteRecord(base, 172).position).toBe("unknown");
  });

  it("derives the result from the division counts", () => {
    expect(toVoteRecord(base, 172).result).toBe("passed");
    expect(toVoteRecord({ ...base, AyeCount: 94, NoCount: 290 }, 172).result).toBe("failed");
    expect(toVoteRecord({ ...base, AyeCount: 94, NoCount: 94 }, 172).result).toBe("tied");
  });
});

describe("votes: UK provider", () => {
  it("fetches recent divisions and the member's position", async () => {
    const summary = {
      DivisionId: 2486,
      Date: "2026-11-17T19:00:00",
      Title: "Immigration and Asylum Bill: Third Reading",
      AyeCount: 290,
      NoCount: 94,
    };
    const detail = { ...base, Noes: [{ MemberId: 172 }] };

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("divisions.json/search")) {
        return new Response(JSON.stringify([summary]));
      }
      return new Response(JSON.stringify(detail));
    });
    vi.stubGlobal("fetch", fetchMock);

    const votes = await getRecentVotes("gb", "gb:commons:172", 5);
    expect(votes).toHaveLength(1);
    expect(votes[0]).toMatchObject({
      id: "gb:commons:2486",
      position: "no",
      result: "passed",
      ayes: 290,
      noes: 94,
      sourceUrl: "https://votes.parliament.uk/Votes/Commons/Division/2486",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not call the network for countries without a provider", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(votesAvailable("gb")).toBe(true);
    expect(votesAvailable("us")).toBe(true);
    expect(votesAvailable("ca")).toBe(true);
    expect(votesAvailable("au")).toBe(false);
    expect(await getRecentVotes("au", "au:house:1", 5)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("has a provider for every advertised country", async () => {
    for (const country of VOTES_COUNTRIES) {
      const provider = await getVotesProvider(country);
      expect(provider, `missing provider for ${country}`).not.toBeNull();
      expect(provider?.sourceLabel.length).toBeGreaterThan(0);
    }
  });
});
