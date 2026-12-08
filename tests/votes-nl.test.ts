import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord, votes } from "@/countries/nl/votes";

const row = {
  Id: "b9b4ef8d-01db-4dab-bd39-037a607a22f4",
  Soort: "Tegen",
  Besluit: {
    BesluitSoort: "Stemmen - verworpen",
    BesluitTekst: "Verworpen. (48-95)",
    GewijzigdOp: "2026-06-02T17:26:30.513+02:00",
    Agendapunt: {
      Onderwerp: "Wijziging van de Embryowet",
      Zaak: [{ Titel: "Wijziging van de Embryowet" }],
    },
  },
};

describe("Netherlands: vote mapping", () => {
  it("maps the Tweede Kamer vote types", () => {
    expect(positionFor("Voor")).toBe("yes");
    expect(positionFor("Tegen")).toBe("no");
    expect(positionFor("Onthouding")).toBe("abstain");
    expect(positionFor("Niet deelgenomen")).toBe("absent");
  });

  it("builds a record with the bill and counts", () => {
    expect(toVoteRecord(row)).toMatchObject({
      id: "nl:tk:b9b4ef8d-01db-4dab-bd39-037a607a22f4",
      date: "2026-06-02T17:26:30.513+02:00",
      title: "Wijziging van de Embryowet",
      result: "failed",
      ayes: 48,
      noes: 95,
      position: "no",
    });
  });

  it("finds a member for the detail page", () => {
    expect(votes.findOfficial("nl:tweedekamer:209ce05e-66ee-4999-928c-00f152b40ead")).toMatchObject({
      id: "nl:tweedekamer:209ce05e-66ee-4999-928c-00f152b40ead",
      votesHref:
        "/official/nl/nl%3Atweedekamer%3A209ce05e-66ee-4999-928c-00f152b40ead",
    });
    expect(votes.findOfficial("nl:tweedekamer:missing")).toBeNull();
  });
});
