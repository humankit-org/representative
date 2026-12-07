// Refreshes the South Africa snapshot.
//
//   node scripts/refresh-za.mjs [--fresh]
//
// Members come from Who Serves' public roll (which is built from Parliament's
// official member lists and the People's Assembly), licensed as public record.
// GeoNames ZA has postcodes with centroids but no province column, so each
// postcode is assigned to a province by point-in-polygon against the
// geoBoundaries ADM1 layer (CC BY 4.0). The National Assembly has 395 members
// on the current roll (five seats vacant) and the NCOP has 54 permanent
// delegates; the 36 special delegates are not listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "za", "data");
const CACHE = join(HERE, ".cache", "za");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PROVINCES = {
  ec: "Eastern Cape",
  fs: "Free State",
  gp: "Gauteng",
  kzn: "KwaZulu-Natal",
  lp: "Limpopo",
  mp: "Mpumalanga",
  nc: "Northern Cape",
  nw: "North West",
  wc: "Western Cape",
};

const LIST_PROVINCE = {
  "Eastern Cape regional list": "ec",
  "Free State regional list": "fs",
  "Gauteng regional list": "gp",
  "KwaZulu-Natal regional list": "kzn",
  "Limpopo regional list": "lp",
  "Mpumalanga regional list": "mp",
  "Northern Cape regional list": "nc",
  "North West regional list": "nw",
  "Western Cape regional list": "wc",
};

const PARTIES = {
  anc: "African National Congress",
  da: "Democratic Alliance",
  mk: "uMkhonto weSizwe",
  eff: "Economic Freedom Fighters",
  ifp: "Inkatha Freedom Party",
  pa: "Patriotic Alliance",
  "ff-plus": "Freedom Front Plus",
  actionsa: "ActionSA",
  acdp: "African Christian Democratic Party",
  udm: "United Democratic Movement",
  ncc: "National Coloured Congress",
  "rise-mzansi": "RISE Mzansi",
  aljama: "Al Jama-ah",
  bosa: "Build One South Africa",
  atm: "African Transformation Movement",
  good: "Good Party",
  uat: "United Africans Transformation",
  pac: "Pan Africanist Congress",
};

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

function pointInRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInProvince(x, y, geometry) {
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

function centroid(geometry) {
  const polygons =
    geometry.type === "MultiPolygon"
      ? geometry.coordinates
      : geometry.type === "Polygon"
        ? [geometry.coordinates]
        : [];
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const polygon of polygons) {
    for (const [x, y] of polygon[0]) {
      sx += x;
      sy += y;
      n += 1;
    }
  }
  return [sx / n, sy / n];
}

console.log("fetching Who Serves roll");
const roll = JSON.parse(
  await cachedText("roll.json", "https://whoservessa.com/data/roll.json"),
);
const asOf = roll.meta?.asOf ?? TODAY;
const partyName = (code) => PARTIES[code] ?? roll.meta?.parties?.[code]?.name ?? code;

const members = [];
for (const person of roll.people) {
  const na = person.positions?.find((position) => position.body === "National Assembly");
  if (na) {
    const list = na.place ?? "National list";
    const provinceCode = LIST_PROVINCE[list] ?? null;
    members.push({
      id: `za:na:${person.id}`,
      name: person.name,
      chamber: "national-assembly",
      province: provinceCode,
      provinceName: provinceCode ? PROVINCES[provinceCode] : null,
      constituency: list,
      party: partyName(person.party),
      sourceUrl:
        person.links?.find((link) => link.label.includes("parliament.gov.za"))?.url ??
        "https://www.parliament.gov.za/members-of-parliament",
    });
    continue;
  }
  const ncop = person.positions?.find(
    (position) => position.body === "National Council of Provinces",
  );
  if (ncop) {
    const provinceCode = ncop.province;
    if (!PROVINCES[provinceCode]) {
      throw new Error(`unknown NCOP province ${provinceCode} on ${person.name}`);
    }
    members.push({
      id: `za:ncop:${person.id}`,
      name: person.name,
      chamber: "ncop",
      province: provinceCode,
      provinceName: PROVINCES[provinceCode],
      constituency: `${PROVINCES[provinceCode]} delegation`,
      party: partyName(person.party),
      sourceUrl:
        person.links?.find((link) => link.label.includes("parliament.gov.za"))?.url ??
        "https://www.parliament.gov.za/national-council-of-provinces",
    });
  }
}

const na = members.filter((member) => member.chamber === "national-assembly");
const ncop = members.filter((member) => member.chamber === "ncop");
if (na.length !== 395) throw new Error(`expected 395 National Assembly members, got ${na.length}`);
if (ncop.length !== 54) throw new Error(`expected 54 NCOP permanent delegates, got ${ncop.length}`);
if (new Set(ncop.map((member) => member.province)).size !== 9) {
  throw new Error("NCOP does not cover all nine provinces");
}

console.log("building government list");
const government = [];
for (const person of roll.people) {
  const positions =
    person.positions?.filter(
      (position) => position.body === "The Presidency" || position.body === "Cabinet",
    ) ?? [];
  if (!positions.length) continue;
  positions.sort((a, b) => {
    const rank = (position) =>
      /President/.test(position.title) ? 0 : position.body === "Cabinet" ? 1 : 2;
    return rank(a) - rank(b);
  });
  const primary = positions[0];
  government.push({
    id: `za:gov:${person.id}`,
    name: person.name,
    role: primary.title,
    party: partyName(person.party),
    sourceUrl: person.links?.[0]?.url ?? "https://www.gov.za/",
  });
}

console.log("fetching GeoNames ZA postcodes");
const geoZip = await cachedBuffer("ZA.zip", "https://download.geonames.org/export/zip/ZA.zip");
const geoText = unzip(geoZip, "ZA.txt").toString("utf8");
const rawCodes = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{4}$/.test(code)) continue;
  const lat = Number(cols[9]);
  const lon = Number(cols[10]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  const place = cols[2]?.trim() ?? "";
  if (!rawCodes.has(code)) rawCodes.set(code, []);
  rawCodes.get(code).push({ place, lat, lon });
}

console.log("loading province boundaries");
const boundaries = JSON.parse(
  await cachedText(
    "provinces.json",
    "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/ZAF/ADM1/geoBoundaries-ZAF-ADM1_simplified.geojson",
  ),
);
const provinceFeatures = boundaries.features.map((feature) => ({
  code: Object.entries(PROVINCES).find(
    ([, name]) => name === feature.properties.shapeName.replace("Nothern", "Northern"),
  )?.[0],
  name: feature.properties.shapeName.replace("Nothern", "Northern"),
  geometry: feature.geometry,
  center: centroid(feature.geometry),
}));
if (provinceFeatures.some((feature) => !feature.code)) {
  throw new Error("province boundary names do not match the province table");
}

function provinceFor(lat, lon) {
  for (const feature of provinceFeatures) {
    if (pointInProvince(lon, lat, feature.geometry)) return feature.code;
  }
  // Coastal and border points can fall just outside simplified polygons.
  let best = provinceFeatures[0];
  let bestDistance = Infinity;
  for (const feature of provinceFeatures) {
    const dx = lon - feature.center[0];
    const dy = lat - feature.center[1];
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      best = feature;
      bestDistance = distance;
    }
  }
  return best.code;
}

const postcodes = {};
let fallback = 0;
for (const [code, places] of [...rawCodes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const first = places[0];
  const provinceCode = provinceFor(first.lat, first.lon);
  if (!pointInProvince(first.lon, first.lat, provinceFeatures.find((f) => f.code === provinceCode).geometry)) {
    fallback += 1;
  }
  postcodes[code] = {
    locality: first.place || PROVINCES[provinceCode],
    province: provinceCode,
  };
}

const prefixCounts = {};
for (const [code, entry] of Object.entries(postcodes)) {
  const prefix = code.slice(0, 2);
  prefixCounts[prefix] ??= {};
  prefixCounts[prefix][entry.province] = (prefixCounts[prefix][entry.province] ?? 0) + 1;
}
const prefixes = Object.fromEntries(
  Object.entries(prefixCounts).map(([prefix, counts]) => [
    prefix,
    Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0],
  ]),
);

if (Object.keys(postcodes).length < 3000) {
  throw new Error(`expected >3,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).map((entry) => entry.province)).size !== 9) {
  throw new Error("postcode register does not cover all nine provinces");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: asOf,
      source:
        "Who Serves public roll (whoservessa.com/data/roll.json), built from Parliament of South Africa member lists and People's Assembly",
      note:
        "The National Assembly has 395 members on the roll; five seats were vacant. The NCOP has 54 permanent delegates (six per province); the 36 special delegates are not listed. Provincial-list members are attached to their province; national-list members are shown at-large.",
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
        "GeoNames ZA postal-code centroids (CC BY 4.0), assigned to provinces with geoBoundaries ADM1 (CC BY 4.0)",
      note:
        "South African postcodes are area-based, and GeoNames carries PO-box and retired codes. Each code is assigned to the province containing its centroid; coastal and border points are assigned to the nearest province. Any other four-digit code is resolved to the most common province for its two-digit prefix.",
      prefixes,
      postcodes,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);
await writeFile(
  join(DATA, "executive.json"),
  JSON.stringify(
    {
      generatedAt: asOf,
      source: "Who Serves public roll, from the official Cabinet and Presidency lists",
      note:
        "The President, Deputy President and Cabinet ministers are listed. Deputy ministers are not included.",
      officials: government,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes (${fallback} nearest-province fallbacks), ${na.length} NA, ${ncop.length} NCOP, ${government.length} government officials`,
);
