// Refreshes the Singapore snapshot.
//
//   node scripts/refresh-sg.mjs [--fresh]
//
// Sources:
//  - OpenSanctions sg_parliament (107 current MPs: 96 elected, 2 NCMP, 9 NMP),
//    aggregated from Parliament's current-MP list.
//  - ELD Electoral Boundary 2025 GeoJSON via data.gov.sg (Open Data Licence).
//  - GeoNames SG postcode centroids.
//
// Every six-digit postcode is assigned to a constituency by point-in-polygon
// against the 33 ELD divisions. The 2025 boundary set is the current one.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "sg", "data");
const CACHE = join(HERE, ".cache", "sg");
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
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(180_000) });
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

function normalizeConstituency(value) {
  return value
    .replace(/\s+(GRC|SMC)$/i, "")
    .trim()
    .toLowerCase();
}

function titleCase(value) {
  return value
    .toLowerCase()
    .split(/([ -])/)
    .map((part) =>
      part === "-" || part === " " ? part : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join("");
}

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInFeature(x, y, geometry) {
  const polygons =
    geometry.type === "MultiPolygon"
      ? geometry.coordinates
      : geometry.type === "Polygon"
        ? [geometry.coordinates]
        : [];
  for (const polygon of polygons) {
    const outer = polygon[0];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of outer) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (x < minX || x > maxX || y < minY || y > maxY) continue;
    if (pointInRing(x, y, outer)) return true;
  }
  return false;
}

console.log("fetching MPs");
const index = JSON.parse(
  await cachedText(
    "index.json",
    "https://data.opensanctions.org/datasets/latest/sg_parliament/index.json",
  ),
);
const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
const entities = (await cachedText("entities.json", artifact.url))
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const persons = new Map(
  entities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const occupancies = entities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
if (occupancies.length !== 107) {
  throw new Error(`expected 107 current MPs, got ${occupancies.length}`);
}

const members = [];
for (const occupancy of occupancies) {
  const person = persons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const names = person.properties.name ?? [];
  const rawConstituency = occupancy.properties.constituency?.[0] ?? "";
  const isNmp = /nominated/i.test(rawConstituency);
  const isNcmp = /non-constituency/i.test(rawConstituency);
  members.push({
    id: `sg:parl:${occupancy.properties.holder[0]}`,
    name: names.find((value) => /^[A-Za-z]/.test(value)) ?? names[0],
    kind: isNmp ? "nmp" : isNcmp ? "ncmp" : "elected",
    constituency: isNmp || isNcmp ? null : normalizeConstituency(rawConstituency),
    constituencyLabel: isNmp || isNcmp ? null : rawConstituency,
    party: person.properties.political?.[0] ?? (isNmp ? "Nominated Member" : "Non-partisan"),
    sourceUrl:
      person.properties.sourceUrl?.find((url) => url.includes("parliament.gov.sg")) ??
      "https://www.parliament.gov.sg/mps/list-of-current-mps",
  });
}

const elected = members.filter((member) => member.kind === "elected");
const ncmp = members.filter((member) => member.kind === "ncmp");
const nmp = members.filter((member) => member.kind === "nmp");
if (elected.length !== 96) throw new Error(`expected 96 elected MPs, got ${elected.length}`);
if (ncmp.length !== 2) throw new Error(`expected 2 NCMPs, got ${ncmp.length}`);
if (nmp.length !== 9) throw new Error(`expected 9 NMPs, got ${nmp.length}`);

console.log("fetching electoral boundaries");
const download = JSON.parse(
  await cachedText(
    "boundary-download.json",
    "https://api-open.data.gov.sg/v1/public/api/datasets/d_7ddf956dfc1c59080bf95bba1c58a5d2/poll-download",
  ),
);
const boundaries = JSON.parse(await cachedText("electoral.geojson", download.data.url));
if (boundaries.features.length !== 33) {
  throw new Error(`expected 33 electoral divisions, got ${boundaries.features.length}`);
}
const features = boundaries.features.map((feature) => ({
  name: feature.properties.ED_DESC_FU,
  normalized: normalizeConstituency(feature.properties.ED_DESC_FU),
  label: titleCase(feature.properties.ED_DESC_FU.replace(/\s+(GRC|SMC)$/i, "")) +
    (/\sGRC$/i.test(feature.properties.ED_DESC_FU) ? " GRC" : " SMC"),
  geometry: feature.geometry,
}));
for (const member of elected) {
  if (!features.some((feature) => feature.normalized === member.constituency)) {
    throw new Error(`no boundary for ${member.constituencyLabel}`);
  }
}

console.log("fetching postcodes");
const geoZip = await cachedBuffer("SG.zip", "https://download.geonames.org/export/zip/SG.zip");
const geoText = unzip(geoZip, "SG.txt").toString("utf8");
const points = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{6}$/.test(code)) continue;
  const lat = Number(cols[9]);
  const lon = Number(cols[10]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  if (!points.has(code)) {
    points.set(code, { locality: cols[2]?.trim() ?? "", lat, lon });
  }
}

const postcodes = {};
for (const [code, point] of points) {
  const feature = features.find((candidate) =>
    pointInFeature(point.lon, point.lat, candidate.geometry),
  );
  if (!feature) continue;
  postcodes[code] = feature.normalized;
}
if (Object.keys(postcodes).length < 100_000) {
  throw new Error(`expected >100,000 postcodes, got ${Object.keys(postcodes).length}`);
}
const constituencies = Object.fromEntries(
  features.map((feature) => [feature.normalized, feature.label]),
);

const executive = {
  generatedAt: TODAY,
  source: "Prime Minister's Office and the Istana; verified 7 December 2026",
  note:
    "The President, Prime Minister and Deputy Prime Ministers are listed. The rest of the Cabinet is not included.",
  officials: [
    {
      name: "Tharman Shanmugaratnam",
      role: "President of Singapore",
      party: "Independent",
      sourceUrl: "https://www.istana.gov.sg/",
    },
    {
      name: "Lawrence Wong",
      role: "Prime Minister of Singapore",
      party: "People's Action Party",
      sourceUrl: "https://www.pmo.gov.sg/",
    },
    {
      name: "Heng Swee Keat",
      role: "Deputy Prime Minister",
      party: "People's Action Party",
      sourceUrl: "https://www.pmo.gov.sg/",
    },
    {
      name: "Gan Kim Yong",
      role: "Deputy Prime Minister",
      party: "People's Action Party",
      sourceUrl: "https://www.pmo.gov.sg/",
    },
  ],
};

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions sg_parliament, aggregated from Parliament's list of current MPs",
      note:
        "The 15th Parliament has 96 elected MPs, 2 Non-Constituency MPs and 9 Nominated MPs. One Marine Parade-Braddell Heights seat has been vacant since July 2026.",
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
      source:
        "GeoNames SG postcode centroids (CC BY 4.0), assigned to ELD 2025 electoral divisions via point-in-polygon",
      note:
        "Every six-digit postcode is assigned to the electoral division containing its centroid. A postcode on a boundary can resolve to either side.",
      constituencies,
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${elected.length} elected MPs, ${ncmp.length} NCMPs, ${nmp.length} NMPs, ${features.length} constituencies, ${executive.officials.length} government officials`,
);
