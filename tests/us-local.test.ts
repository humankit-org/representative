import { describe, expect, it } from "vitest";
import {
  mapRallybaseOfficials,
  mayorFor,
  normalizePlace,
  parseCivicBallotDirectory,
} from "@/countries/us/officials/local";

describe("United States: best-effort local mayors", () => {
  it("matches Open States mayors by place and state", () => {
    expect(mayorFor("San Francisco", "CA")?.name).toBe("Daniel Lurie");
    expect(mayorFor("Rapid City", "SD")?.name).toBe("Jason Salamun");
    expect(mayorFor("New York", "NY")?.name).toBe("Zohran K. Mamdani");
  });

  it("normalizes city suffixes and saint abbreviations", () => {
    expect(normalizePlace("New York City")).toBe("new york");
    expect(normalizePlace("St. Louis")).toBe("saint louis");
    expect(normalizePlace("Culver City")).toBe("culver");
  });
});

describe("United States: CivicBallot directory parser", () => {
  it("parses current officeholders and observation date", () => {
    const html = `
      <section id="local-office-directory" class="content-block">
        <h2>Local office directory</h2>
        <ul class="local-office-entries">
          <li><strong>Connie Chan</strong> · <!-- -->Supervisor, District 1<br/>
            <a href="https://www.sf.gov/">San Francisco elected officials directory</a>
            · <!-- -->Current city roster observed December 4, 2026</li>
          <li><strong>Daniel Lurie</strong> · <!-- -->Mayor<br/>
            <a href="https://www.sf.gov/">San Francisco elected officials directory</a></li>
        </ul>
      </section>`;

    const group = parseCivicBallotDirectory(html, "San Francisco", "CA");
    expect(group?.title).toBe("Local officials");
    expect(group?.officials).toHaveLength(2);
    expect(group?.officials[0]?.name).toBe("Connie Chan");
    expect(group?.officials[0]?.role).toBe("Supervisor, District 1");
    expect(group?.officials[0]?.scope).toBe("district");
    expect(group?.officials[0]?.updatedAt).toBe("2026-12-04");
    expect(group?.officials[1]?.name).toBe("Daniel Lurie");
    expect(group?.officials[1]?.scope).toBe("at-large");
  });

  it("returns null when the roster is awaiting verification", () => {
    expect(
      parseCivicBallotDirectory("<p>A current roster is awaiting verification.</p>", "Seattle", "WA"),
    ).toBeNull();
  });
});

describe("United States: Rallybase mapping", () => {
  it("keeps county and city rows and ignores federal/state rows", () => {
    const group = mapRallybaseOfficials(
      {
        officials: [
          {
            id: "county-1",
            level: "county",
            office_label: "County Judge",
            name: "Jane\u00a0Judge",
            jurisdiction: "Travis County, tx",
            party: null,
            source_url: "https://example.gov/county",
            read_at: "2026-11-01T00:00:00Z",
          },
          {
            id: "place-1",
            level: "place",
            office_label: "Mayor",
            name: "Kirk Watson",
            jurisdiction: "Austin City Council",
            source_url: "https://example.gov/mayor",
            recorded_on: "2026-09-17",
          },
          {
            id: "federal-1",
            level: "federal",
            office_label: "U.S. Representative",
            name: "Federal Person",
          },
        ],
      },
      "Austin",
      "TX",
    );

    expect(group?.title).toBe("County & city officials");
    expect(group?.officials).toHaveLength(2);
    expect(group?.officials[0]?.name).toBe("Jane Judge");
    expect(group?.officials[0]?.constituency).toBe("Travis County, TX");
    expect(group?.officials[0]?.updatedAt).toBe("2026-11-01");
    expect(group?.officials[1]?.name).toBe("Kirk Watson");
    expect(group?.officials[1]?.scope).toBe("at-large");
  });
});
