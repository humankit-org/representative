// Refreshes the Taiwan snapshot.
//
//   node scripts/refresh-tw.mjs [--fresh]
//
// Sources:
//  - OpenSanctions tw_legislature (113 sitting members of the 11th Legislative
//    Yuan: 73 district, 34 national proportional and 6 indigenous seats).
//  - The Chunghwa Post 3-digit postal-code table published on data.gov.tw
//    (Open Government Data License 1.0), distributed as CSV by DataHub.
//
// A postcode resolves to its district and city/county. The numbered
// constituency within a city is not encoded in the postcode, so every district
// member for the city/county is listed. The six indigenous members are elected
// nationwide by indigenous voters and are shown for every postcode.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "tw", "data");
const CACHE = join(HERE, ".cache", "tw");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTIES = {
  中國國民黨: "Kuomintang",
  民主進步黨: "Democratic Progressive Party",
  台灣民眾黨: "Taiwan People's Party",
};

function normalizeCity(value) {
  return value.replace(/臺/g, "台").trim();
}

function parseCsvLine(line) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          field += '"';
          index++;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      fields.push(field);
      field = "";
    } else {
      field += char;
    }
  }
  fields.push(field);
  return fields;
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

function parseEntities(text) {
  return text
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}

console.log("fetching Legislative Yuan");
const index = JSON.parse(
  await cachedText(
    "tw-index.json",
    "https://data.opensanctions.org/datasets/latest/tw_legislature/index.json",
  ),
);
const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
const entities = parseEntities(await cachedText("tw.json", artifact.url));
const persons = new Map(
  entities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const occupancies = entities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
if (occupancies.length !== 113) {
  throw new Error(`expected 113 current Legislators, got ${occupancies.length}`);
}

const members = [];
const cities = new Set();
let districtMembers = 0;
let proportionalMembers = 0;
let indigenousMembers = 0;
for (const occupancy of occupancies) {
  const holder = occupancy.properties.holder?.[0];
  const person = persons.get(holder);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  const partyRaw = occupancy.properties.politicalGroup?.[0] ?? "Independent";
  const party = PARTIES[partyRaw] ?? partyRaw;
  const base = {
    id: `tw:ly:${holder}`,
    name: person.properties.name?.[0] ?? holder,
    constituency,
    party,
    sourceUrl:
      person.properties.sourceUrl?.[0] ??
      "https://www.ly.gov.tw/Pages/List.aspx?nodeid=112",
  };

  if (constituency === "全國不分區及僑居國外國民") {
    proportionalMembers++;
    members.push({ ...base, kind: "national", city: null });
  } else if (constituency === "平地原住民選舉區" || constituency === "山地原住民選舉區") {
    indigenousMembers++;
    members.push({ ...base, kind: "indigenous", city: null });
  } else {
    const cityMatch = constituency.match(/^(.*?)(?:第\d+選舉區|選舉區)$/);
    if (!cityMatch) throw new Error(`unparsed constituency: ${constituency}`);
    const city = cityMatch[1];
    cities.add(normalizeCity(city));
    districtMembers++;
    members.push({ ...base, kind: "district", city });
  }
}

if (districtMembers !== 73 || proportionalMembers !== 34 || indigenousMembers !== 6) {
  throw new Error(
    `expected 73 district, 34 proportional and 6 indigenous members, got ${districtMembers}/${proportionalMembers}/${indigenousMembers}`,
  );
}
if (cities.size !== 22) {
  throw new Error(`expected 22 cities/counties with district members, got ${cities.size}`);
}

const executive = {
  generatedAt: TODAY,
  source: "Office of the President and the Executive Yuan; verified 7 December 2026",
  note: "The President and Premier are listed. The cabinet is not included.",
  officials: [
    {
      name: "Lai Ching-te",
      role: "President of Taiwan",
      party: "Democratic Progressive Party",
      sourceUrl: "https://www.president.gov.tw/",
    },
    {
      name: "Cho Jung-tai",
      role: "Premier of Taiwan",
      party: "Democratic Progressive Party",
      sourceUrl: "https://english.ey.gov.tw/",
    },
  ],
};

console.log("fetching Chunghwa Post postal codes");
const csv = await cachedText("tw-postcodes.csv", "https://postal.datahub.io/tw/tw.csv");
const lines = csv.trim().split(/\r?\n/);
const header = parseCsvLine(lines[0]);
const codeIndex = header.indexOf("postal_code");
const cityIndex = header.indexOf("admin_name1");
const districtIndex = header.indexOf("place_name");
if (codeIndex < 0 || cityIndex < 0 || districtIndex < 0) {
  throw new Error("unexpected postcode CSV columns");
}

const byCode = new Map();
for (const line of lines.slice(1)) {
  if (!line.trim()) continue;
  const fields = parseCsvLine(line);
  const code = fields[codeIndex]?.trim();
  const city = fields[cityIndex]?.trim();
  const district = fields[districtIndex]?.trim();
  if (!/^\d{3}$/.test(code) || !city || !district) continue;
  if (!byCode.has(code)) byCode.set(code, []);
  const places = byCode.get(code);
  if (!places.some((place) => place.city === city && place.district === district)) {
    places.push({ city, district });
  }
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  postcodes[code] = { places };
}

if (Object.keys(postcodes).length !== 368) {
  throw new Error(`expected 368 postal codes, got ${Object.keys(postcodes).length}`);
}
for (const city of cities) {
  const found = Object.values(postcodes).some((entry) =>
    entry.places.some((place) => normalizeCity(place.city) === city),
  );
  if (!found) throw new Error(`no postcodes for ${city}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions tw_legislature, aggregated from the official Legislative Yuan roster",
      note:
        "113 sitting members of the 11th Legislative Yuan: 73 district, 34 national proportional and 6 indigenous seats.",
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
        "Chunghwa Post 3-digit postal-code table (data.gov.tw, Open Government Data License 1.0), distributed by DataHub",
      note:
        "368 three-digit postal codes. Each resolves to one or more districts; codes 300 and 600 cover more than one district within their city.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${districtMembers} district + ${proportionalMembers} proportional + ${indigenousMembers} indigenous members, ${cities.size} cities/counties, ${executive.officials.length} government officials`,
);
