// Refreshes the China snapshot.
//
//   node scripts/refresh-cn.mjs [--fresh]
//
// Deputies come from OpenSanctions' cn_npc dataset (CC BY-NC 4.0), which
// aggregates the National People's Congress delegation pages. The official
// npc.gov.cn pages are protected by a JavaScript anti-bot challenge, so
// OpenSanctions is the reliable machine-readable mirror. It carries 2,838
// current deputies; the NPC's own count was 2,839 in November 2026.
//
// GeoNames CN supplies county-level postal codes; any other valid six-digit
// code is resolved to its province by its two-digit prefix.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "cn", "data");
const CACHE = join(HERE, ".cache", "cn");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const DELEGATION_NAMES = {
  北京: "Beijing",
  天津: "Tianjin",
  河北: "Hebei",
  山西: "Shanxi",
  内蒙古: "Inner Mongolia",
  辽宁: "Liaoning",
  吉林: "Jilin",
  黑龙江: "Heilongjiang",
  上海: "Shanghai",
  江苏: "Jiangsu",
  浙江: "Zhejiang",
  安徽: "Anhui",
  福建: "Fujian",
  江西: "Jiangxi",
  山东: "Shandong",
  河南: "Henan",
  湖北: "Hubei",
  湖南: "Hunan",
  广东: "Guangdong",
  广西: "Guangxi",
  海南: "Hainan",
  重庆: "Chongqing",
  四川: "Sichuan",
  贵州: "Guizhou",
  云南: "Yunnan",
  西藏: "Tibet",
  陕西: "Shaanxi",
  甘肃: "Gansu",
  青海: "Qinghai",
  宁夏: "Ningxia",
  新疆: "Xinjiang",
  "Dagzê District, Lhasa": "Tibet",
};

const GEONAMES_STATE = {
  Anhui: "Anhui",
  Beijing: "Beijing",
  Chongqing: "Chongqing",
  Fujian: "Fujian",
  Gansu: "Gansu",
  Guangdong: "Guangdong",
  Guangxi: "Guangxi",
  Guizhou: "Guizhou",
  Hainan: "Hainan",
  Hebei: "Hebei",
  Heilongjiang: "Heilongjiang",
  Henan: "Henan",
  Hubei: "Hubei",
  Hunan: "Hunan",
  "Inner Mongolia": "Inner Mongolia",
  Jiangsu: "Jiangsu",
  Jiangxi: "Jiangxi",
  Jilin: "Jilin",
  Liaoning: "Liaoning",
  Ningxia: "Ningxia",
  Qinghai: "Qinghai",
  Shaanxi: "Shaanxi",
  Shandong: "Shandong",
  Shanghai: "Shanghai",
  Shanxi: "Shanxi",
  Sichuan: "Sichuan",
  Tibet: "Tibet",
  Tianjin: "Tianjin",
  Xinjiang: "Xinjiang",
  Yunnan: "Yunnan",
  Zhejiang: "Zhejiang",
};

const PREFIX_STATE = {
  "01": "Inner Mongolia",
  "03": "Shanxi",
  "05": "Hebei",
  "10": "Beijing",
  "11": "Liaoning",
  "13": "Jilin",
  "15": "Heilongjiang",
  "20": "Shanghai",
  "21": "Jiangsu",
  "23": "Anhui",
  "25": "Shandong",
  "30": "Tianjin",
  "31": "Zhejiang",
  "33": "Jiangxi",
  "35": "Fujian",
  "40": "Chongqing",
  "41": "Hunan",
  "43": "Hubei",
  "45": "Henan",
  "51": "Guangdong",
  "53": "Guangxi",
  "55": "Guizhou",
  "57": "Hainan",
  "61": "Sichuan",
  "65": "Yunnan",
  "71": "Shaanxi",
  "73": "Gansu",
  "75": "Ningxia",
  "81": "Qinghai",
  "83": "Xinjiang",
  "85": "Tibet",
};

const GOVERNMENT = [
  {
    name: "Xi Jinping",
    role: "President of the People's Republic of China",
    party: "Chinese Communist Party",
    sourceUrl: "https://www.gov.cn/guoqing/2023-03/10/content_5744901.htm",
  },
  {
    name: "Han Zheng",
    role: "Vice President of the People's Republic of China",
    party: "Chinese Communist Party",
    sourceUrl: "https://www.gov.cn/guoqing/2023-03/10/content_5744902.htm",
  },
  {
    name: "Li Qiang",
    role: "Premier of the State Council",
    party: "Chinese Communist Party",
    sourceUrl: "https://www.gov.cn/guoqing/2023-03/12/content_5745961.htm",
  },
  {
    name: "Zhao Leji",
    role: "Chairman of the NPC Standing Committee",
    party: "Chinese Communist Party",
    sourceUrl: "http://www.npc.gov.cn/npc/c2/c30834/202303/t20230310_318177.html",
  },
];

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

console.log("fetching OpenSanctions cn_npc");
const indexPath = join(CACHE, "index.json");
let index;
try {
  index = JSON.parse(FRESH ? "" : await readFile(indexPath, "utf8"));
} catch {
  const text = await cachedText(
    "index.json",
    "https://data.opensanctions.org/datasets/latest/cn_npc/index.json",
  );
  index = JSON.parse(text);
}
const artifact = index.resources.find((resource) => resource.name === "entities.ftm.json");
if (!artifact) throw new Error("cn_npc index has no entities.ftm.json");
const entitiesText = await cachedText("entities.ftm.json", artifact.url);
const entities = entitiesText
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const persons = new Map(
  entities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const occupancies = entities.filter(
  (entity) =>
    entity.schema === "Occupancy" &&
    (entity.properties.status ?? []).includes("current") &&
    entity.properties.constituency,
);

const members = [];
for (const [index, occupancy] of occupancies.entries()) {
  const rawDelegation = occupancy.properties.constituency[0];
  const delegation = DELEGATION_NAMES[rawDelegation];
  // Hong Kong, Macau, Taiwan and the armed forces have no postal geography.
  if (!delegation) continue;
  const holder = occupancy.properties.holder?.[0];
  const person = persons.get(holder);
  if (!person) throw new Error(`no person for occupancy ${occupancy.id}`);
  const names = person.properties.name ?? [];
  const chinese = names.find((name) => /[\u4e00-\u9fff]/.test(name));
  const name = chinese ?? names[0] ?? holder;
  members.push({
    id: `cn:npc:${holder}`,
    name,
    delegation,
    constituency: `${delegation} delegation`,
    sourceUrl:
      "https://www.opensanctions.org/datasets/cn_npc/",
  });
}

if (members.length !== 2548) {
  throw new Error(`expected 2,548 mainland deputies, got ${members.length}`);
}
if (new Set(members.map((member) => member.delegation)).size !== 31) {
  throw new Error("mainland deputies do not cover all 31 provincial delegations");
}

console.log("fetching GeoNames CN postcodes");
const geoZip = await cachedBuffer("CN.zip", "https://download.geonames.org/export/zip/CN.zip");
const geoText = unzip(geoZip, "CN.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{6}$/.test(code)) continue;
  const state = GEONAMES_STATE[cols[3]];
  if (!state) continue;
  const place = {
    locality: cols[2]?.trim() ?? "",
    district: cols[5]?.trim() ?? cols[2]?.trim() ?? "",
    state,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const districts = [...new Set(places.map((place) => place.district).filter(Boolean))];
  const states = [...new Set(places.map((place) => place.state))].sort();
  const localities = [...new Set(places.map((place) => place.locality).filter(Boolean))];
  if (!states.length) continue;
  postcodes[code] = {
    locality: localities[0] ?? districts[0] ?? states[0],
    localities: localities.slice(0, 5),
    districts,
    states,
  };
}

if (Object.keys(postcodes).length < 2000) {
  throw new Error(`expected >2,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 31) {
  throw new Error("postcode register does not cover all 31 mainland provinces");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions cn_npc (CC BY-NC 4.0), aggregated from the National People's Congress delegation pages; 14th NPC",
      note:
        "The NPC's own count was 2,839 sitting deputies in November 2026; this snapshot has 2,838, of which 2,548 are in the 31 mainland provincial delegations. The Hong Kong, Macau, Taiwan and armed-forces delegations (290 deputies) are not included because they have no postal geography. Party and portrait are not published in the source.",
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
      source: "GeoNames CN postal-code export (CC BY 4.0), county-level",
      note:
        "GeoNames carries about 2,300 county-level codes. Any other valid six-digit code is resolved to its province by its two-digit prefix.",
      prefixes: PREFIX_STATE,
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
      generatedAt: TODAY,
      source:
        "gov.cn and the NPC; the 14th NPC Standing Committee, verified 7 December 2026",
      note: "The State Council's ministers are not listed; only the President, Vice President, Premier and NPC Standing Committee Chairman are shown.",
      officials: GOVERNMENT,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.length} mainland NPC deputies, ${new Set(members.map((member) => member.delegation)).size} delegations, ${GOVERNMENT.length} government officials`,
);
