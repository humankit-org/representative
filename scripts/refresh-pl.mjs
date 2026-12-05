// Regenerates the checked-in Poland snapshots.
//
//   node scripts/refresh-pl.mjs
//
// Sources:
//   kody-pocztowe-geo   postcode -> city, powiat, voivodeship
//   api.sejm.gov.pl     current Sejm deputies, clubs, photos
//   Wikipedia           current senators, Polish MEP delegation
//   Wikidata            President and Prime Minister

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "pl", "data");
const EU_DATA = join(HERE, "..", "src", "countries", "eu", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const POSTCODES =
  "https://raw.githubusercontent.com/mberezinski/kody-pocztowe-geo/master/kod-pocztowe-geo.csv";
const SEJM = "https://api.sejm.gov.pl/sejm/term10/MP";
const SENATE =
  "https://pl.wikipedia.org/api/rest_v1/page/html/Senatorowie_X_kadencji_Senatu_Rzeczypospolitej_Polskiej";
const MEP_PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Poland,_2024%E2%80%932029";

function fold(value) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function cleanVoivodeship(value) {
  const stripped = (value ?? "").replace(/^Województwo\s+/i, "").trim();
  return stripped ? stripped.charAt(0).toUpperCase() + stripped.slice(1) : "";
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
  const csv = await text(POSTCODES);
  const lines = csv.split(/\r?\n/).filter(Boolean);

  const postcodes = {};
  const cityCounts = new Map();

  for (const line of lines.slice(1)) {
    const cols = line.split(";");
    const postcode = cols[1]?.trim();
    const city = cols[5]?.trim();
    const county = cols[6]?.trim();
    const voivodeship = cleanVoivodeship(cols[7]);

    if (!postcode || !/^\d{2}-\d{3}$/.test(postcode) || !voivodeship) continue;

    postcodes[postcode] ??= { city, county, voivodeship };

    if (city) {
      const key = fold(city);
      const tally = cityCounts.get(key) ?? new Map();
      tally.set(voivodeship, (tally.get(voivodeship) ?? 0) + 1);
      cityCounts.set(key, tally);
    }
  }

  const cityToVoivodeship = {};
  for (const [city, tally] of cityCounts) {
    const [best] = [...tally].sort((a, b) => b[1] - a[1]);
    cityToVoivodeship[city] = best[0];
  }

  return {
    postcodes,
    cityToVoivodeship,
    report: {
      postcodes: Object.keys(postcodes).length,
      cities: Object.keys(cityToVoivodeship).length,
      voivodeships: new Set(Object.values(postcodes).map((p) => p.voivodeship)).size,
    },
  };
}

// --- 2. Sejm -----------------------------------------------------------------

async function deputies(cityToVoivodeship) {
  const mps = await json(SEJM);

  const byVoivodeship = {};
  const unmatched = new Set();
  let active = 0;

  for (const mp of mps) {
    if (mp.active === false) continue;
    active += 1;

    const voivodeship = cityToVoivodeship[fold(mp.districtName)];
    if (!voivodeship) {
      unmatched.add(mp.districtName);
      continue;
    }

    (byVoivodeship[voivodeship] ??= []).push({
      id: String(mp.id),
      name: mp.firstLastName,
      party: mp.club ?? null,
      district: mp.districtName ?? null,
      email: mp.email ?? null,
      photoUrl: `https://api.sejm.gov.pl/sejm/term10/MP/${mp.id}/photo`,
      sourceUrl: `https://api.sejm.gov.pl/sejm/term10/MP/${mp.id}`,
    });
  }

  for (const list of Object.values(byVoivodeship)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "pl"));
  }

  return {
    file: { byVoivodeship },
    report: {
      active,
      matched: Object.values(byVoivodeship).flat().length,
      unmatched: [...unmatched],
    },
  };
}

// --- 3. Senate ---------------------------------------------------------------

async function senators(cityToVoivodeship) {
  const html = await text(SENATE);
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  if (!tables[2]) throw new Error("Senate table not found");

  const grid = parseTable(tables[2]);
  const byVoivodeship = {};
  const unmatched = new Set();
  let matched = 0;

  for (const row of grid.slice(1)) {
    if (!row || row.length < 6) continue;

    const rawName = row[2]?.trim() ?? "";
    const name = rawName.includes("!") ? rawName.split("!").pop().trim() : rawName;
    const party = row[3]?.trim();
    const district = row[4]?.trim();
    const city = row[5]?.trim();
    const voivodeship = cityToVoivodeship[fold(city)];

    if (!name || !voivodeship) {
      if (city) unmatched.add(city);
      continue;
    }

    (byVoivodeship[voivodeship] ??= []).push({
      id: `${fold(voivodeship)}:${fold(name)}`,
      name,
      party: party || null,
      district: district ? `Okręg ${district}` : null,
      city,
    });
    matched += 1;
  }

  for (const list of Object.values(byVoivodeship)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "pl"));
  }

  return {
    file: { byVoivodeship },
    report: { matched, unmatched: [...unmatched].slice(0, 20) },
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
    if (row[0] === "Constituency") continue;

    const constituency = row[0]?.trim();
    const name = row[3]?.trim();
    const party = row[5]?.trim();
    const group = row[7]?.trim();
    if (!name || !party || !group) continue;

    members.push({ name, party, group, constituency });
    if (members.length === 53) break;
  }

  if (members.length !== 53) {
    throw new Error(`expected 53 Polish MEPs, parsed ${members.length}`);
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
  const president = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q36 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pl,en". }
}`);
  const pm = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q36 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pl,en". }
}`);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: qid(row.person.value) } : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 President, P6 Prime Minister)",
      president: person(president.results.bindings[0]),
      primeMinister: person(pm.results.bindings[0]),
    },
    report: { president: Boolean(president.results.bindings[0]) },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await mkdir(EU_DATA, { recursive: true });

const geo = await geography();
const dep = await deputies(geo.cityToVoivodeship);
const sen = await senators(geo.cityToVoivodeship);
const eu = await meps();
const exec = await executive();

const write = (dir, name, value) =>
  writeFile(join(dir, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write(DATA, "geography.json", {
  generatedAt: GENERATED_AT,
  source: "kody-pocztowe-geo (Poczta Polska / GUS TERYT)",
  postcodes: geo.postcodes,
});
await write(DATA, "deputies.json", {
  generatedAt: GENERATED_AT,
  source: "api.sejm.gov.pl (Sejm, 10th term)",
  ...dep.file,
});
await write(DATA, "senators.json", {
  generatedAt: GENERATED_AT,
  source: "pl.wikipedia.org — Senatorowie X kadencji",
  ...sen.file,
});
await write(DATA, "executive.json", exec.file);
await write(EU_DATA, "meps-pl.json", eu.file);

console.log("geography", geo.report);
console.log("deputies ", dep.report);
console.log("senators ", sen.report);
console.log("meps     ", eu.report);
console.log("executive", exec.report);

if (dep.report.matched < 440) {
  console.error(`FAIL: expected at least 440 active deputies, got ${dep.report.matched}`);
  process.exit(1);
}
if (sen.report.matched < 90) {
  console.error(`FAIL: expected at least 90 senators, got ${sen.report.matched}`);
  process.exit(1);
}
