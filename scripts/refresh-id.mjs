// Refreshes the Indonesia snapshot.
//
//   node scripts/refresh-id.mjs [--fresh]
//
// Sources:
//  - OpenSanctions id_dpr (573 current DPR members, aggregated from dpr.go.id),
//    with province constituencies.
//  - GeoNames ID postcodes, aggregated by five-digit code.
//
// The DPD (Regional Representative Council) is not included: no current,
// machine-readable roster with province was available.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "id", "data");
const CACHE = join(HERE, ".cache", "id");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const PROVINCE_MAP = {
  aceh: "ACEH",
  banten: "BANTEN",
  "central kalimantan": "KALIMANTAN TENGAH",
  "east nusa tenggara": "NUSA TENGGARA TIMUR",
  jakarta: "DKI JAKARTA",
  "jawa barat": "JAWA BARAT",
  "jawa timur": "JAWA TIMUR",
  "kepulauan bangka belitung": "KEPULAUAN BANGKA BELITUNG",
  "north kalimantan": "KALIMANTAN UTARA",
  "north maluku": "MALUKU UTARA",
  "north sumatra": "SUMATERA UTARA",
  papua: "PAPUA",
  "propinsi bengkulu": "BENGKULU",
  "provinsi bali": "BALI",
  "provinsi gorontalo": "GORONTALO",
  "provinsi jambi": "JAMBI",
  "provinsi jawa tengah": "JAWA TENGAH",
  "provinsi kalimantan barat": "KALIMANTAN BARAT",
  "provinsi kalimantan selatan": "KALIMANTAN SELATAN",
  "provinsi kalimantan timur": "KALIMANTAN TIMUR",
  "provinsi kepulauan riau": "KEPULAUAN RIAU",
  "provinsi lampung": "LAMPUNG",
  "provinsi maluku": "MALUKU",
  "provinsi papua barat": "PAPUA BARAT",
  "provinsi riau": "RIAU",
  "provinsi sulawesi barat": "SULAWESI BARAT",
  "provinsi sulawesi selatan": "SULAWESI SELATAN",
  "provinsi sumatera barat": "SUMATERA BARAT",
  "sulawesi tengah": "SULAWESI TENGAH",
  "sulawesi tenggara": "SULAWESI TENGGARA",
  "sulawesi utara": "SULAWESI UTARA",
  "sumatera selatan": "SUMATERA SELATAN",
  "west nusa tenggara": "NUSA TENGGARA BARAT",
  yogyakarta: "DAERAH ISTIMEWA YOGYAKARTA",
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

console.log("fetching DPR");
const entities = (await cachedText(
  "dpr.json",
  "https://data.opensanctions.org/artifacts/id_dpr/20261203100612-iiv/entities.ftm.json",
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
if (occupancies.length !== 573) {
  throw new Error(`expected 573 current DPR members, got ${occupancies.length}`);
}

const members = occupancies.map((occupancy) => {
  const person = persons.get(occupancy.properties.holder?.[0]);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const province = (occupancy.properties.constituency?.[0] ?? "").replace(/\s+[IVX]+$/, "");
  return {
    id: `id:dpr:${occupancy.properties.holder[0]}`,
    name: person.properties.name?.[0] ?? occupancy.properties.holder[0],
    province,
    provinceKey: normalize(province),
    party: person.properties.political?.[0] ?? "Independent",
    sourceUrl:
      person.properties.sourceUrl?.[0] ?? "https://www.dpr.go.id/",
  };
});

const provinces = new Set(members.map((member) => member.provinceKey));
if (provinces.size < 30) {
  throw new Error(`expected at least 30 provinces, got ${provinces.size}`);
}

const executive = {
  generatedAt: TODAY,
  source: "Presiden Republik Indonesia and the Vice President's office",
  note:
    "The President and Vice President are listed. The cabinet is not included.",
  officials: [
    {
      name: "Prabowo Subianto",
      role: "President of Indonesia",
      party: "Gerindra",
      sourceUrl: "https://www.presidenri.go.id/",
    },
    {
      name: "Gibran Rakabuming Raka",
      role: "Vice President of Indonesia",
      party: "Independent",
      sourceUrl: "https://www.wapresri.go.id/",
    },
  ],
};

console.log("fetching GeoNames ID postcodes");
const geoZip = await cachedBuffer("ID.zip", "https://download.geonames.org/export/zip/ID.zip");
const geoText = unzip(geoZip, "ID.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  const rawProvince = cols[3]?.trim();
  if (!/^\d{5}$/.test(code) || !rawProvince) continue;
  const province = PROVINCE_MAP[normalize(rawProvince)] ?? rawProvince.toUpperCase();
  const place = {
    locality: cols[2]?.trim() ?? "",
    district: cols[5]?.trim() ?? "",
    province,
    provinceKey: normalize(province),
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const first = places[0];
  postcodes[code] = {
    locality: first.locality || first.district,
    province: first.province,
    provinceKey: first.provinceKey,
  };
}

if (Object.keys(postcodes).length < 8000) {
  throw new Error(`expected >8,000 postcodes, got ${Object.keys(postcodes).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions id_dpr, aggregated from the official dpr.go.id member directory",
      note:
        "573 sitting DPR members of the 580-seat chamber. Members are elected from multi-member provincial constituencies. The DPD is not included.",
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
      source: "GeoNames ID postal-code export (CC BY 4.0), aggregated by postcode",
      note:
        "A postcode resolves to its province. The DPR constituency is the province.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.length} DPR members, ${provinces.size} provinces, ${executive.officials.length} government officials`,
);
