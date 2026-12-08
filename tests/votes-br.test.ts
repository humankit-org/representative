import { describe, expect, it } from "vitest";
import { positionFor, toVoteRecord, votes } from "@/countries/br/votes";

const voting = {
  id: "2458742-137",
  data: "2026-12-04",
  dataHoraRegistro: "2026-12-04T12:43:43",
  siglaOrgao: "PLEN",
  descricao: "Aprovada, em segundo turno, a PEC 34/2024. Sim: 465; Total: 465.",
  aprovacao: 1,
};

const entries = [
  { tipoVoto: "Sim", deputado_: { id: 204379 } },
  { tipoVoto: "Não", deputado_: { id: 74043 } },
  { tipoVoto: "Abstenção", deputado_: { id: 220642 } },
  { tipoVoto: "Obstrução", deputado_: { id: 12345 } },
];

describe("Brazil: vote mapping", () => {
  it("maps the Câmara vote types", () => {
    expect(positionFor("Sim")).toBe("yes");
    expect(positionFor("Não")).toBe("no");
    expect(positionFor("Abstenção")).toBe("abstain");
    expect(positionFor("Obstrução")).toBe("obstruction");
    expect(positionFor("Outro")).toBe("unknown");
  });

  it("builds a record for a deputy who voted", () => {
    const record = toVoteRecord(voting, entries, 204379);
    expect(record).toMatchObject({
      id: "br:camara:2458742-137",
      position: "yes",
      result: "passed",
      ayes: 1,
      noes: 1,
      sourceUrl: "https://dadosabertos.camara.leg.br/api/v2/votacoes/2458742-137",
    });
  });

  it("returns null when the deputy is not in the vote list", () => {
    expect(toVoteRecord(voting, entries, 999)).toBeNull();
  });

  it("finds a deputy for the detail page", () => {
    expect(votes.findOfficial("br:camara:204379")).toMatchObject({
      id: "br:camara:204379",
      votesHref: "/official/br/br%3Acamara%3A204379",
    });
    expect(votes.findOfficial("br:camara:999999")).toBeNull();
  });
});

describe("Brazil: provider note", () => {
  it("explains the coverage window", () => {
    expect(votes.note).toContain("nominal plenary");
  });
});
