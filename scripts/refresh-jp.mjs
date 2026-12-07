// Refreshes the Japan snapshot.
//
//   node scripts/refresh-jp.mjs [--fresh]
//
// Sources:
//  - OpenSanctions jp_shugiin (289 district and 175 proportional members of the
//    House of Representatives, aggregated from the official Shugiin roster).
//  - The official House of Councillors roster (246 sitting members; 2 seats
//    vacant), parsed from sangiin.go.jp.
//  - GeoNames JP postcodes, aggregated by three-digit prefix. Twenty-seven
//    prefixes straddle prefectural borders; full postcodes under those prefixes
//    are kept as exceptions.
//
// A postcode resolves to its prefecture. For the House of Representatives the
// prefecture's single-member districts are all listed (the postcode does not
// identify the district), plus the proportional members for the prefecture's
// regional bloc. For the House of Councillors the prefecture's district members
// are listed, plus the 100 national proportional members.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "jp", "data");
const CACHE = join(HERE, ".cache", "jp");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PREFECTURES = {
  Hokkaido: "Hokkaido",
  Aomori: "Aomori",
  Iwate: "Iwate",
  Miyagi: "Miyagi",
  Akita: "Akita",
  Yamagata: "Yamagata",
  Fukushima: "Fukushima",
  Ibaraki: "Ibaraki",
  Tochigi: "Tochigi",
  Gunma: "Gunma",
  Saitama: "Saitama",
  Chiba: "Chiba",
  Tokyo: "Tokyo",
  Kanagawa: "Kanagawa",
  Niigata: "Niigata",
  Toyama: "Toyama",
  Ishikawa: "Ishikawa",
  Fukui: "Fukui",
  Yamanashi: "Yamanashi",
  Nagano: "Nagano",
  Gifu: "Gifu",
  Shizuoka: "Shizuoka",
  Aichi: "Aichi",
  Mie: "Mie",
  Shiga: "Shiga",
  Kyoto: "Kyoto",
  Osaka: "Osaka",
  Hyogo: "Hyogo",
  Nara: "Nara",
  Wakayama: "Wakayama",
  Tottori: "Tottori",
  Shimane: "Shimane",
  Okayama: "Okayama",
  Hiroshima: "Hiroshima",
  Yamaguchi: "Yamaguchi",
  Tokushima: "Tokushima",
  Kagawa: "Kagawa",
  Ehime: "Ehime",
  Kochi: "Kochi",
  Fukuoka: "Fukuoka",
  Saga: "Saga",
  Nagasaki: "Nagasaki",
  Kumamoto: "Kumamoto",
  Oita: "Oita",
  Miyazaki: "Miyazaki",
  Kagoshima: "Kagoshima",
  Okinawa: "Okinawa",
};

const GEONAMES_ADMIN1 = {
  "Aichi Ken": "Aichi",
  "Akita Ken": "Akita",
  "Aomori Ken": "Aomori",
  "Chiba Ken": "Chiba",
  "Ehime Ken": "Ehime",
  "Fukui Ken": "Fukui",
  "Fukuoka Ken": "Fukuoka",
  "Fukushima Ken": "Fukushima",
  "Gifu Ken": "Gifu",
  "Gumma Ken": "Gunma",
  "Hiroshima Ken": "Hiroshima",
  Hokkaido: "Hokkaido",
  "Hyogo Ken": "Hyogo",
  "Ibaraki Ken": "Ibaraki",
  "Ishikawa Ken": "Ishikawa",
  "Iwate Ken": "Iwate",
  "Kagawa Ken": "Kagawa",
  "Kagoshima Ken": "Kagoshima",
  "Kanagawa Ken": "Kanagawa",
  "Kochi Ken": "Kochi",
  "Kumamoto Ken": "Kumamoto",
  "Kyoto Fu": "Kyoto",
  "Mie Ken": "Mie",
  "Miyagi Ken": "Miyagi",
  "Miyazaki Ken": "Miyazaki",
  "Nagano Ken": "Nagano",
  "Nagasaki Ken": "Nagasaki",
  "Nara Ken": "Nara",
  "Niigata Ken": "Niigata",
  "Oita Ken": "Oita",
  "Okayama Ken": "Okayama",
  "Okinawa Ken": "Okinawa",
  "Osaka Fu": "Osaka",
  "Saga Ken": "Saga",
  "Saitama Ken": "Saitama",
  "Shiga Ken": "Shiga",
  "Shimane Ken": "Shimane",
  "Shizuoka Ken": "Shizuoka",
  "Tochigi Ken": "Tochigi",
  "Tokushima Ken": "Tokushima",
  "Tokyo To": "Tokyo",
  "Tottori Ken": "Tottori",
  "Toyama Ken": "Toyama",
  "Wakayama Ken": "Wakayama",
  "Yamagata Ken": "Yamagata",
  "Yamaguchi Ken": "Yamaguchi",
  "Yamanashi Ken": "Yamanashi",
};

const HC_PREFECTURES = {
  北海道: "Hokkaido",
  青森: "Aomori",
  岩手: "Iwate",
  宮城: "Miyagi",
  秋田: "Akita",
  山形: "Yamagata",
  福島: "Fukushima",
  茨城: "Ibaraki",
  栃木: "Tochigi",
  群馬: "Gunma",
  埼玉: "Saitama",
  千葉: "Chiba",
  東京: "Tokyo",
  神奈川: "Kanagawa",
  新潟: "Niigata",
  富山: "Toyama",
  石川: "Ishikawa",
  福井: "Fukui",
  山梨: "Yamanashi",
  長野: "Nagano",
  岐阜: "Gifu",
  静岡: "Shizuoka",
  愛知: "Aichi",
  三重: "Mie",
  滋賀: "Shiga",
  京都: "Kyoto",
  大阪: "Osaka",
  兵庫: "Hyogo",
  奈良: "Nara",
  和歌山: "Wakayama",
  鳥取: "Tottori",
  島根: "Shimane",
  岡山: "Okayama",
  広島: "Hiroshima",
  山口: "Yamaguchi",
  徳島: "Tokushima",
  香川: "Kagawa",
  愛媛: "Ehime",
  高知: "Kochi",
  福岡: "Fukuoka",
  佐賀: "Saga",
  長崎: "Nagasaki",
  熊本: "Kumamoto",
  大分: "Oita",
  宮崎: "Miyazaki",
  鹿児島: "Kagoshima",
  沖縄: "Okinawa",
};

const HC_COMBINED = {
  "鳥取・島根": ["Tottori", "Shimane"],
  "徳島・高知": ["Tokushima", "Kochi"],
};

const HC_PARTIES = {
  自民: "Liberal Democratic Party",
  立憲: "Constitutional Democratic Party",
  民主: "Democratic Party for the People",
  公明: "Komeito",
  維新: "Japan Innovation Party",
  参政: "Sanseitō",
  共産: "Japanese Communist Party",
  い党: "Inochi no Tō",
  保守: "Japanese Conservative Party",
  沖縄: "Okinawa Wind",
  みら: "Team Mirai",
  社民: "Social Democratic Party",
  無所属: "Independent",
};

const HR_PARTIES = {
  LDP: "Liberal Democratic Party",
  CDP: "Constitutional Democratic Party",
  DPFP: "Democratic Party for the People",
  JIP: "Japan Innovation Party",
  Komeito: "Komeito",
  SAN: "Sanseitō",
  Cen: "Centrist",
  MIRAI: "Team Mirai",
  JCP: "Japanese Communist Party",
  SDP: "Social Democratic Party",
  Ind: "Independent",
};

const BLOCS = {
  "Hokkaido Bloc": ["Hokkaido"],
  "Tohoku Bloc": ["Aomori", "Iwate", "Miyagi", "Akita", "Yamagata", "Fukushima"],
  "Kita Kanto Bloc": ["Ibaraki", "Tochigi", "Gunma", "Saitama"],
  "Minami Kanto Bloc": ["Chiba", "Kanagawa", "Yamanashi"],
  "Tokyo Bloc": ["Tokyo"],
  "Hokuriku-Shinetsu Bloc": ["Niigata", "Toyama", "Ishikawa", "Fukui", "Nagano"],
  "Tokai Bloc": ["Gifu", "Shizuoka", "Aichi", "Mie"],
  "Kinki Bloc": ["Shiga", "Kyoto", "Osaka", "Hyogo", "Nara", "Wakayama"],
  "Chugoku Bloc": ["Tottori", "Shimane", "Okayama", "Hiroshima", "Yamaguchi"],
  "Shikoku Bloc": ["Tokushima", "Kagawa", "Ehime", "Kochi"],
  "Kyushu Bloc": [
    "Fukuoka",
    "Saga",
    "Nagasaki",
    "Kumamoto",
    "Oita",
    "Miyazaki",
    "Kagoshima",
    "Okinawa",
  ],
};

const PREFECTURE_TO_BLOC = {};
for (const [bloc, prefectures] of Object.entries(BLOCS)) {
  for (const prefecture of prefectures) PREFECTURE_TO_BLOC[prefecture] = bloc;
}

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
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

console.log("fetching House of Representatives");
const hrEntities = await loadDataset("jp_shugiin");
const hrPersons = new Map(
  hrEntities.filter((entity) => entity.schema === "Person").map((entity) => [entity.id, entity]),
);
const hrOccupancies = hrEntities.filter(
  (entity) => entity.schema === "Occupancy" && (entity.properties.status ?? []).includes("current"),
);

const members = [];
let hrDistrict = 0;
let hrProportional = 0;
for (const occupancy of hrOccupancies) {
  const holder = occupancy.properties.holder?.[0];
  const person = hrPersons.get(holder);
  if (!person) throw new Error(`no person for ${occupancy.id}`);
  const constituency = occupancy.properties.constituency?.[0] ?? "";
  const partyCode = person.properties.political?.[0] ?? "Independent";
  const party = HR_PARTIES[partyCode] ?? partyCode;
  const sourceUrl =
    person.properties.sourceUrl?.[0] ??
    "https://www.shugiin.go.jp/Internet/itdb_english.nsf/html/statics/member/mem_t.htm";

  if (/ Bloc$/.test(constituency)) {
    if (!BLOCS[constituency]) throw new Error(`unknown bloc: ${constituency}`);
    hrProportional++;
    members.push({
      id: `jp:hr:${holder}`,
      name: person.properties.name?.[0] ?? holder,
      chamber: "representatives",
      kind: "proportional",
      constituency,
      prefecture: null,
      prefectures: [],
      bloc: constituency,
      party,
      sourceUrl,
    });
    continue;
  }

  const match = constituency.match(/^(.*?)\s+\d+(?:st|nd|rd|th)\s+district$/i);
  if (!match) throw new Error(`unparsed constituency: ${constituency}`);
  const prefecture = PREFECTURES[match[1]];
  if (!prefecture) throw new Error(`unknown prefecture: ${match[1]}`);
  hrDistrict++;
  members.push({
    id: `jp:hr:${holder}`,
    name: person.properties.name?.[0] ?? holder,
    chamber: "representatives",
    kind: "district",
    constituency,
    prefecture,
    prefectures: [prefecture],
    bloc: null,
    party,
    sourceUrl,
  });
}

if (hrOccupancies.length !== 464) {
  throw new Error(`expected 464 current Representatives, got ${hrOccupancies.length}`);
}
if (hrDistrict !== 289 || hrProportional !== 175) {
  throw new Error(`expected 289 district and 175 proportional, got ${hrDistrict}/${hrProportional}`);
}

console.log("fetching House of Councillors");
const current = await cachedText(
  "sangiin-current.htm",
  "https://www.sangiin.go.jp/japanese/joho1/kousei/giin/current/giin.htm",
);
const redirect = current.match(/location\.replace\("([^"]+)"\)/);
if (!redirect) throw new Error("could not find the current Sangiin session redirect");
const sessionUrl = `https://www.sangiin.go.jp${redirect[1]}`;
const sessionHtml = await cachedText(
  "sangiin-session.htm",
  sessionUrl,
);

const hcRows = [
  ...sessionHtml.matchAll(
    /<td><a href="\.\.\/profile\/(\d+)\.htm" class="Graylink">([\s\S]*?)<\/a><\/td>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>/g,
  ),
];
if (hcRows.length !== 246) {
  throw new Error(`expected 246 current Councillors, got ${hcRows.length}`);
}

let hcDistrict = 0;
let hcProportional = 0;
for (const [, profile, rawName, , partyJa, constituencyJa] of hcRows) {
  const name = rawName
    .split(/<BR>/i)[0]
    .replace(/[\s\u3000]+/g, " ")
    .trim();
  if (name.includes("\uFFFD")) throw new Error(`corrupt name in profile ${profile}`);
  const party = HC_PARTIES[partyJa] ?? partyJa;
  const constituency = constituencyJa.trim();
  const sourceUrl = `https://www.sangiin.go.jp/japanese/joho1/kousei/giin/profile/${profile}.htm`;

  if (constituency === "比例") {
    hcProportional++;
    members.push({
      id: `jp:hc:${profile}`,
      name,
      chamber: "councillors",
      kind: "proportional",
      constituency: "Proportional",
      prefecture: null,
      prefectures: [],
      bloc: null,
      party,
      sourceUrl,
    });
    continue;
  }

  const combined = HC_COMBINED[constituency];
  if (combined) {
    hcDistrict++;
    members.push({
      id: `jp:hc:${profile}`,
      name,
      chamber: "councillors",
      kind: "district",
      constituency: combined.join("–"),
      prefecture: null,
      prefectures: combined,
      bloc: null,
      party,
      sourceUrl,
    });
    continue;
  }

  const prefecture = HC_PREFECTURES[constituency];
  if (!prefecture) throw new Error(`unknown Councillor constituency: ${constituency}`);
  hcDistrict++;
  members.push({
    id: `jp:hc:${profile}`,
    name,
    chamber: "councillors",
    kind: "district",
    constituency: prefecture,
    prefecture,
    prefectures: [prefecture],
    bloc: null,
    party,
    sourceUrl,
  });
}

if (hcDistrict !== 146 || hcProportional !== 100) {
  throw new Error(`expected 146 district and 100 proportional, got ${hcDistrict}/${hcProportional}`);
}

const coveredPrefectures = new Set();
for (const member of members) {
  if (member.kind !== "district") continue;
  for (const prefecture of member.prefectures) coveredPrefectures.add(prefecture);
}
if (coveredPrefectures.size !== 47) {
  throw new Error(`expected all 47 prefectures covered, got ${coveredPrefectures.size}`);
}

const executive = {
  generatedAt: TODAY,
  source:
    "Prime Minister's Office of Japan, List of Ministers (Takaichi Reshuffled Cabinet, 2 November 2026)",
  note:
    "The Prime Minister and the 18 cabinet ministers are listed. State ministers, parliamentary vice-ministers and the Emperor are not included.",
  officials: [
    ["TAKAICHI Sanae", "Prime Minister", "Liberal Democratic Party"],
    ["FUJII Hisayuki", "Minister for Internal Affairs and Communications", "Liberal Democratic Party"],
    ["YAMASHITA Takashi", "Minister of Justice", "Liberal Democratic Party"],
    ["MOTEGI Toshimitsu", "Minister for Foreign Affairs", "Liberal Democratic Party"],
    ["KATAYAMA Satsuki", "Minister of Finance", "Liberal Democratic Party"],
    [
      "SEKI Yoshihiro",
      "Minister of Education, Culture, Sports, Science and Technology",
      "Liberal Democratic Party",
    ],
    ["UENO Kenichiro", "Minister of Health, Labour and Welfare", "Liberal Democratic Party"],
    ["TAKEBE Arata", "Minister of Agriculture, Forestry and Fisheries", "Liberal Democratic Party"],
    ["AKAZAWA Ryosei", "Minister of Economy, Trade and Industry", "Liberal Democratic Party"],
    [
      "IBAYASHI Tatsunori",
      "Minister of Land, Infrastructure, Transport and Tourism",
      "Liberal Democratic Party",
    ],
    ["SASAGAWA Hiroyoshi", "Minister of the Environment", "Liberal Democratic Party"],
    ["KOIZUMI Shinjiro", "Minister of Defense", "Liberal Democratic Party"],
    ["KIHARA Minoru", "Chief Cabinet Secretary", "Liberal Democratic Party"],
    ["FURUKAWA Toshiharu", "Minister for Digital Transformation", "Liberal Democratic Party"],
    ["HOSONO Goshi", "Minister for Disaster Management and Reconstruction", "Liberal Democratic Party"],
    [
      "HANASHI Yasuhiro",
      "Chairperson of the National Public Safety Commission",
      "Liberal Democratic Party",
    ],
    [
      "NAKATSUKA Hiroshi",
      "Minister of State for Policies Related to Children, Declining Birthrate and Youth Empowerment",
      "Japan Innovation Party",
    ],
    [
      "KIUCHI Minoru",
      "Minister in charge of Japan's Growth Strategy and Economic and Fiscal Policy",
      "Liberal Democratic Party",
    ],
    ["ONODA Kimi", "Minister in charge of Economic Security", "Liberal Democratic Party"],
  ].map(([name, role, party]) => ({
    name,
    role,
    party,
    sourceUrl: "https://japan.kantei.go.jp/105/meibo/daijin/index.html",
  })),
};

console.log("fetching GeoNames JP postcodes");
const geoZip = await cachedBuffer("JP.zip", "https://download.geonames.org/export/zip/JP.zip");
const geoText = unzip(geoZip, "JP.txt").toString("utf8");
const fullPostcodes = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const match = cols[1]?.match(/^(\d{3})-(\d{4})$/);
  if (!match) continue;
  const rawPrefecture = cols[3]?.trim();
  const prefecture = GEONAMES_ADMIN1[rawPrefecture];
  if (!prefecture) continue;
  const code = `${match[1]}-${match[2]}`;
  if (!fullPostcodes.has(code)) {
    fullPostcodes.set(code, {
      code,
      prefix: match[1],
      prefecture,
      locality: cols[2]?.trim() ?? "",
      city: cols[5]?.trim() ?? "",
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
  bucket.counts.set(entry.prefecture, (bucket.counts.get(entry.prefecture) ?? 0) + 1);
  if (entry.locality) {
    if (!bucket.localities.has(entry.prefecture)) bucket.localities.set(entry.prefecture, []);
    const list = bucket.localities.get(entry.prefecture);
    if (!list.includes(entry.locality) && list.length < 8) list.push(entry.locality);
  }
  if (!bucket.samples.has(entry.prefecture)) bucket.samples.set(entry.prefecture, entry.code);
}

const prefixes = {};
const exceptions = {};
let ambiguous = 0;
for (const [prefix, bucket] of [...prefixRows.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const ranked = [...bucket.counts.entries()].sort((a, b) => b[1] - a[1]);
  const prefecture = ranked[0][0];
  const localities = [];
  for (const [candidate] of ranked) {
    for (const locality of bucket.localities.get(candidate) ?? []) {
      if (!localities.includes(locality) && localities.length < 5) localities.push(locality);
    }
  }
  prefixes[prefix] = {
    prefecture,
    localities,
    sample: bucket.samples.get(prefecture),
    ambiguous: ranked.length > 1,
  };
  if (ranked.length > 1) {
    ambiguous++;
    for (const entry of fullPostcodes.values()) {
      if (entry.prefix !== prefix) continue;
      exceptions[entry.code] = {
        prefecture: entry.prefecture,
        locality: entry.locality || entry.city || entry.prefecture,
      };
    }
  }
}

if (Object.keys(prefixes).length !== 951) {
  throw new Error(`expected 951 postcode prefixes, got ${Object.keys(prefixes).length}`);
}
if (ambiguous !== 27) {
  throw new Error(`expected 27 cross-prefecture prefixes, got ${ambiguous}`);
}
if (Object.keys(exceptions).length < 1000) {
  throw new Error(`expected at least 1,000 exceptions, got ${Object.keys(exceptions).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenSanctions jp_shugiin (House of Representatives, from the official Shugiin roster) and the official House of Councillors roster (sangiin.go.jp)",
      note:
        "464 sitting Representatives (289 district, 175 proportional; 1 seat vacant) and 246 sitting Councillors (146 district, 100 proportional; 2 seats vacant). Chamber presidents sit outside their party caucuses and are shown as independents.",
      blocs: PREFECTURE_TO_BLOC,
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
      source: "GeoNames JP postal-code export (CC BY 4.0), aggregated by three-digit prefix",
      note:
        "Japanese postcodes are seven digits. The first three identify the delivery area and normally resolve to one prefecture; 27 prefixes straddle a prefectural border and keep full-postcode exceptions.",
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
  `wrote ${Object.keys(prefixes).length} prefixes, ${Object.keys(exceptions).length} exceptions, ${hrDistrict} district + ${hrProportional} proportional Representatives, ${hcDistrict} district + ${hcProportional} proportional Councillors, ${executive.officials.length} government officials`,
);
