// Refreshes the Thailand snapshot.
//
//   node scripts/refresh-th.mjs [--fresh]
//
// Sources:
//  - OpenSanctions th_house_representatives (499 current members) and th_senate
//    (200 current senators), aggregated from the official Parliament rosters.
//  - Open Admin Data Thailand provinces (CC BY 4.0) for Thai/English province
//    names and codes.
//  - GeoNames TH for postcode localities; the two-digit prefix maps to the
//    province code, so all five-digit postcodes resolve even when the exact
//    code is not in GeoNames.
//
// The House has 400 constituency members and 100 party-list members; 99
// party-list seats were filled at snapshot time. The Senate is non-partisan and
// selected from 20 occupational groups.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "th", "data");
const CACHE = join(HERE, ".cache", "th");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTY_NAMES = {
  ภูมิใจไทย: "Bhumjaithai Party",
  ประชาชน: "People's Party",
  เพื่อไทย: "Pheu Thai Party",
  ประชาธิปัตย์: "Democrat Party",
  กล้าธรรม: "Kla Tham Party",
  พลังประชารัฐ: "Palang Pracharath Party",
  รวมไทยสร้างชาติ: "United Thai Nation Party",
  ชาติไทยพัฒนา: "Chart Thai Pattana Party",
  เศรษฐกิจ: "Economic Party",
  ไทยสร้างไทย: "Thai Sang Thai Party",
  ประชาชาติ: "Prachachat Party",
  "รวมใจไทย": "Ruam Jai Thai Party",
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

console.log("fetching Thai provinces");
const provinces = JSON.parse(
  await cachedText(
    "provinces.json",
    "https://raw.githubusercontent.com/open-admin-data/thailand-administrative-divisions/master/data/all-province.json",
  ),
);
const provinceByLocal = new Map(provinces.map((province) => [province.name.local, province]));
const provinceByCode = new Map(provinces.map((province) => [province.id, province]));

console.log("fetching House");
const houseEntities = parseEntities(
  await cachedText(
    "house.json",
    "https://data.opensanctions.org/artifacts/th_house_representatives/20261119153727-fos/entities.ftm.json",
  ),
);
const housePersons = new Map(
  houseEntities
    .filter((entity) => entity.schema === "Person")
    .map((entity) => [entity.id, entity]),
);
const houseOccupancies = houseEntities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
if (houseOccupancies.length !== 499) {
  throw new Error(`expected 499 current House members, got ${houseOccupancies.length}`);
}

const house = [];
let partyList = 0;
for (const occupancy of houseOccupancies) {
  const person = housePersons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const names = person.properties.name ?? [];
  const name = names.find((value) => /^[A-Za-z]/.test(value)) ?? names[0];
  const partyThai = person.properties.political?.[0] ?? "Independent";
  const rawConstituency = occupancy.properties.constituency?.[0] ?? "";
  let provinceCode = null;
  let constituency = "Party list";
  if (rawConstituency) {
    const match = rawConstituency.match(/^(.*)\s+(\d+)$/);
    const province = match ? provinceByLocal.get(match[1]) : null;
    if (!province) {
      throw new Error(`unknown province in constituency ${rawConstituency}`);
    }
    provinceCode = province.id;
    constituency = `${province.name.en} ${match[2]}`;
  } else {
    partyList += 1;
  }
  house.push({
    id: `th:house:${occupancy.properties.holder[0]}`,
    name,
    chamber: "house",
    province: provinceCode,
    provinceName: provinceCode ? provinceByCode.get(provinceCode)?.name.en : null,
    constituency,
    party: PARTY_NAMES[partyThai] ?? partyThai,
    sourceUrl: "https://www.parliament.go.th/view/1/representatives/TH-TH",
  });
}
if (partyList !== 100) throw new Error(`expected 100 party-list members, got ${partyList}`);
if (house.length - partyList !== 399) {
  throw new Error(`expected 399 constituency members, got ${house.length - partyList}`);
}
if (new Set(house.filter((member) => member.province).map((member) => member.province)).size !== 77) {
  throw new Error("constituency members do not cover all 77 provinces");
}

console.log("fetching Senate");
const senateEntities = parseEntities(
  await cachedText(
    "senate.json",
    "https://data.opensanctions.org/artifacts/th_senate/20261119154507-eqq/entities.ftm.json",
  ),
);
const senatePersons = new Map(
  senateEntities
    .filter((entity) => entity.schema === "Person")
    .map((entity) => [entity.id, entity]),
);
const senateOccupancies = senateEntities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
if (senateOccupancies.length !== 200) {
  throw new Error(`expected 200 current senators, got ${senateOccupancies.length}`);
}
const senate = senateOccupancies.map((occupancy) => {
  const person = senatePersons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const names = person.properties.name ?? [];
  return {
    id: `th:senate:${occupancy.properties.holder[0]}`,
    name: names.find((value) => /^[A-Za-z]/.test(value)) ?? names[0],
    chamber: "senate",
    province: null,
    provinceName: null,
    constituency: occupancy.properties.constituency?.[0] ?? "Occupational group",
    party: "Non-partisan",
    sourceUrl: "https://www.senate.go.th/view/1/senator_v2/EN-US",
  };
});

const members = [...house, ...senate];

const executive = {
  generatedAt: TODAY,
  source: "Royal Thai Government and the Palace; verified 7 December 2026",
  note:
    "The King and the Prime Minister are listed. The Council of Ministers is not included.",
  officials: [
    {
      name: "Vajiralongkorn",
      role: "King of Thailand",
      party: "Non-partisan",
      sourceUrl: "https://www.royaloffice.th/",
    },
    {
      name: "Anutin Charnvirakul",
      role: "Prime Minister of Thailand",
      party: "Bhumjaithai Party",
      sourceUrl: "https://www.thaigov.go.th/",
    },
  ],
};

console.log("fetching GeoNames TH postcodes");
const geoZip = await cachedBuffer("TH.zip", "https://download.geonames.org/export/zip/TH.zip");
const geoText = unzip(geoZip, "TH.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  const provinceCode = cols[4];
  if (!/^\d{5}$/.test(code) || !provinceByCode.has(provinceCode)) continue;
  const place = {
    locality: cols[2]?.trim() ?? "",
    district: cols[5]?.trim() ?? cols[2]?.trim() ?? "",
    province: provinceCode,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const first = places[0];
  postcodes[code] = {
    locality: first.locality || first.district || provinceByCode.get(first.province)?.name.en,
    districts: [...new Set(places.map((place) => place.district).filter(Boolean))],
    province: first.province,
  };
}

const prefixes = Object.fromEntries(provinces.map((province) => [province.id, province.id]));

if (Object.keys(postcodes).length < 700) {
  throw new Error(`expected >700 postcodes, got ${Object.keys(postcodes).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions th_house_representatives and th_senate (from the official Parliament rosters)",
      note:
        "The House has 499 sitting members: 399 constituency members (one seat vacant) and 100 party-list members. The Senate has 200 non-partisan members selected from 20 occupational groups.",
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
        "GeoNames TH postal-code export (CC BY 4.0); province codes from Open Admin Data Thailand (CC BY 4.0)",
      note:
        "Five-digit postcodes are resolved to their province by the two-digit prefix. The exact GeoNames entry, when present, supplies the locality and district.",
      provinces: Object.fromEntries(provinces.map((province) => [province.id, province.name.en])),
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
  JSON.stringify(executive, null, 2) + "\n",
  "utf8",
);

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${house.length} House, ${senate.length} Senate, ${provinces.length} provinces, ${executive.officials.length} government officials`,
);
