// Regenerates the checked-in Italy snapshots.
//
//   node scripts/refresh-it.mjs
//
// Sources:
//   comuni-json     CAP -> comune, provincia, regione (ISTAT)
//   Camera (LOD)    current deputies, party list, circoscrizione
//   Wikipedia       current senators, Italian MEP delegation
//   Wikidata        President, Prime Minister, mayors (best effort)

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "it", "data");
const EU_DATA = join(HERE, "..", "src", "countries", "eu", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const COMUNI = "https://raw.githubusercontent.com/matteocontrini/comuni-json/master/comuni.json";
const SENATE_PAGE =
  "https://it.wikipedia.org/wiki/Senatori_della_XIX_legislatura_della_Repubblica_Italiana";
const MEP_PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Italy,_2024%E2%80%932029";

async function text(url) {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.text();
}

async function json(url) {
  return JSON.parse(await text(url));
}

function fold(value) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function titleCase(value) {
  return value
    .toLowerCase()
    .normalize("NFC")
    .replace(/(^|[\s'’\-])([a-zà-ÿ])/g, (_, prefix, letter) => prefix + letter.toUpperCase());
}

function cleanCell(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\[\s*[a-z0-9]+\s*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cells polluted by inline colour spans keep the real value after the last ">". */
function stripArtifact(value) {
  const cleaned = value.replace(/^[\s\S]*>/, "").trim();
  return cleaned || value.trim();
}

/**
 * Expands rowspans/colspans into a rectangular grid so column indices are
 * stable across rows. Wikipedia membership tables rely heavily on rowspans.
 */
function parseTable(tableHtml) {
  const rows = [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => m[1]);
  const grid = [];

  rows.forEach((rowHtml, rowIndex) => {
    grid[rowIndex] ??= [];
    let column = 0;

    for (const cell of rowHtml.matchAll(/<t[dh]([^>]*)>([\s\S]*?)<\/t[dh]>/g)) {
      const attrs = cell[1];
      const value = cleanCell(cell[2]);
      const rowspan = Number(attrs.match(/rowspan=["']?(\d+)/i)?.[1] ?? 1);
      const colspan = Number(attrs.match(/colspan=["']?(\d+)/i)?.[1] ?? 1);

      while (grid[rowIndex][column] !== undefined) column += 1;

      for (let dc = 0; dc < colspan; dc += 1) {
        grid[rowIndex][column + dc] = value;
        for (let dr = 1; dr < rowspan; dr += 1) {
          grid[rowIndex + dr] ??= [];
          grid[rowIndex + dr][column + dc] = value;
        }
      }
      column += colspan;
    }
  });

  return grid;
}

// --- 1. Geography ------------------------------------------------------------

async function geography() {
  const comuni = await json(COMUNI);

  const regions = [...new Set(comuni.map((c) => c.regione?.nome).filter(Boolean))];
  const regionsUpper = regions
    // "Valle d'Aosta/Vallée d'Aoste" and "Trentino-Alto Adige/Südtirol" are
    // bilingual; the Camera uses the Italian half only.
    .map((name) => [name, name.split("/")[0].toUpperCase().trim()])
    .sort((a, b) => b[1].length - a[1].length);

  const table = {};
  for (const comune of comuni) {
    for (const cap of comune.cap ?? []) {
      const entry = (table[cap] ??= { comuni: [] });
      if (entry.comuni.some((c) => c.code === comune.codice)) continue;
      entry.comuni.push({
        code: comune.codice,
        name: comune.nome,
        province: comune.provincia?.nome ?? null,
        region: comune.regione?.nome ?? null,
      });
    }
  }

  return {
    table,
    regions,
    regionFromCoverage(coverage) {
      const upper = (coverage ?? "").toUpperCase();
      return regionsUpper.find(([, name]) => upper.startsWith(name))?.[0] ?? null;
    },
    report: {
      postcodes: Object.keys(table).length,
      comuni: comuni.length,
      regions: regions.length,
    },
  };
}

// --- 2. Camera ---------------------------------------------------------------

async function sparql(query) {
  const res = await fetch(
    "https://dati.camera.it/sparql?format=application%2Fsparql-results%2Bjson&query=" +
      encodeURIComponent(query),
    { headers: { accept: "application/sparql-results+json" }, signal: AbortSignal.timeout(120_000) },
  );
  if (!res.ok) throw new Error(`${res.status} from Camera SPARQL`);
  return res.json();
}

async function deputies(regionFromCoverage) {
  const query = `
SELECT DISTINCT ?deputy ?label ?coverage ?list ?partyLabel ?ref WHERE {
  ?deputy a <http://dati.camera.it/ocd/deputato> ;
          <http://www.w3.org/2000/01/rdf-schema#label> ?label .
  FILTER(CONTAINS(STR(?deputy), "_19"))
  ?deputy <http://dati.camera.it/ocd/rif_mandatoCamera> ?mandate .
  OPTIONAL { ?mandate <http://dati.camera.it/ocd/endDate> ?end }
  FILTER(!BOUND(?end))
  ?mandate <http://dati.camera.it/ocd/rif_elezione> ?election .
  ?election <http://dati.camera.it/ocd/rif_leg> <http://dati.camera.it/ocd/legislatura.rdf/repubblica_19> .
  ?election <http://purl.org/dc/elements/1.1/coverage> ?coverage .
  OPTIONAL { ?election <http://dati.camera.it/ocd/lista> ?list }
  OPTIONAL {
    ?deputy <http://dati.camera.it/ocd/aderisce> ?party .
    ?party <http://www.w3.org/2000/01/rdf-schema#label> ?partyLabel .
  }
  OPTIONAL { ?deputy <http://purl.org/dc/terms/isReferencedBy> ?ref }
}`;

  const data = await sparql(query);
  const byId = new Map();

  for (const row of data.results.bindings) {
    const uri = row.deputy.value;
    if (byId.has(uri)) continue;

    const label = row.label.value.split(",")[0]?.trim() ?? "";
    const coverage = row.coverage.value;
    const region = regionFromCoverage(coverage);
    const rawParty = row.partyLabel?.value ?? row.list?.value ?? null;
    const party = rawParty
      ? titleCase(rawParty.replace(/\s*\([^)]*\)\s*$/, "").trim())
      : null;

    byId.set(uri, {
      id: uri.split("/").pop(),
      name: titleCase(label),
      party,
      coverage,
      region,
      sourceUrl: row.ref?.value ?? null,
    });
  }

  const byRegion = {};
  for (const deputy of byId.values()) {
    if (!deputy.region) continue;
    (byRegion[deputy.region] ??= []).push(deputy);
  }
  for (const list of Object.values(byRegion)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "it"));
  }

  return {
    file: { byRegion },
    report: {
      deputies: byId.size,
      withRegion: [...byId.values()].filter((d) => d.region).length,
      withoutRegion: [...byId.values()].filter((d) => !d.region).map((d) => d.coverage),
    },
  };
}

// --- 3. Senate ---------------------------------------------------------------

function senateName(cell) {
  const [surname, rest] = cell.split(/,\s+/, 2);
  if (!rest) return titleCase(cell);

  let given = rest
    .replace(new RegExp(`\\s*${surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "")
    .trim();

  const words = given.split(/\s+/);
  if (words.length % 2 === 0) {
    const half = words.length / 2;
    if (words.slice(0, half).join(" ") === words.slice(half).join(" ")) {
      given = words.slice(0, half).join(" ");
    }
  }

  return `${titleCase(given)} ${titleCase(surname)}`.trim();
}

async function senators() {
  const html = await text(SENATE_PAGE);
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  if (!tables[1]) throw new Error("Senate table not found");

  const rows = parseTable(tables[1]);
  const byRegion = {};
  let count = 0;

  for (const row of rows.slice(1)) {
    if (!row || row.length < 5) continue;
    const name = senateName(row[0] ?? "");
    const region = row[1]?.trim();
    const partyCell = [...row].reverse().find((value) => value && value.trim());
    const party = stripArtifact(partyCell ?? "");
    if (!name || !region) continue;

    (byRegion[region] ??= []).push({
      id: `${fold(region)}:${fold(name)}`,
      name,
      party,
      region,
    });
    count += 1;
  }

  for (const list of Object.values(byRegion)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "it"));
  }

  return { file: { byRegion }, report: { senators: count, regions: Object.keys(byRegion).length } };
}

// --- 4. MEPs -----------------------------------------------------------------

async function meps() {
  const html = await text(MEP_PAGE);
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  if (!tables[1]) throw new Error("MEP table not found");

  const rows = parseTable(tables[1]);
  const members = [];

  for (const row of rows) {
    if (!row.length) continue;
    if (row[0] === "MEP" || row[0] === "Since") continue;

    const name = row[0]?.trim();
    if (!name) continue;

    // Columns: 0 MEP, 1 constituency, 2 swatch, 3 party, 4 swatch, 5 group.
    const constituency = row[1]?.trim() || null;
    const party = row[3]?.trim();
    const group = row[5]?.trim();
    if (!party || !group) continue;

    members.push({ name, constituency, party, group });
    if (members.length === 76) break;
  }

  if (members.length !== 76) {
    throw new Error(`expected 76 Italian MEPs, parsed ${members.length}`);
  }

  const slug = (name) =>
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: MEP_PAGE,
      note: "term snapshot from the Wikipedia delegation page",
      meps: members.map((m) => ({
        id: slug(m.name),
        name: m.name,
        party: m.party,
        epGroup: m.group,
        constituency: m.constituency,
      })),
    },
    report: { meps: members.length },
  };
}

// --- 5. Executive ------------------------------------------------------------

async function wikidata(query) {
  const res = await fetch(
    "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
    {
      headers: {
        accept: "application/sparql-results+json",
        "user-agent": "representative/0.1 (data refresh)",
      },
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error(`${res.status} from Wikidata`);
  return res.json();
}

const qid = (uri) => uri.split("/").pop();

async function executive() {
  const presidents = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q38 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
}`);
  const premiers = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q38 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
}`);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: qid(row.person.value) } : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 President, P6 Prime Minister)",
      president: person(presidents.results.bindings[0]),
      primeMinister: person(premiers.results.bindings[0]),
    },
    report: { president: Boolean(presidents.results.bindings[0]) },
  };
}

// --- 6. Mayors (best effort) -------------------------------------------------

async function mayors() {
  const data = await wikidata(`
SELECT ?comune ?comuneLabel ?person ?personLabel ?istat WHERE {
  ?comune wdt:P31/wdt:P279* wd:Q747074 .
  ?comune wdt:P6 ?person .
  OPTIONAL { ?comune wdt:P635 ?istat }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". }
}`);

  const byCode = {};
  const byName = {};

  for (const row of data.results.bindings) {
    const name = row.personLabel.value;
    if (!name || name.startsWith("Q")) continue;

    const mayor = { name, wikidataId: qid(row.person.value) };
    if (row.istat) byCode[row.istat.value] = mayor;
    byName[fold(row.comuneLabel.value)] = mayor;
  }

  return {
    file: { byCode, byName },
    report: { byCode: Object.keys(byCode).length, byName: Object.keys(byName).length },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await mkdir(EU_DATA, { recursive: true });

const geo = await geography();
const dep = await deputies(geo.regionFromCoverage);
const sen = await senators();
const eu = await meps();
const exec = await executive();
const mai = await mayors();

const write = (dir, name, value) =>
  writeFile(join(dir, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write(DATA, "geography.json", {
  generatedAt: GENERATED_AT,
  source: "comuni-json (ISTAT + CAP)",
  postcodes: geo.table,
});
await write(DATA, "deputies.json", {
  generatedAt: GENERATED_AT,
  source: "Camera dei Deputati linked data (XIX legislature)",
  ...dep.file,
});
await write(DATA, "senators.json", {
  generatedAt: GENERATED_AT,
  source: "it.wikipedia.org — Senatori della XIX legislatura",
  ...sen.file,
});
await write(DATA, "mayors.json", {
  generatedAt: GENERATED_AT,
  source: "Wikidata P6 on Italian comuni (best effort)",
  ...mai.file,
});
await write(DATA, "executive.json", exec.file);
await write(EU_DATA, "meps-it.json", eu.file);

console.log("geography", geo.report);
console.log("deputies ", dep.report);
console.log("senators ", sen.report);
console.log("meps     ", eu.report);
console.log("mayors   ", mai.report);
console.log("executive", exec.report);

if (dep.report.deputies < 380) {
  console.error(`FAIL: expected at least 380 deputies, got ${dep.report.deputies}`);
  process.exit(1);
}
if (sen.report.senators < 190) {
  console.error(`FAIL: expected at least 190 senators, got ${sen.report.senators}`);
  process.exit(1);
}
