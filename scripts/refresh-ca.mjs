// Regenerates the checked-in Canada data.
//
//   node scripts/refresh-ca.mjs
//   node scripts/refresh-party-logos.mjs   (party logos)
//
// The postal-code lookup itself is live in the Represent API (Open North).
// This script only snapshots the stable pieces: the executive and the current
// 127-seat Quebec National Assembly with its 2026 electoral map.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "ca", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const QUEBEC_MAP =
  "https://donnees.electionsquebec.qc.ca/autres/provincial/circonscriptions_electorales_sans_eau_2026.json";
const QUEBEC_LIST =
  "https://donnees.electionsquebec.qc.ca/autres/provincial/liste_circonscriptions2026.csv";
const QUEBEC_LEGISLATURE =
  "https://en.wikipedia.org/wiki/44th_Quebec_Legislature";

async function text(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)", ...headers },
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.text();
}

async function textWindows1252(url) {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return new TextDecoder("windows-1252").decode(await res.arrayBuffer());
}

async function json(url) {
  return JSON.parse(await text(url, { accept: "application/json" }));
}

async function sparql(query) {
  const res = await fetch(
    "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
    {
      headers: { accept: "application/sparql-results+json", "user-agent": "representative/0.1" },
      signal: AbortSignal.timeout(120_000),
    },
  );
  if (!res.ok) throw new Error(`${res.status} from Wikidata`);
  return (await res.json()).results?.bindings ?? [];
}

function cleanCell(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\[\s*[a-z0-9]+\s*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(value) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slug(value) {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// --- executive ---------------------------------------------------------------

async function executive() {
  const rows = await sparql(`SELECT ?role ?person ?personLabel ?partyLabel WHERE {
    VALUES (?role ?office ?prop) {
      ("king" wd:Q16 wdt:P35)
      ("governor" wd:Q390776 wdt:P1308)
      ("prime" wd:Q16 wdt:P6)
    }
    ?office ?prop ?person .
    OPTIONAL { ?person wdt:P102 ?party . }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`);

  const build = async (role, title) => {
    const row = rows.find((entry) => entry.role?.value === role);
    if (!row) throw new Error(`missing ${role}`);
    const qid = row.person.value.split("/").pop();
    const name = row.personLabel.value;
    const summary = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { "user-agent": "representative/0.1" } },
    );
    const photo = summary.ok ? (await summary.json()).thumbnail?.source ?? null : null;
    return {
      name,
      wikidataId: qid,
      party:
        role === "prime"
          ? (row.partyLabel?.value ?? "Liberal Party of Canada").replace(/\s+Party$/, "")
          : null,
      photoUrl: photo,
      sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`,
    };
  };

  const king = await build("king", "Charles III");
  const governorGeneral = await build("governor", "Louise Arbour");
  const primeMinister = await build("prime", "Mark Carney");
  if (primeMinister.party === "Liberal Party of Canada") primeMinister.party = "Liberal";

  return {
    generatedAt: GENERATED_AT,
    source: "Wikidata (P35 monarch, P1308 governor general, P6 prime minister)",
    king,
    governorGeneral,
    primeMinister,
  };
}

// --- Quebec 44th Legislature -------------------------------------------------

async function quebec() {
  const [mapText, listText, page] = await Promise.all([
    text(QUEBEC_MAP, { accept: "application/json" }),
    textWindows1252(QUEBEC_LIST),
    text(QUEBEC_LEGISLATURE, { accept: "text/html" }),
  ]);

  const map = JSON.parse(mapText);
  if (map.features?.length !== 127) {
    throw new Error(`expected 127 Quebec ridings, got ${map.features?.length}`);
  }

  const nameByCode = new Map(
    map.features.map((feature) => [String(feature.properties.CO_CEP), feature.properties.NM_CEP]),
  );

  const ridingByCode = new Map();
  const codeByName = new Map();
  for (const line of listText.split(/\r?\n/)) {
    if (!line || /^CIRCONSCRIPTION/i.test(line)) continue;
    const [districtRaw, code] = line.split(";");
    const district = (districtRaw ?? "").replace(/[\u0080-\u009F]/g, "-").trim();
    if (!district || !code) continue;
    ridingByCode.set(code, district);
    codeByName.set(normalize(district), code);
  }

  const tables = [...page.matchAll(/<table[\s\S]*?<\/table>/g)].map((match) => match[0]);
  const table = tables[1];
  if (!table) throw new Error("44th Quebec Legislature table not found");

  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<(td|th)[^>]*>([\s\S]*?)<\/\1>/g)].map((cell) => cell[2]),
  );
  const header = rows[0].map(cleanCell);
  const nameIndex = header.indexOf("Name");
  const partyIndex = header.indexOf("Party");
  const ridingIndex = header.indexOf("Riding");
  if (nameIndex < 0 || partyIndex < 0 || ridingIndex < 0) {
    throw new Error("unexpected Quebec legislature table");
  }

  const mnas = [];
  const unmatched = [];
  const vacancies = [];
  for (const cells of rows.slice(1)) {
    const rawName = cleanCell(cells[nameIndex] ?? "");
    const party = cleanCell(cells[partyIndex] ?? "");
    const district = cleanCell(cells[ridingIndex] ?? "");
    if (!rawName || !district) continue;
    // A dagger marks a member who died in office; the seat has no current holder.
    if (rawName.includes("†")) {
      vacancies.push(district);
      continue;
    }

    const name = rawName.replace(/\s*†\s*/g, "").trim();
    const code = codeByName.get(normalize(district));
    if (!code) {
      unmatched.push(district);
      continue;
    }

    const href = (cells[nameIndex] ?? "").match(/href="([^"]+)"/)?.[1];
    const canonicalParty =
      party === "Liberal"
        ? "Quebec Liberal Party"
        : party === "Conservative"
          ? "Conservative Party of Quebec"
          : party;

    mnas.push({
      code,
      district: nameByCode.get(code) ?? ridingByCode.get(code) ?? district,
      name,
      party: canonicalParty,
      sourceUrl: href
        ? href.startsWith("http")
          ? href
          : `https://en.wikipedia.org${href.startsWith("/") ? "" : "/"}${href.replace(/^\.\//, "")}`
        : QUEBEC_LEGISLATURE,
    });
  }

  if (unmatched.length) {
    throw new Error(`unmatched Quebec ridings: ${unmatched.join(", ")}`);
  }
  if (mnas.length + vacancies.length !== 127) {
    throw new Error(
      `expected 127 Quebec seats, parsed ${mnas.length} members and ${vacancies.length} vacancies`,
    );
  }

  mnas.sort((a, b) => a.district.localeCompare(b.district, "fr"));

  return {
    mnas: {
      generatedAt: GENERATED_AT,
      source: "Wikipedia — 44th Quebec Legislature; Élections Québec 2026 map",
      mnas,
      vacancies,
    },
    map,
    report: { ridings: map.features.length, mnas: mnas.length, vacancies: vacancies.length },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });

const exec = await executive();
const qc = await quebec();

const write = (name, value) =>
  writeFile(join(DATA, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write("executive.json", exec);
await write("quebec-mnas.json", qc.mnas);
await writeFile(join(DATA, "quebec-ridings.json"), JSON.stringify(qc.map), "utf8");

console.log({
  executive: {
    king: exec.king.name,
    governorGeneral: exec.governorGeneral.name,
    primeMinister: exec.primeMinister.name,
  },
  quebec: qc.report,
});
