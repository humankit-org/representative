import { describe, expect, it } from "vitest";
import { parsePosition, parseVoteList, positionFor, toVoteRecord } from "@/countries/it/votes";

const listHtml = `
<div class="row bg-light">
  <div class="col-1 text-end">1)</div>
  <div class="col-11 col-sm-8 col-md-7 col-lg-8 text-start">
    <strong>Votazione finale </strong> (<em>titolo provvisorio</em>) del <strong>2/12/2026</strong>
    seduta n. <strong>756</strong>
    <em>DDL 3199 - VOTO FINALE</em>
    <span class="nero">PRESENTI 212, VOTANTI 168, ASTENUTI 44, MAGGIORANZA 85, FAVOREVOLI 129, CONTRARI 39</span>
    <span class="verde">La Camera <strong>Approva</strong></span>
  </div>
  <a href="schedaVotazione.asp?RifVotazione=756_193">SCHEDA</a>
</div>
`;

const schedaHtml = `
<table>
  <tr><td>PANDOLFO ALBERTO</td><td>PD-IDP</td><td><span class="bianco">Astensione</span></td></tr>
  <tr><td>ALBANO LUCIA</td><td>FDI</td><td><span class="giallo">In missione</span></td></tr>
</table>
`;

describe("Italy: vote mapping", () => {
  it("maps the Camera's position labels", () => {
    expect(positionFor("Favorevole")).toBe("yes");
    expect(positionFor("Contrario")).toBe("no");
    expect(positionFor("Astensione")).toBe("abstain");
    expect(positionFor("In missione")).toBe("absent");
    expect(positionFor("Non ha partecipato")).toBe("absent");
    expect(positionFor("Ha votato")).toBe("unknown");
  });

  it("parses the result list", () => {
    const [vote] = parseVoteList(listHtml);
    expect(vote).toMatchObject({
      rif: "756_193",
      date: "2026-12-02",
      subject: "DDL 3199 - VOTO FINALE",
      ayes: 129,
      noes: 39,
      result: "passed",
    });
  });

  it("finds a deputy's position in the scheda", () => {
    expect(parsePosition(schedaHtml, "PANDOLFO ALBERTO")).toBe("abstain");
    expect(parsePosition(schedaHtml, "MISSING NAME")).toBe("unknown");
  });

  it("builds a record for an Italian deputy", () => {
    const [vote] = parseVoteList(listHtml);
    expect(toVoteRecord(vote, "abstain")).toMatchObject({
      id: "it:vote:756_193",
      date: "2026-12-02",
      title: "DDL 3199 - VOTO FINALE",
      result: "passed",
      ayes: 129,
      noes: 39,
      position: "abstain",
      sourceUrl:
        "https://documenti.camera.it/apps/votazioni/votazionitutte/schedaVotazione.asp?Legislatura=19&RifVotazione=756_193&tipo=dettaglio",
    });
  });
});
