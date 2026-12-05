// Regenerates the checked-in Germany snapshots.
//
//   node scripts/refresh-de.mjs
//
// Sources:
//   OpenWahlkreisMap  PLZ -> Bundestag / Landtag constituency (MIT, ODbL data)
//   abgeordnetenwatch CC0 API for Bundestag, Landtage and the EU delegation
//   Wikidata          state premiers, Chancellor, Federal President

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "de", "data");
const EU_DATA = join(HERE, "..", "src", "countries", "eu", "data");
const CACHE = join(HERE, ".cache", "de");
const FRESH = process.argv.includes("--fresh");
const CACHE_TTL = 60 * 60 * 1000;
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const API = "https://api.abgeordnetenwatch.de/api/v2";
const WKM =
  "https://raw.githubusercontent.com/maximilion-ai/OpenWahlkreisMap/main/data";
const DAGI_BUNDESTAG = `${WKM}/bundestag/plz-wahlkreis.json`;
const DAGI_LANDTAG = `${WKM}/landtag`;

const BUNDESTAG_PERIOD = 161; // Bundestag 2025 - 2029
const EU_PERIOD = 155; // EU-Parlament 2024 - 2029

const STATES = [
  "Baden-Württemberg",
  "Bayern",
  "Berlin",
  "Brandenburg",
  "Bremen",
  "Hamburg",
  "Hessen",
  "Mecklenburg-Vorpommern",
  "Niedersachsen",
  "Nordrhein-Westfalen",
  "Rheinland-Pfalz",
  "Saarland",
  "Sachsen",
  "Sachsen-Anhalt",
  "Schleswig-Holstein",
  "Thüringen",
];

// Directory names in OpenWahlkreisMap, keyed to our canonical state names.
const STATE_DIRS = {
  "baden-wuerttemberg": "Baden-Württemberg",
  bayern: "Bayern",
  berlin: "Berlin",
  brandenburg: "Brandenburg",
  bremen: "Bremen",
  hamburg: "Hamburg",
  hessen: "Hessen",
  "mecklenburg-vorpommern": "Mecklenburg-Vorpommern",
  niedersachsen: "Niedersachsen",
  nrw: "Nordrhein-Westfalen",
  "rheinland-pfalz": "Rheinland-Pfalz",
  saarland: "Saarland",
  sachsen: "Sachsen",
  "sachsen-anhalt": "Sachsen-Anhalt",
  "schleswig-holstein": "Schleswig-Holstein",
  thueringen: "Thüringen",
};

function fold(value) {
  return value
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");
}

const STATES_BY_LENGTH = [...STATES].sort((a, b) => b.length - a.length);

function matchState(label) {
  if (!label) return null;
  const folded = fold(label);
  return STATES_BY_LENGTH.find((state) => folded.includes(fold(state))) ?? null;
}

let lastCall = 0;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const cachePath = (url) => join(CACHE, createHash("sha1").update(url).digest("hex") + ".json");

async function readCache(url) {
  if (FRESH) return null;
  try {
    const cached = JSON.parse(await readFile(cachePath(url), "utf8"));
    if (Date.now() - cached.fetchedAt < CACHE_TTL) return cached.value;
  } catch {
    // no cache
  }
  return null;
}

async function writeCache(url, value) {
  await mkdir(CACHE, { recursive: true });
  await writeFile(cachePath(url), JSON.stringify({ fetchedAt: Date.now(), value }), "utf8");
}

async function json(url, tries = 4) {
  if (url.includes("abgeordnetenwatch.de")) {
    const cached = await readCache(url);
    if (cached) return cached;
  }

  for (let attempt = 1; attempt <= tries; attempt += 1) {
    // abgeordnetenwatch rate-limits bursts; keep requests ~2.5s apart.
    if (url.includes("abgeordnetenwatch.de")) {
      const wait = 2500 - (Date.now() - lastCall);
      if (wait > 0) await sleep(wait);
      lastCall = Date.now();
    }

    try {
      const res = await fetch(url, {
        headers: {
          accept: "application/json",
          "user-agent": "representative/0.1 (data refresh)",
        },
        signal: AbortSignal.timeout(60_000),
      });

      if (res.status === 429) {
        if (attempt === tries) throw new Error(`429 from ${url}`);
        await sleep(30_000 * attempt);
        continue;
      }

      if (!res.ok) throw new Error(`${res.status} from ${url}`);

      const value = await res.json();
      if (url.includes("abgeordnetenwatch.de")) await writeCache(url, value);
      return value;
    } catch (error) {
      if (attempt === tries) throw error;
      await sleep(500 * attempt);
    }
  }
}

const PAGE = 100;

// abgeordnetenwatch paginates with range_start as the offset and range_end as
// the number of rows to return.
async function fetchAll(path, params = "") {
  const out = [];
  for (let start = 0; start < 5000; start += PAGE) {
    const url = `${API}/${path}?${params}${params ? "&" : ""}range_start=${start}&range_end=${PAGE}`;
    const page = await json(url);
    out.push(...page.data);
    const total = page.meta?.result?.total ?? out.length;
    if (out.length >= total || page.data.length === 0) break;
  }
  return out;
}

const stripParens = (value) => (value ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim();

// --- 1. Geography -------------------------------------------------------------

async function geography() {
  const bundestag = await json(DAGI_BUNDESTAG);
  const postcodes = {};

  for (const [plz, entry] of Object.entries(bundestag.data)) {
    const primary = entry.wahlkreise.find((w) => w.nr === entry.primary) ?? entry.wahlkreise[0];
    postcodes[plz] = {
      bundestag: {
        primary: entry.primary,
        name: primary?.name ?? null,
        matches: entry.wahlkreise.map((w) => ({
          nr: w.nr,
          name: w.name,
          overlap: Math.round(w.overlap * 1000) / 1000,
        })),
      },
      landtag: null,
    };
  }

  let landtagStates = 0;
  for (const [dir, state] of Object.entries(STATE_DIRS)) {
    const file = await json(`${DAGI_LANDTAG}/${dir}/plz-wahlkreis.json`);
    landtagStates += 1;
    for (const [plz, entry] of Object.entries(file.data)) {
      if (!postcodes[plz] || postcodes[plz].landtag) continue;
      const primary = entry.wahlkreise.find((w) => w.nr === entry.primary) ?? entry.wahlkreise[0];
      postcodes[plz].landtag = {
        state,
        primary: entry.primary,
        name: primary?.name ?? null,
        matches: entry.wahlkreise.map((w) => ({
          nr: w.nr,
          name: w.name,
          overlap: Math.round(w.overlap * 1000) / 1000,
        })),
      };
    }
  }

  const withLandtag = Object.values(postcodes).filter((p) => p.landtag).length;
  const states = new Set(
    Object.values(postcodes)
      .map((p) => p.landtag?.state)
      .filter(Boolean),
  );

  // Constituencies do not cross state borders, and direct winners have no
  // electoral list, so derive constituency -> state from the postcode join.
  const counts = new Map();
  for (const entry of Object.values(postcodes)) {
    if (!entry.landtag?.state) continue;
    const nr = entry.bundestag.primary;
    const tally = counts.get(nr) ?? new Map();
    tally.set(entry.landtag.state, (tally.get(entry.landtag.state) ?? 0) + 1);
    counts.set(nr, tally);
  }
  const stateByConstituency = {};
  for (const [nr, tally] of counts) {
    const [state] = [...tally].sort((a, b) => b[1] - a[1])[0];
    stateByConstituency[nr] = state;
  }

  return {
    file: {
      generatedAt: GENERATED_AT,
      source:
        "OpenWahlkreisMap (Bundeswahlleiterin + yetzt/postleitzahlen, ODbL); MIT",
      meta: {
        bundestagElection: bundestag.meta?.election ?? null,
        constituencies: bundestag.meta?.constituencies ?? null,
        landtagStates,
      },
      postcodes,
    },
    stateByConstituency,
    report: {
      postcodes: Object.keys(postcodes).length,
      withLandtag,
      statesCovered: states.size,
      constituenciesMapped: Object.keys(stateByConstituency).length,
    },
  };
}

// --- 2. Mandates --------------------------------------------------------------

function parseMandate(mandate, fallbackState) {
  const electoral = mandate.electoral_data ?? {};
  const constituencyLabel = electoral.constituency?.label ?? "";
  const match = constituencyLabel.match(/^(\d+)\s*[-–]\s*(.+?)\s*\(/);
  const listLabel = electoral.electoral_list?.label ?? "";
  const listState =
    listLabel.match(/^Landesliste\s+(.+?)\s*\(/)?.[1] ??
    (listLabel.startsWith("Bundesliste") ? "Bundesliste" : null);

  return {
    id: String(mandate.politician?.id ?? mandate.id),
    mandateId: String(mandate.id),
    name: mandate.politician?.label ?? mandate.label,
    party: stripParens(mandate.fraction_membership?.[0]?.fraction?.label) || null,
    state: matchState(listState) ?? fallbackState ?? null,
    constituencyNr: match ? Number(match[1]) : null,
    constituencyName: match ? match[2].trim() : null,
    won: electoral.mandate_won ?? null,
    startDate: mandate.start_date ?? null,
    sourceUrl: mandate.politician?.abgeordnetenwatch_url
      ? mandate.politician.abgeordnetenwatch_url.replace(
          "api.abgeordnetenwatch.de",
          "www.abgeordnetenwatch.de",
        )
      : null,
  };
}

async function bundestag(stateByConstituency) {
  const raw = await fetchAll(
    "candidacies-mandates",
    `parliament_period=${BUNDESTAG_PERIOD}&type=mandate`,
  );
  const members = raw.map((mandate) => {
    const member = parseMandate(mandate);
    if (!member.state && member.constituencyNr != null) {
      member.state = stateByConstituency[member.constituencyNr] ?? null;
    }
    return member;
  });
  const direct = members.filter((m) => m.won === "constituency");

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "abgeordnetenwatch.de API v2 (CC0)",
      period: "Bundestag 2025 - 2029",
      members: members.sort((a, b) => a.name.localeCompare(b.name, "de")),
    },
    report: {
      mandates: members.length,
      direct: direct.length,
      byMandateType: members.reduce((acc, m) => {
        acc[m.won ?? "unknown"] = (acc[m.won ?? "unknown"] ?? 0) + 1;
        return acc;
      }, {}),
      withoutState: members.filter((m) => !m.state).length,
      withoutStateSample: members.filter((m) => !m.state).slice(0, 3).map((m) => m.name),
    },
  };
}

async function landtage() {
  const parliaments = await fetchAll("parliaments");
  const members = [];
  const perState = {};

  for (const parliament of parliaments) {
    if (parliament.id === 5 || parliament.id === 1) continue; // Bundestag, EU
    const period = parliament.current_project;
    if (!period?.id) continue;

    const state = matchState(parliament.label);
    const mandates = await fetchAll(
      "candidacies-mandates",
      `parliament_period=${period.id}&type=mandate`,
    );
    perState[state ?? parliament.label] = mandates.length;
    for (const mandate of mandates) {
      members.push(parseMandate(mandate, state));
    }
  }

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "abgeordnetenwatch.de API v2 (CC0)",
      members: members.sort((a, b) => a.name.localeCompare(b.name, "de")),
    },
    report: { mandates: members.length, perState },
  };
}

async function meps() {
  const raw = await fetchAll(
    "candidacies-mandates",
    `parliament_period=${EU_PERIOD}&type=mandate`,
  );

  const members = [];
  for (const mandate of raw) {
    const id = mandate.politician?.id;
    let national = null;

    // The mandate only carries the EP group. The national party lives on the
    // politician record, so fetch it — 96 requests, cached for an hour.
    if (id) {
      const politician = await json(`${API}/politicians/${id}`);
      national = politician.data?.party?.label ?? null;
    }

    const group = stripParens(mandate.fraction_membership?.[0]?.fraction?.label);

    members.push({
      id: String(id ?? mandate.id),
      name: mandate.politician?.label ?? mandate.label,
      party: [national, group].filter(Boolean).join(" · ") || null,
      sourceUrl: mandate.politician?.abgeordnetenwatch_url
        ? mandate.politician.abgeordnetenwatch_url.replace(
            "api.abgeordnetenwatch.de",
            "www.abgeordnetenwatch.de",
          )
        : null,
    });
  }

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "abgeordnetenwatch.de API v2 (CC0)",
      period: "EU-Parlament 2024 - 2029",
      note: "abgeordnetenwatch lists the German delegation only (96 seats); party is national party · EP group",
      meps: members.sort((a, b) => a.name.localeCompare(b.name, "de")),
    },
    report: { meps: members.length },
  };
}

// --- 3. Executive -------------------------------------------------------------

async function sparql(query) {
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

function qid(uri) {
  return uri.split("/").pop();
}

async function executive() {
  const chancellors = await sparql(`
SELECT ?person ?personLabel WHERE {
  wd:Q183 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en". }
}`);

  const presidents = await sparql(`
SELECT ?person ?personLabel WHERE {
  wd:Q183 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en". }
}`);

  const premiers = await sparql(`
SELECT ?state ?stateLabel ?person ?personLabel WHERE {
  ?state wdt:P31 wd:Q1221156 .
  ?state wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "de,en". }
}`);

  const chancellor = chancellors.results.bindings[0];
  const president = presidents.results.bindings[0];

  const byState = {};
  for (const row of premiers.results.bindings) {
    const state = matchState(row.stateLabel.value);
    if (!state || byState[state]) continue;
    byState[state] = {
      name: row.personLabel.value,
      wikidataId: qid(row.person.value),
    };
  }

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P6 chancellor, P35 president, P6 state premiers)",
      chancellor: chancellor
        ? { name: chancellor.personLabel.value, wikidataId: qid(chancellor.person.value) }
        : null,
      president: president
        ? { name: president.personLabel.value, wikidataId: qid(president.person.value) }
        : null,
      premiers: byState,
    },
    report: { premiers: Object.keys(byState).length },
  };
}

// --- run ----------------------------------------------------------------------

await mkdir(DATA, { recursive: true });

const geo = await geography();
const bt = await bundestag(geo.stateByConstituency);
const lt = await landtage();
const eu = await meps();
const exec = await executive();

const write = (name, value) =>
  writeFile(join(DATA, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write("geography.json", geo.file);
await write("bundestag.json", bt.file);
await write("landtag.json", lt.file);
await write("executive.json", exec.file);
await mkdir(EU_DATA, { recursive: true });
await writeFile(
  join(EU_DATA, "meps-de.json"),
  JSON.stringify(eu.file, null, 2) + "\n",
  "utf8",
);

console.log("geography  ", geo.report);
console.log("bundestag  ", bt.report);
console.log("landtag    ", lt.report);
console.log("meps       ", eu.report);
console.log("executive  ", exec.report);

if (geo.report.statesCovered !== 16) {
  console.error("FAIL: expected landtag coverage for all 16 states");
  process.exit(1);
}
if (eu.report.meps !== 96) {
  console.error(`FAIL: expected 96 German MEPs, got ${eu.report.meps}`);
  process.exit(1);
}
if (exec.report.premiers !== 16) {
  console.error(`FAIL: expected 16 state premiers, got ${exec.report.premiers}`);
  process.exit(1);
}
