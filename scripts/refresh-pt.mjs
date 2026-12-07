// Refreshes the Portugal snapshot.
//
//   node scripts/refresh-pt.mjs [--fresh]
//
// Sources:
//  - OpenSanctions pt_parliament (230 sitting Assembly members, from the
//    official Assembly roster).
//  - GeoNames PT postcodes. Portuguese postcodes are seven digits; the first
//    four identify the municipality/district, so the district-level mapping is
//    stored by four-digit prefix.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "pt", "data");
const CACHE = join(HERE, ".cache", "pt");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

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

console.log("fetching Assembly");
const entities = (await cachedText(
  "parliament.json",
  "https://data.opensanctions.org/artifacts/pt_parliament/20261207150844-eqt/entities.ftm.json",
))
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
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
  const existing = byHolder.get(holder);
  if (!existing || occupancy.properties.summary?.[0] === "Efetivo") {
    byHolder.set(holder, occupancy);
  }
}
if (byHolder.size !== 230) {
  throw new Error(`expected 230 sitting members, got ${byHolder.size}`);
}

const members = [...byHolder.entries()].map(([holder, occupancy]) => {
  const person = persons.get(holder);
  if (!person) throw new Error(`no person for ${holder}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  return {
    id: `pt:par:${holder}`,
    name: person.properties.name?.[0] ?? holder,
    constituency,
    constituencyKey: constituency.toLowerCase(),
    party: person.properties.political?.[0] ?? "Independent",
    sourceUrl:
      person.properties.sourceUrl?.[0] ?? "https://www.parlamento.pt/",
  };
});

const executive = {
  generatedAt: TODAY,
  source: "Presidência da República and the Prime Minister's office; verified 7 December 2026",
  note: "The President and Prime Minister are listed. The cabinet is not included.",
  officials: [
    {
      name: "António José Seguro",
      role: "President of Portugal",
      party: "Socialist Party",
      sourceUrl: "https://www.presidencia.pt/",
    },
    {
      name: "Luís Montenegro",
      role: "Prime Minister of Portugal",
      party: "Social Democratic Party",
      sourceUrl: "https://www.portugal.gov.pt/",
    },
  ],
};

console.log("fetching GeoNames PT postcodes");
const geoZip = await cachedBuffer("PT.zip", "https://download.geonames.org/export/zip/PT.zip");
const geoText = unzip(geoZip, "PT.txt").toString("utf8");
const byPrefix = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const raw = cols[1];
  const match = raw?.match(/^(\d{4})-\d{3}$/);
  if (!match) continue;
  const district = cols[3]?.trim();
  if (!district) continue;
  const prefix = match[1];
  if (!byPrefix.has(prefix)) {
    byPrefix.set(prefix, { district, localities: [] });
  }
  const entry = byPrefix.get(prefix);
  const locality = cols[2]?.trim();
  if (locality && !entry.localities.includes(locality)) entry.localities.push(locality);
}

const postcodes = {};
for (const [prefix, entry] of [...byPrefix.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  postcodes[prefix] = {
    district: entry.district,
    localities: entry.localities.slice(0, 5),
  };
}

if (Object.keys(postcodes).length < 700) {
  throw new Error(`expected >700 postcode prefixes, got ${Object.keys(postcodes).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions pt_parliament, aggregated from the Assembly of the Republic roster",
      note:
        "230 sitting members. Members are elected by district and by the two autonomous regions; the 13 duplicate occupancy records were collapsed to one per member.",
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
      source: "GeoNames PT postal-code export (CC BY 4.0), aggregated by four-digit prefix",
      note:
        "Portuguese postcodes are seven digits. The first four identify the municipality; the district-level mapping is stored by four-digit prefix.",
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
  `wrote ${Object.keys(postcodes).length} postcode prefixes, ${members.length} Assembly members, ${executive.officials.length} government officials`,
);
