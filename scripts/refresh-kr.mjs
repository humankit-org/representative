// Refreshes the South Korea snapshot.
//
//   node scripts/refresh-kr.mjs [--fresh]
//
// Sources:
//  - OpenSanctions kr_assembly (299 sitting members of the 22nd National
//    Assembly, aggregated from the official assembly.go.kr roster).
//  - GeoNames KR postcodes, aggregated by three-digit prefix. A postcode
//    resolves to its city/district (si/gun/gu), which is matched against the
//    constituency names.
//
// The 2026 Gwangju–Jeonnam integration is reflected: both former provinces map
// to the integrated city used in the constituency names.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "kr", "data");
const CACHE = join(HERE, ".cache", "kr");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PROVINCE_MAP = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "전남광주통합특별시",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전라북도: "전북",
  전라남도: "전남광주통합특별시",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
};

const PROVINCES = new Set(Object.values(PROVINCE_MAP));

const PARTIES = {
  국민의힘: "People Power Party",
  더불어민주당: "Democratic Party",
  무소속: "Independent",
  개혁신당: "Reform Party",
  진보당: "Progressive Party",
  조국혁신당: "Rebuilding Korea Party",
  기본소득당: "Basic Income Party",
  사회민주당: "Social Democratic Party",
};

const strip = (value) => value.replace(/\s+/g, "");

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
    "kr_assembly-index.json",
    "https://data.opensanctions.org/datasets/latest/kr_assembly/index.json",
  ),
);
const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
const entities = parseEntities(await cachedText("kr_assembly.json", artifact.url));
const persons = new Map(
  entities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const occupancies = entities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);
if (occupancies.length !== 299) {
  throw new Error(`expected 299 sitting Assembly members, got ${occupancies.length}`);
}

const members = [];
let districtMembers = 0;
let proportionalMembers = 0;
for (const occupancy of occupancies) {
  const holder = occupancy.properties.holder?.[0];
  const person = persons.get(holder);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  const partyRaw = person.properties.political?.[0] ?? "무소속";
  const party = PARTIES[partyRaw] ?? partyRaw;

  if (constituency === "비례대표") {
    proportionalMembers++;
    members.push({
      id: `kr:na:${holder}`,
      name: person.properties.name?.[0] ?? holder,
      constituency: "Proportional representation",
      province: null,
      district: null,
      districtKey: null,
      party,
      proportional: true,
      sourceUrl:
        person.properties.sourceUrl?.[0] ??
        "https://www.assembly.go.kr/portal/main/main.do",
    });
    continue;
  }

  let province;
  let district;
  if (constituency.startsWith("세종특별자치시")) {
    province = "세종";
    district = "세종특별자치시";
  } else {
    const space = constituency.indexOf(" ");
    if (space === -1) throw new Error(`unparsed constituency: ${constituency}`);
    province = constituency.slice(0, space);
    district = constituency.slice(space + 1);
  }
  if (!PROVINCES.has(province)) throw new Error(`unknown province: ${province}`);
  districtMembers++;
  members.push({
    id: `kr:na:${holder}`,
    name: person.properties.name?.[0] ?? holder,
    constituency,
    province,
    district,
    districtKey: strip(district),
    party,
    proportional: false,
    sourceUrl:
      person.properties.sourceUrl?.[0] ??
      "https://www.assembly.go.kr/portal/main/main.do",
  });
}

if (districtMembers !== 253 || proportionalMembers !== 46) {
  throw new Error(
    `expected 253 district and 46 proportional members, got ${districtMembers}/${proportionalMembers}`,
  );
}

const executive = {
  generatedAt: TODAY,
  source: "Office of the President and the Prime Minister's Office; verified 7 December 2026",
  note: "The President and Prime Minister are listed. The cabinet is not included.",
  officials: [
    {
      name: "Lee Jae-myung",
      role: "President of South Korea",
      party: "Democratic Party",
      sourceUrl: "https://www.president.go.kr/",
    },
    {
      name: "Han Seong-sook",
      role: "Prime Minister of South Korea",
      party: "Independent",
      sourceUrl: "https://www.opm.go.kr/",
    },
  ],
};

console.log("fetching GeoNames KR postcodes");
const geoZip = await cachedBuffer("KR.zip", "https://download.geonames.org/export/zip/KR.zip");
const geoText = unzip(geoZip, "KR.txt").toString("utf8");
const fullPostcodes = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{5}$/.test(code)) continue;
  const provinceRaw = cols[3]?.trim();
  const province = PROVINCE_MAP[provinceRaw];
  if (!province) continue;
  if (!fullPostcodes.has(code)) {
    fullPostcodes.set(code, {
      code,
      prefix: code.slice(0, 3),
      province,
      district: cols[5]?.trim() ?? "",
      locality: cols[2]?.trim() ?? "",
    });
  }
}

const prefixRows = new Map();
for (const entry of fullPostcodes.values()) {
  if (!prefixRows.has(entry.prefix)) {
    prefixRows.set(entry.prefix, {
      counts: new Map(),
      localities: new Map(),
      samples: new Map(),
    });
  }
  const bucket = prefixRows.get(entry.prefix);
  const key = `${entry.province}|${entry.district}`;
  bucket.counts.set(key, (bucket.counts.get(key) ?? 0) + 1);
  if (entry.locality) {
    if (!bucket.localities.has(key)) bucket.localities.set(key, []);
    const list = bucket.localities.get(key);
    if (!list.includes(entry.locality) && list.length < 6) list.push(entry.locality);
  }
  if (!bucket.samples.has(key)) bucket.samples.set(key, entry.code);
}

const prefixes = {};
const exceptions = {};
let ambiguous = 0;
for (const [prefix, bucket] of [...prefixRows.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const ranked = [...bucket.counts.entries()].sort((a, b) => b[1] - a[1]);
  const [province, district] = ranked[0][0].split("|");
  const localities = [];
  for (const [key] of ranked) {
    for (const locality of bucket.localities.get(key) ?? []) {
      if (!localities.includes(locality) && localities.length < 5) localities.push(locality);
    }
  }
  prefixes[prefix] = {
    province,
    district,
    localities,
    sample: bucket.samples.get(ranked[0][0]),
    ambiguous: ranked.length > 1,
  };
  if (ranked.length > 1) {
    ambiguous++;
    for (const entry of fullPostcodes.values()) {
      if (entry.prefix !== prefix) continue;
      exceptions[entry.code] = {
        province: entry.province,
        district: entry.district || entry.province,
        locality: entry.locality || entry.district || entry.province,
      };
    }
  }
}

if (Object.keys(prefixes).length !== 452) {
  throw new Error(`expected 452 postcode prefixes, got ${Object.keys(prefixes).length}`);
}
if (ambiguous !== 46) {
  throw new Error(`expected 46 multi-district prefixes, got ${ambiguous}`);
}
if (Object.keys(exceptions).length < 3000) {
  throw new Error(`expected at least 3,000 exceptions, got ${Object.keys(exceptions).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions kr_assembly, aggregated from the official National Assembly roster (assembly.go.kr)",
      note:
        "253 sitting district members and 46 proportional members of the 300-seat 22nd National Assembly (1 district seat vacant). The 2026 Gwangju–Jeonnam integration is reflected in the constituency names.",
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
      source: "GeoNames KR postal-code export (CC BY 4.0), aggregated by three-digit prefix",
      note:
        "Korean postcodes are five digits. A postcode resolves to its city/district (si/gun/gu); 46 prefixes that span districts keep full-postcode exceptions.",
      prefixes,
      exceptions,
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
  `wrote ${Object.keys(prefixes).length} prefixes, ${Object.keys(exceptions).length} exceptions, ${districtMembers} district + ${proportionalMembers} proportional members, ${executive.officials.length} government officials`,
);
