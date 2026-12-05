// Regenerates the checked-in Spain snapshots.
//
//   node scripts/refresh-es.mjs
//
// Sources:
//   INE (via regi-es)   postcode -> municipio, province
//   CongresoAbierto     current 350 deputies (party, province)
//   Wikipedia           current senators, Spanish MEP delegation
//   Wikidata            King, Prime Minister, mayors (best effort)

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "es", "data");
const EU_DATA = join(HERE, "..", "src", "countries", "eu", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const CSV =
  "https://raw.githubusercontent.com/regi-es/ds-codigos-postales-ine-es/master/data/codigos_postales_municipios.csv";
const DEPUTIES =
  "https://raw.githubusercontent.com/MarcoAnarmo/CongresoAbierto/main/data/raw/diputados_base.tsv";
const SENATE =
  "https://es.wikipedia.org/api/rest_v1/page/html/Anexo%3ASenadores_de_la_XV_legislatura_de_Espa%C3%B1a";
const MEP_PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Spain,_2024%E2%80%932029";

const PROVINCES = [
  { code: "01", name: "Álava", aliases: ["Araba", "Araba/Álava"] },
  { code: "02", name: "Albacete", aliases: [] },
  { code: "03", name: "Alicante", aliases: ["Alicante/Alacant", "Alacant"] },
  { code: "04", name: "Almería", aliases: [] },
  { code: "05", name: "Ávila", aliases: [] },
  { code: "06", name: "Badajoz", aliases: [] },
  { code: "07", name: "Illes Balears", aliases: ["Balears (Illes)", "Baleares", "Mallorca", "Menorca", "Ibiza-Formentera", "Ibiza", "Formentera"] },
  { code: "08", name: "Barcelona", aliases: [] },
  { code: "09", name: "Burgos", aliases: [] },
  { code: "10", name: "Cáceres", aliases: [] },
  { code: "11", name: "Cádiz", aliases: [] },
  { code: "12", name: "Castellón", aliases: ["Castellón/Castelló", "Castelló"] },
  { code: "13", name: "Ciudad Real", aliases: [] },
  { code: "14", name: "Córdoba", aliases: [] },
  { code: "15", name: "A Coruña", aliases: ["Coruña (A)", "La Coruña", "Coruña"] },
  { code: "16", name: "Cuenca", aliases: [] },
  { code: "17", name: "Girona", aliases: ["Gerona"] },
  { code: "18", name: "Granada", aliases: [] },
  { code: "19", name: "Guadalajara", aliases: [] },
  { code: "20", name: "Gipuzkoa", aliases: ["Guipúzcoa"] },
  { code: "21", name: "Huelva", aliases: [] },
  { code: "22", name: "Huesca", aliases: [] },
  { code: "23", name: "Jaén", aliases: [] },
  { code: "24", name: "León", aliases: [] },
  { code: "25", name: "Lleida", aliases: ["Lérida", "LéridaLérida"] },
  { code: "26", name: "La Rioja", aliases: ["Rioja (La)", "Rioja"] },
  { code: "27", name: "Lugo", aliases: [] },
  { code: "28", name: "Madrid", aliases: [] },
  { code: "29", name: "Málaga", aliases: [] },
  { code: "30", name: "Murcia", aliases: [] },
  { code: "31", name: "Navarra", aliases: [] },
  { code: "32", name: "Ourense", aliases: ["Orense"] },
  { code: "33", name: "Asturias", aliases: [] },
  { code: "34", name: "Palencia", aliases: [] },
  { code: "35", name: "Las Palmas", aliases: ["Palmas (Las)", "Gran Canaria", "Lanzarote", "Fuerteventura"] },
  { code: "36", name: "Pontevedra", aliases: [] },
  { code: "37", name: "Salamanca", aliases: [] },
  { code: "38", name: "Santa Cruz de Tenerife", aliases: ["S/C Tenerife", "Tenerife", "El Hierro", "La Gomera", "La Palma"] },
  { code: "39", name: "Cantabria", aliases: [] },
  { code: "40", name: "Segovia", aliases: [] },
  { code: "41", name: "Sevilla", aliases: [] },
  { code: "42", name: "Soria", aliases: [] },
  { code: "43", name: "Tarragona", aliases: [] },
  { code: "44", name: "Teruel", aliases: [] },
  { code: "45", name: "Toledo", aliases: [] },
  { code: "46", name: "Valencia", aliases: ["Valencia/València", "València"] },
  { code: "47", name: "Valladolid", aliases: [] },
  { code: "48", name: "Bizkaia", aliases: ["Vizcaya"] },
  { code: "49", name: "Zamora", aliases: [] },
  { code: "50", name: "Zaragoza", aliases: [] },
  { code: "51", name: "Ceuta", aliases: [] },
  { code: "52", name: "Melilla", aliases: [] },
];

function fold(value) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const PROVINCE_BY_CODE = new Map(PROVINCES.map((p) => [p.code, p]));
const PROVINCE_BY_NAME = new Map();
for (const province of PROVINCES) {
  PROVINCE_BY_NAME.set(fold(province.name), province);
  for (const alias of province.aliases) PROVINCE_BY_NAME.set(fold(alias), province);
}

function provinceFromName(name) {
  return PROVINCE_BY_NAME.get(fold(name)) ?? null;
}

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

/** Expands rowspans/colspans so column indices stay stable. */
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
  const csv = await text(CSV);
  const rows = csv.split(/\r?\n/).slice(1).filter(Boolean);

  const table = {};
  const unmatched = new Set();

  for (const line of rows) {
    const [postcode, municipioId, municipioName] = line.split(",");
    if (!postcode || !municipioId || !municipioName) continue;

    const province = PROVINCE_BY_CODE.get(municipioId.slice(0, 2));
    if (!province) {
      unmatched.add(municipioId.slice(0, 2));
      continue;
    }

    const entry = (table[postcode] ??= { municipios: [] });
    if (entry.municipios.some((m) => m.code === municipioId)) continue;
    entry.municipios.push({
      code: municipioId,
      name: municipioName,
      province: province.name,
      provinceCode: province.code,
    });
  }

  return {
    table,
    report: {
      postcodes: Object.keys(table).length,
      municipios: new Set(rows.map((l) => l.split(",")[1])).size,
      unmatchedProvinceCodes: [...unmatched],
    },
  };
}

// --- 2. Deputies -------------------------------------------------------------

async function deputies() {
  const tsv = await text(DEPUTIES);
  const rows = tsv.split(/\r?\n/).filter(Boolean).map((line) => line.split("|"));

  const byProvince = {};
  const unmatched = new Set();

  for (const row of rows) {
    const [id, apellidos, nombre, , party, group, provinceName] = row;
    if (!id || !apellidos) continue;

    const province = provinceFromName(provinceName);
    if (!province) {
      unmatched.add(provinceName);
      continue;
    }

    (byProvince[province.name] ??= []).push({
      id,
      name: `${nombre} ${apellidos}`.trim(),
      party: party || null,
      group: group || null,
      province: province.name,
    });
  }

  for (const list of Object.values(byProvince)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "es"));
  }

  return {
    file: { byProvince },
    report: {
      deputies: Object.values(byProvince).flat().length,
      provinces: Object.keys(byProvince).length,
      unmatched: [...unmatched],
    },
  };
}

// --- 3. Senators -------------------------------------------------------------

async function senators() {
  const html = await text(SENATE);
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  if (!tables[1]) throw new Error("Senate table not found");

  const grid = parseTable(tables[1]);
  const byProvince = {};
  let matched = 0;
  let skipped = 0;

  for (const row of grid.slice(1)) {
    if (!row || row.length < 6) continue;

    const rawName = row[0]?.trim() ?? "";
    const [surname, given] = rawName.split(/,\s*/, 2);
    const name = given ? `${given} ${surname}`.trim() : rawName;
    const group = row[2]?.trim();
    const party = row[4]?.trim();
    const provinceName = row[5]?.trim();
    const province = provinceFromName(provinceName);

    if (!name || !province) {
      skipped += 1;
      continue;
    }

    (byProvince[province.name] ??= []).push({
      id: `${fold(province.name)}:${fold(name)}`,
      name,
      party: party || group || null,
      group: group || null,
      province: province.name,
    });
    matched += 1;
  }

  for (const list of Object.values(byProvince)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "es"));
  }

  return {
    file: { byProvince },
    report: { matched, skippedDesignatedOrUnknown: skipped },
  };
}

// --- 4. MEPs -----------------------------------------------------------------

async function meps() {
  const html = await text(MEP_PAGE);
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  if (!tables[2]) throw new Error("MEP table not found");

  const grid = parseTable(tables[2]);
  const members = [];

  for (const row of grid) {
    if (!row.length) continue;
    if (row[0] === "MEP") continue;

    const name = row[0]?.trim();
    // Columns 1, 3, 5, 7 are colour swatches; party is 2, EP group is 6.
    const party = row[2]?.trim();
    const group = row[6]?.trim();
    if (!name || !party || !group) continue;

    members.push({ name, party, group });
    if (members.length === 61) break;
  }

  if (members.length !== 61) {
    throw new Error(`expected 61 Spanish MEPs, parsed ${members.length}`);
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
      })),
    },
    report: { meps: members.length },
  };
}

// --- 5. Executive and mayors -------------------------------------------------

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
  const king = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q29 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
}`);
  const pm = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q29 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
}`);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: qid(row.person.value) } : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 King, P6 Prime Minister)",
      king: person(king.results.bindings[0]),
      primeMinister: person(pm.results.bindings[0]),
    },
    report: { king: Boolean(king.results.bindings[0]) },
  };
}

async function mayors() {
  // A few large cities fall outside the capped broad query. Seed the most
  // visible one explicitly; the rest stay best-effort.
  const SEED = {
    barcelona: { name: "Jaume Collboni", wikidataId: "Q11927262" },
  };

  const data = await wikidata(`
SELECT ?muniLabel ?person ?personLabel WHERE {
  ?muni wdt:P31/wdt:P279* wd:Q2074737 .
  ?muni wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
} LIMIT 800`);

  const byName = { ...SEED };
  for (const row of data.results.bindings) {
    const name = row.personLabel.value;
    if (!name || name.startsWith("Q")) continue;
    byName[fold(row.muniLabel.value)] = { name, wikidataId: qid(row.person.value) };
  }

  return {
    file: { byName },
    report: { mayors: Object.keys(byName).length, seeded: Object.keys(SEED).length },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await mkdir(EU_DATA, { recursive: true });

const geo = await geography();
const dep = await deputies();
const sen = await senators();
const eu = await meps();
const exec = await executive();

let mai;
try {
  mai = await mayors();
} catch (error) {
  console.warn("mayors: Wikidata unavailable, keeping the previous snapshot");
  const previous = JSON.parse(await readFile(join(DATA, "mayors.json"), "utf8"));
  mai = {
    file: previous,
    report: { mayors: Object.keys(previous.byName).length, keptPrevious: true },
  };
}

const write = (dir, name, value) =>
  writeFile(join(dir, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write(DATA, "geography.json", {
  generatedAt: GENERATED_AT,
  source: "INE postcode-municipality dataset (regi-es)",
  postcodes: geo.table,
});
await write(DATA, "deputies.json", {
  generatedAt: GENERATED_AT,
  source: "Congreso de los Diputados (XV legislatura) via CongresoAbierto",
  ...dep.file,
});
await write(DATA, "senators.json", {
  generatedAt: GENERATED_AT,
  source: "es.wikipedia.org — Senadores de la XV legislatura",
  ...sen.file,
});
await write(DATA, "mayors.json", {
  generatedAt: GENERATED_AT,
  source: "Wikidata P6 on Spanish municipalities (best effort)",
  ...mai.file,
});
await write(DATA, "executive.json", exec.file);
await write(EU_DATA, "meps-es.json", eu.file);

console.log("geography", geo.report);
console.log("deputies ", dep.report);
console.log("senators ", sen.report);
console.log("meps     ", eu.report);
console.log("mayors   ", mai.report);
console.log("executive", exec.report);

if (dep.report.deputies < 340) {
  console.error(`FAIL: expected at least 340 deputies, got ${dep.report.deputies}`);
  process.exit(1);
}
if (sen.report.matched < 200) {
  console.error(`FAIL: expected at least 200 senators, got ${sen.report.matched}`);
  process.exit(1);
}
