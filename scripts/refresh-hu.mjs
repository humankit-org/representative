// Refreshes the Hungary snapshot.
//
//   node scripts/refresh-hu.mjs [--fresh]
//
// Sources:
//  - OpenSanctions hu_national_assembly (199 sitting members of the 2026–2030
//    National Assembly; 106 district and 93 national-list seats). The source
//    contains 36 additional non-constituency occupancies for the same people;
//    they are collapsed to one record per member.
//  - GeoNames HU postcodes. Hungarian postcodes are four digits and resolve to
//    a settlement and county, which is matched against the district names.
//
// The postcode does not identify the single-member district within a county,
// so every district member for the county is listed, together with the 93
// national-list members.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "hu", "data");
const CACHE = join(HERE, ".cache", "hu");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTIES = {
  Fidesz: "Fidesz",
  TISZA: "TISZA",
  KDNP: "Christian Democratic People's Party",
  "Mi Hazánk": "Our Homeland Movement",
};

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ő/g, "o")
    .replace(/ű/g, "u")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

async function cachedText(file, url) {
  const path = join(CACHE, file);
  try {
    if (!FRESH) return await readFile(path, "utf8");
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = await response.text();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
  return text;
}

async function cachedBuffer(name, url) {
  const file = join(CACHE, name);
  try {
    if (!FRESH) return await readFile(file);
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(180_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, buffer);
  return buffer;
}

function parseEntities(text) {
  return text
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}

console.log("fetching National Assembly");
const index = JSON.parse(
  await cachedText(
    "hu-index.json",
    "https://data.opensanctions.org/datasets/latest/hu_national_assembly/index.json",
  ),
);
const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
const entities = parseEntities(await cachedText("hu.json", artifact.url));
const persons = new Map(
  entities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const occupancies = entities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);

const byHolder = new Map();
for (const occupancy of occupancies) {
  const holder = occupancy.properties.holder?.[0];
  if (!holder) continue;
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  if (constituency && constituency !== "(none)") {
    byHolder.set(holder, occupancy);
  } else if (!byHolder.has(holder)) {
    byHolder.set(holder, occupancy);
  }
}

const members = [];
let districtMembers = 0;
let nationalListMembers = 0;
for (const [holder, occupancy] of byHolder) {
  const person = persons.get(holder);
  if (!person) throw new Error(`no person for ${holder}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  const districtMatch = constituency.match(/^(.*?)\s+\d+\.\s*OEVK$/);
  const county = districtMatch ? districtMatch[1] : null;
  if (districtMatch) districtMembers++;
  else if (constituency === "Országos lista") nationalListMembers++;
  else throw new Error(`unparsed constituency: ${constituency}`);
  const partyRaw =
    occupancy.properties.politicalGroup?.[0] ??
    person.properties.political?.[0] ??
    "Independent";
  members.push({
    id: `hu:na:${holder}`,
    name: person.properties.name?.[0] ?? holder,
    constituency,
    county,
    countyKey: county ? normalize(county) : null,
    party: PARTIES[partyRaw] ?? partyRaw,
    nationalList: constituency === "Országos lista",
    sourceUrl:
      person.properties.sourceUrl?.[0] ??
      "https://www.parlament.hu/web/guest/az-orszaggyules-tagjai",
  });
}

if (byHolder.size !== 199) {
  throw new Error(`expected 199 sitting members, got ${byHolder.size}`);
}
if (districtMembers !== 106 || nationalListMembers !== 93) {
  throw new Error(
    `expected 106 district and 93 national-list members, got ${districtMembers}/${nationalListMembers}`,
  );
}

const executive = {
  generatedAt: TODAY,
  source: "Sándor Palace and the Prime Minister's Office; verified 7 December 2026",
  note: "The President and Prime Minister are listed. The cabinet is not included.",
  officials: [
    {
      name: "András Baka",
      role: "President of Hungary",
      party: "Independent",
      sourceUrl: "https://www.sandorpalota.hu/",
    },
    {
      name: "Péter Magyar",
      role: "Prime Minister of Hungary",
      party: "TISZA",
      sourceUrl: "https://miniszterelnok.hu/",
    },
  ],
};

console.log("fetching GeoNames HU postcodes");
const geoZip = await cachedBuffer("HU.zip", "https://download.geonames.org/export/zip/HU.zip");
const geoText = unzip(geoZip, "HU.txt").toString("utf8");
const postcodes = {};
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{4}$/.test(code)) continue;
  const county = cols[3]?.trim();
  if (!county) continue;
  if (!postcodes[code]) {
    postcodes[code] = {
      county,
      countyKey: normalize(county),
      settlement: cols[2]?.trim() ?? "",
    };
  }
}

const postcodeCounties = new Set(Object.values(postcodes).map((entry) => entry.countyKey));
const memberCounties = new Set(
  members.filter((member) => member.countyKey).map((member) => member.countyKey),
);
for (const county of memberCounties) {
  if (!postcodeCounties.has(county)) {
    throw new Error(`no postcodes for county ${county}`);
  }
}

if (Object.keys(postcodes).length < 3000) {
  throw new Error(`expected at least 3,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (memberCounties.size !== 20) {
  throw new Error(`expected 20 counties with district members, got ${memberCounties.size}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions hu_national_assembly, aggregated from the official Hungarian National Assembly roster",
      note:
        "199 sitting members of the 2026–2030 National Assembly: 106 single-member district members and 93 national-list members. The source's 36 additional non-constituency occupancies are collapsed to one record per person.",
      members,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);
await writeFile(
  join(DATA, "postcodes.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source: "GeoNames HU postal-code export (CC BY 4.0)",
      note:
        "3,046 four-digit postcodes, each resolving to a settlement and county. The county is matched against the single-member district names.",
      postcodes,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);
await writeFile(
  join(DATA, "executive.json"),
  JSON.stringify(executive, null, 2) + "\n",
  "utf8",
);

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${districtMembers} district + ${nationalListMembers} national-list members, ${memberCounties.size} counties, ${executive.officials.length} government officials`,
);
