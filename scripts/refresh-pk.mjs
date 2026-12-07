// Refreshes the Pakistan snapshot.
//
//   node scripts/refresh-pk.mjs [--fresh]
//
// Sources:
//  - OpenSanctions pk_na_members (333 current National Assembly members) and
//    pk_senate_members (95 current senators), aggregated from the official
//    Parliament rosters.
//  - GeoNames PK postcodes, aggregated by province.
//
// A postcode resolves to its province; every National Assembly and Senate
// member returned for the province is listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "pk", "data");
const CACHE = join(HERE, ".cache", "pk");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const PROVINCE_MAP = {
  punjab: "Punjab",
  sindh: "Sindh",
  "khyber pakhtunkhwa": "Khyber Pakhtunkhwa",
  "khyber pukhtunkhwa": "Khyber Pakhtunkhwa",
  balochistan: "Balochistan",
  "islamabad capital territory": "Islamabad Capital Territory",
  islamabad: "Islamabad Capital Territory",
  "federal capital": "Islamabad Capital Territory",
  federal: "Islamabad Capital Territory",
  "gilgit-baltistan": "Gilgit-Baltistan",
  "azad kashmir": "Azad Kashmir",
};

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

async function loadDataset(name) {
  const index = JSON.parse(
    await cachedText(
      `${name}-index.json`,
      `https://data.opensanctions.org/datasets/latest/${name}/index.json`,
    ),
  );
  const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
  return parseEntities(await cachedText(`${name}.json`, artifact.url));
}

console.log("fetching National Assembly");
const naEntities = await loadDataset("pk_na_members");
const naPersons = new Map(
  naEntities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const naOccupancies = naEntities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);

const members = [];
for (const occupancy of naOccupancies) {
  const person = naPersons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  const provinceRaw = constituency.includes(",")
    ? constituency.slice(constituency.lastIndexOf(",") + 1).trim()
    : constituency.trim();
  const province = provinceRaw
    ? PROVINCE_MAP[normalize(provinceRaw)] ?? provinceRaw
    : null;
  members.push({
    id: `pk:na:${occupancy.properties.holder[0]}`,
    name: person.properties.name?.[0] ?? occupancy.properties.holder[0],
    chamber: "national-assembly",
    constituency,
    province,
    provinceKey: province ? normalize(province) : null,
    party: person.properties.political?.[0] ?? "Independent",
    sourceUrl:
      person.properties.sourceUrl?.[0] ?? "https://na.gov.pk/",
  });
}

console.log("fetching Senate");
const senateEntities = await loadDataset("pk_senate_members");
const senatePersons = new Map(
  senateEntities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const senateOccupancies = senateEntities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
for (const occupancy of senateOccupancies) {
  const person = senatePersons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const raw = occupancy.properties.constituency?.[0] ?? "";
  const province = PROVINCE_MAP[normalize(raw)] ?? raw;
  members.push({
    id: `pk:senate:${occupancy.properties.holder[0]}`,
    name: person.properties.name?.[0] ?? occupancy.properties.holder[0],
    chamber: "senate",
    constituency: raw,
    province,
    provinceKey: normalize(province),
    party: person.properties.political?.[0] ?? "Independent",
    sourceUrl:
      person.properties.sourceUrl?.[0] ?? "https://www.senate.gov.pk/",
  });
}

if (members.filter((member) => member.chamber === "national-assembly").length !== 333) {
  throw new Error("expected 333 National Assembly members");
}
if (members.filter((member) => member.chamber === "senate").length !== 95) {
  throw new Error("expected 95 senators");
}

const executive = {
  generatedAt: TODAY,
  source: "President's Secretariat and the Prime Minister's Office; verified 7 December 2026",
  note: "The President and Prime Minister are listed. The cabinet is not included.",
  officials: [
    {
      name: "Asif Ali Zardari",
      role: "President of Pakistan",
      party: "Pakistan People's Party",
      sourceUrl: "https://www.president.gov.pk/",
    },
    {
      name: "Shehbaz Sharif",
      role: "Prime Minister of Pakistan",
      party: "Pakistan Muslim League (N)",
      sourceUrl: "https://www.pmo.gov.pk/",
    },
  ],
};

console.log("fetching GeoNames PK postcodes");
const geoZip = await cachedBuffer("PK.zip", "https://download.geonames.org/export/zip/PK.zip");
const geoText = unzip(geoZip, "PK.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  const rawProvince = cols[3]?.trim();
  if (!/^\d{5}$/.test(code) || !rawProvince) continue;
  const province = PROVINCE_MAP[normalize(rawProvince)] ?? rawProvince;
  const place = {
    locality: cols[2]?.trim() ?? "",
    district: cols[5]?.trim() ?? "",
    province,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const first = places[0];
  postcodes[code] = {
    locality: first.locality || first.district || first.province,
    province: first.province,
  };
}

if (Object.keys(postcodes).length < 2500) {
  throw new Error(`expected >2,500 postcodes, got ${Object.keys(postcodes).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions pk_na_members and pk_senate_members, aggregated from the official Parliament rosters",
      note:
        "333 sitting National Assembly members and 95 sitting senators. The National Assembly has 336 seats and the Senate 96; vacant seats are omitted.",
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
      source: "GeoNames PK postal-code export (CC BY 4.0), aggregated by postcode",
      note:
        "A postcode resolves to its province. Every National Assembly and Senate member returned for the province is listed.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.length} members, ${executive.officials.length} government officials`,
);
