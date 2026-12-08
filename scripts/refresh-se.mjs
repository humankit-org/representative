// Builds Sweden's snapshots from live sources.
//
//   node scripts/refresh-se.mjs [--fresh]
//
// Sources:
//   - GeoNames SE postal codes (CC BY 4.0) for postcode -> postort and, where
//     present, municipality code
//   - Postort-Kommun-Lan.csv for a second postort -> municipality signal
//   - mackan.eu Kommunkollen (Lantmäteriet boundaries) for a third,
//     geometry-based signal; the three are combined by majority vote
//   - SCB/Valmyndigheten municipality names from the open GeoJSON
//   - Valmyndigheten 2026 constituency pages (via valresultatet.se) for
//     municipality -> Riksdag constituency
//   - Riksdagen open data for current members
//   - Government.se and Wikidata for the cabinet and the King
//   - Valmyndigheten's current MEP list; the outgoing member is removed
//
// Cached responses live in scripts/.cache/se/ and are reused unless --fresh is
// passed. The script refuses to write a partial snapshot.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const OUT = join(ROOT, "src", "countries", "se", "data");
const EU_OUT = join(ROOT, "src", "countries", "eu", "data");
const CACHE = join(HERE, ".cache", "se");
const GENERATED_AT = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const UA = "representative/0.1";

const GEONAMES = "https://download.geonames.org/export/zip/SE.zip";
const MUNICIPALITIES =
  "https://raw.githubusercontent.com/okfse/sweden-geojson/master/swedish_municipalities.geojson";
const POSTORT_MAP =
  "https://raw.githubusercontent.com/Axelsson2000/data/master/Postort-Kommun-Lan.csv";
const MACKAN = "https://mackan.eu/tools/kommunkollen/api/";
const VALKRETS_INDEX = "https://www.valresultatet.se/val/2026/valkrets/";
const RIKSDAG = "https://data.riksdagen.se/personlista/?utformat=json";
const MEPS =
  "https://www.val.se/valresultat-och-statistik/eu-val/nuvarande-och-avgangna-ledamoter";

const COUNTY_NAMES = {
  "01": "Stockholms län",
  "03": "Uppsala län",
  "04": "Södermanlands län",
  "05": "Östergötlands län",
  "06": "Jönköpings län",
  "07": "Kronobergs län",
  "08": "Kalmar län",
  "09": "Gotlands län",
  "10": "Blekinge län",
  "12": "Skåne län",
  "13": "Hallands län",
  "14": "Västra Götalands län",
  "17": "Värmlands län",
  "18": "Örebro län",
  "19": "Västmanlands län",
  "20": "Dalarnas län",
  "21": "Gävleborgs län",
  "22": "Västernorrlands län",
  "23": "Jämtlands län",
  "24": "Västerbottens län",
  "25": "Norrbottens län",
};

const PARTY_NAMES = {
  S: "Socialdemokraterna",
  M: "Moderaterna",
  SD: "Sverigedemokraterna",
  C: "Centerpartiet",
  V: "Vänsterpartiet",
  KD: "Kristdemokraterna",
  MP: "Miljöpartiet de gröna",
  L: "Liberalerna",
};

const EP_GROUPS = {
  S: "S&D",
  M: "EPP",
  SD: "ECR",
  C: "Renew",
  V: "The Left",
  KD: "EPP",
  MP: "Greens/EFA",
  L: "Renew",
};

// Kristersson II cabinet, 4 December 2026. Party affiliation from the cabinet
// table; names and roles were captured from Government.se.
const MINISTER_PARTIES = {
  "Ulf Kristersson": "M",
  "Anna Tenje": "M",
  "Elisabeth Thand Ringqvist": "C",
  "Carl-Oskar Bohlin": "M",
  "Emma Ytterell": "C",
  "Niels Paarup-Petersen": "C",
  "Nike Örbrink": "KD",
  "Pål Jonson": "M",
  "Tobias Karlström": "KD",
  "Simona Mohamsson": "L",
  "Lotta Edholm": "L",
  "Romina Pourmokhtari": "L",
  "Magnus Demervall": "C",
  "Elisabeth Svantesson": "M",
  "Niklas Wykman": "M",
  "Ebba Busch": "KD",
  "Johan Forssell": "M",
  "Lina Nordquist": "L",
  "Jakob Forssmed": "KD",
  "Jessica Rosencrantz": "M",
  "Gunnar Strömmer": "M",
  "Benjamin Dousa": "M",
  "Peter Kullgren": "KD",
  "Hanna Mattsson Wagenius": "C",
  "Parisa Liljestrand": "M",
};

const CITY_FIXES = {
  "Mlamö": "Malmö",
  "Klagerup": "Klågerup",
  "örebro": "Örebro",
};

// Captured from Government.se on 4 December 2026. Government.se began
// returning 403 to scripted requests during development, so the cabinet is a
// checked-in snapshot rather than a live scrape. Update it when the government
// changes.
const GOVERNMENT_SNAPSHOT = [
  ["/government-of-sweden/prime-ministers-office/ulf-kristersson/", "Ulf Kristersson", "Prime Minister"],
  ["/government-of-sweden/prime-ministers-office/anna-tenje/", "Anna Tenje", "Minister for EU Affairs"],
  ["/government-of-sweden/ministry-of-climate-and-enterprise/elisabeth-thand-ringqvist/", "Elisabeth Thand Ringqvist", "Minister for Business and Industry, and Deputy Prime Minister"],
  ["/government-of-sweden/ministry-of-climate-and-enterprise/carl-oskar-bohlin/", "Carl-Oskar Bohlin", "Minister for Energy"],
  ["/government-of-sweden/ministry-of-climate-and-enterprise/emma-ytterell/", "Emma Ytterell", "Minister for Environment and Climate"],
  ["/government-of-sweden/ministry-of-culture/niels-paarup-petersen/", "Niels Paarup-Petersen", "Minister for Culture and Democracy"],
  ["/government-of-sweden/ministry-of-culture/nike-orbrink/", "Nike Örbrink", "Minister for Children and Sport"],
  ["/government-of-sweden/ministry-of-defence/pal-jonson/", "Pål Jonson", "Minister for Defence"],
  ["/government-of-sweden/ministry-of-defence/tobias-karlstrom/", "Tobias Karlström", "Minister for Civil Defence"],
  ["/government-of-sweden/ministry-of-education-and-research/simona-mohamsson/", "Simona Mohamsson", "Minister for Education"],
  ["/government-of-sweden/ministry-of-education-and-research/lotta-edholm/", "Lotta Edholm", "Minister for Higher Education and Research"],
  ["/government-of-sweden/ministry-of-education-and-research/romina-pourmokhtari/", "Romina Pourmokhtari", "Minister for Integration and Gender Equality"],
  ["/government-of-sweden/ministry-of-employment/magnus-demervall/", "Magnus Demervall", "Minister for Employment"],
  ["/government-of-sweden/ministry-of-finance/elisabeth-svantesson/", "Elisabeth Svantesson", "Minister for Finance"],
  ["/government-of-sweden/ministry-of-finance/niklas-wykman/", "Niklas Wykman", "Minister for Financial Markets"],
  ["/government-of-sweden/ministry-for-foreign-affairs/ebba-busch/", "Ebba Busch", "Minister for Foreign Affairs"],
  ["/government-of-sweden/ministry-for-foreign-affairs/johan-forssell/", "Johan Forssell", "Minister for International Development Cooperation and Foreign Trade"],
  ["/government-of-sweden/ministry-of-health-and-social-affairs/lina-nordquist/", "Lina Nordquist", "Minister for Social Affairs and Public Health"],
  ["/government-of-sweden/ministry-of-health-and-social-affairs/jakob-forssmed/", "Jakob Forssmed", "Minister for Health Care and Older People"],
  ["/government-of-sweden/ministry-of-health-and-social-affairs/jessica-rosencrantz/", "Jessica Rosencrantz", "Minister for Social Security"],
  ["/government-of-sweden/ministry-of-justice/gunnar-strommer/", "Gunnar Strömmer", "Minister for Justice"],
  ["/government-of-sweden/ministry-of-justice/benjamin-dousa/", "Benjamin Dousa", "Minister for Migration"],
  ["/government-of-sweden/ministry-of-rural-affairs-and-infrastructure/peter-kullgren/", "Peter Kullgren", "Minister for Agriculture and Forestry"],
  ["/government-of-sweden/ministry-of-rural-affairs-and-infrastructure/hanna-mattsson-wagenius/", "Hanna Mattsson Wagenius", "Minister for Rural Affairs"],
  ["/government-of-sweden/ministry-of-rural-affairs-and-infrastructure/parisa-liljestrand/", "Parisa Liljestrand", "Minister for Infrastructure and Housing"],
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, kind = "text", timeout = 60_000) {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": UA,
          accept: kind === "json" ? "application/json" : "*/*",
        },
        signal: AbortSignal.timeout(timeout),
      });
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`${response.status} from ${url}`);
        await sleep(1500 * attempt);
        continue;
      }
      if (!response.ok) throw new Error(`${response.status} from ${url}`);
      if (kind === "json") return await response.json();
      if (kind === "buffer") return Buffer.from(await response.arrayBuffer());
      return await response.text();
    } catch (error) {
      lastError = error;
      await sleep(1000 * attempt);
    }
  }
  throw lastError;
}

async function cached(name, url, kind = "text", timeout = 60_000) {
  const file = join(CACHE, name);
  if (!FRESH) {
    try {
      const data = await readFile(file);
      if (kind === "json") return JSON.parse(data.toString("utf8"));
      if (kind === "buffer") return data;
      return data.toString("utf8");
    } catch {
      // fall through to fetch
    }
  }
  const data = await fetchWithRetry(url, kind, timeout);
  await mkdir(dirname(file), { recursive: true });
  if (kind === "json") await writeFile(file, JSON.stringify(data));
  else if (kind === "buffer") await writeFile(file, data);
  else await writeFile(file, data);
  return data;
}

function unzipEntry(buffer, wanted) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("ZIP end-of-central-directory not found");

  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("Bad ZIP central-directory entry");
    }
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (name === wanted) {
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const data = buffer.subarray(dataStart, dataStart + compressedSize);
      if (method === 0) return data;
      if (method === 8) return inflateRawSync(data);
      throw new Error(`Unsupported ZIP compression method ${method}`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  throw new Error(`ZIP entry ${wanted} not found`);
}

function decodeEntities(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—");
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function titleCase(value) {
  return value
    .toLocaleLowerCase("sv-SE")
    .replace(/(^|[\s-])(\p{L})/gu, (_, prefix, letter) => prefix + letter.toLocaleUpperCase("sv-SE"));
}

function normalizePlace(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// --- fetch and parse ---------------------------------------------------------

const [zip, municipalityGeo, postortCsv, valkretsIndex, riksdag, mepHtml] =
  await Promise.all([
    cached("SE.zip", GEONAMES, "buffer"),
    cached("municipalities.geojson", MUNICIPALITIES, "json"),
    cached("postort-kommun.csv", POSTORT_MAP),
    cached("valkrets-index.html", VALKRETS_INDEX),
    cached("riksdag.json", RIKSDAG, "json", 120_000),
    cached("meps.html", MEPS),
  ]);

const municipalityInfo = new Map();
const municipalityByName = new Map();
for (const feature of municipalityGeo.features) {
  const code = feature.properties.id;
  const name = feature.properties.kom_namn;
  const lanCode = feature.properties.lan_code;
  const county = COUNTY_NAMES[lanCode];
  if (!county) throw new Error(`Unknown county code ${lanCode} for ${name}`);
  municipalityInfo.set(code, { code, name, county });
  municipalityByName.set(name, code);
}
if (municipalityInfo.size !== 290) {
  throw new Error(`Expected 290 municipalities, got ${municipalityInfo.size}`);
}

const postortByKey = new Map();
for (const line of postortCsv.replace(/^\uFEFF/, "").split(/\r?\n/).slice(1)) {
  if (!line.trim()) continue;
  const cells = line.split(",");
  if (cells.length < 8) throw new Error(`Bad postort row: ${line}`);
  postortByKey.set(normalizePlace(cells[0]), cells[3]);
}
if (postortByKey.size < 1_700) {
  throw new Error(`Expected >1,700 postorts in the postort map, got ${postortByKey.size}`);
}

async function loadMackan(postcodes) {
  const file = join(CACHE, "mackan.json");
  if (!FRESH) {
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      // fall through to the API
    }
  }

  const results = {};
  const chunks = [];
  for (let i = 0; i < postcodes.length; i += 500) {
    chunks.push(postcodes.slice(i, i + 500));
  }
  for (let i = 0; i < chunks.length; i += 1) {
    let response = null;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      response = await fetch(MACKAN, {
        method: "POST",
        headers: {
          "user-agent": UA,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ batch: chunks[i].join("\n"), type: "postnummer" }),
      });
      if (response.status === 429) {
        await sleep(60_000);
        continue;
      }
      if (!response.ok) {
        await sleep(2000 * attempt);
        continue;
      }
      break;
    }
    if (!response?.ok) throw new Error(`mackan.eu batch ${i + 1} failed`);
    const data = await response.json();
    for (const item of data.results ?? []) results[item.postnummer] = item;
    await sleep(1100);
  }
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify(results));
  return results;
}

// --- postcodes ---------------------------------------------------------------

const seText = unzipEntry(zip, "SE.txt").toString("utf8");
const geoRows = seText.split(/\r?\n/).filter(Boolean).map((line) => line.split("\t"));
if (geoRows.length !== 18_887) {
  throw new Error(`Expected 18,887 GeoNames rows, got ${geoRows.length}`);
}

const apiByPostcode = await loadMackan(
  geoRows.map((row) => row[1].replace(/\s+/g, "")),
);

const postcodes = {};
const postcodeRows = [];

for (const row of geoRows) {
  const [, postcodeRaw, placeRaw, , , , admin2] = row;
  const postcode = postcodeRaw.replace(/\s+/g, "");
  if (!/^\d{5}$/.test(postcode)) throw new Error(`Bad postcode ${postcodeRaw}`);

  const api = apiByPostcode[postcode] ?? null;
  const adminCode = admin2?.trim() || null;
  const csvCode = postortByKey.get(normalizePlace(CITY_FIXES[placeRaw] ?? placeRaw)) ?? null;

  const votes = new Map();
  for (const code of [adminCode, csvCode, api?.kommunkod].filter(Boolean)) {
    votes.set(code, (votes.get(code) ?? 0) + 1);
  }
  let municipalityCode = null;
  let best = 0;
  for (const [code, count] of votes) {
    if (count > best) {
      municipalityCode = code;
      best = count;
    }
  }
  if (!municipalityCode) throw new Error(`No municipality for ${postcode} (${placeRaw})`);
  let method = best >= 2 ? "majority" : api?.kommunkod ? "api" : csvCode ? "postort" : "admin2";
  if (best === 1) {
    municipalityCode = api?.kommunkod ?? csvCode ?? adminCode;
  }

  const info = municipalityInfo.get(municipalityCode);
  if (!info) throw new Error(`Municipality ${municipalityCode} for ${postcode} is not current`);
  const place = api?.postort
    ? titleCase(api.postort)
    : CITY_FIXES[placeRaw] ?? titleCase(placeRaw);

  postcodes[postcode] = {
    city: place,
    municipality: info.name,
    municipalityCode,
    county: info.county,
  };
  postcodeRows.push({ postcode, municipalityCode, csvCode, method });
}
if (Object.keys(postcodes).length !== 18_887) {
  throw new Error(`Expected 18,887 postcodes, got ${Object.keys(postcodes).length}`);
}

// Ensure every municipality is reachable. A few GeoNames rows carry a stale
// municipality code, and duplicate postort names can defeat the vote; the
// postort -> municipality table is the tie-breaker of last resort.
let corrected = 0;
let changed = true;
while (changed) {
  changed = false;
  const seen = new Set(postcodeRows.map((row) => row.municipalityCode));
  const missing = [...municipalityInfo.keys()].filter((code) => !seen.has(code));
  if (missing.length === 0) break;
  for (const code of missing) {
    const rows = postcodeRows.filter((row) => row.csvCode === code);
    if (rows.length === 0) continue;
    const info = municipalityInfo.get(code);
    for (const row of rows) {
      row.municipalityCode = code;
      row.method = "postort-correction";
      const entry = postcodes[row.postcode];
      entry.municipality = info.name;
      entry.municipalityCode = code;
      entry.county = info.county;
      corrected += 1;
    }
    changed = true;
  }
}
const seenMunicipalities = new Set(postcodeRows.map((row) => row.municipalityCode));
if (seenMunicipalities.size !== 290) {
  const missing = [...municipalityInfo.keys()].filter((code) => !seenMunicipalities.has(code));
  throw new Error(`No postcodes for municipalities: ${missing.join(", ")}`);
}

const methodCounts = {};
for (const row of postcodeRows) {
  methodCounts[row.method] = (methodCounts[row.method] ?? 0) + 1;
}


// --- constituencies ----------------------------------------------------------

const valkretsLinks = [...new Set(
  [...valkretsIndex.matchAll(/href="(\/val\/2026\/valkrets\/[^"]+)"/g)].map((match) => match[1]),
)];
if (valkretsLinks.length !== 29) {
  throw new Error(`Expected 29 constituency links, got ${valkretsLinks.length}`);
}

const municipalityToConstituency = new Map();
const constituencyNames = new Set();

for (const link of valkretsLinks) {
  const slug = link.replace(/\/$/, "").split("/").pop();
  const html = await cached(`valkrets/${slug}.html`, `https://www.valresultatet.se${link}`);
  const heading = stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  const constituency = heading.replace(/^Valresultat\s+/, "").replace(/\s+2026$/, "").trim();
  if (!constituency) throw new Error(`No constituency name for ${link}`);
  constituencyNames.add(constituency);

  const links = [...html.matchAll(/href="\/val\/2026\/kommun\/[^"]+"[^>]*>([^<]+)<\/a>/g)]
    .map((match) => stripTags(match[1]));
  const uniqueNames = [...new Set(links)];
  if (uniqueNames.length === 0) {
    const single = {
      "Gotlands län": "Gotland",
      "Göteborgs kommun": "Göteborg",
      "Malmö kommun": "Malmö",
      "Stockholms kommun": "Stockholm",
    }[constituency];
    if (single) uniqueNames.push(single);
  }
  if (uniqueNames.length === 0) throw new Error(`No municipalities for ${constituency}`);

  for (const name of uniqueNames) {
    const code = municipalityByName.get(name);
    if (!code) throw new Error(`Unknown municipality "${name}" in ${constituency}`);
    const previous = municipalityToConstituency.get(code);
    if (previous && previous !== constituency) {
      throw new Error(`Municipality ${name} is in both ${previous} and ${constituency}`);
    }
    municipalityToConstituency.set(code, constituency);
  }
}
if (municipalityToConstituency.size !== 290) {
  throw new Error(
    `Expected 290 municipality->constituency rows, got ${municipalityToConstituency.size}`,
  );
}
if (constituencyNames.size !== 29) {
  throw new Error(`Expected 29 constituencies, got ${constituencyNames.size}`);
}

// Attach the constituency to every postcode.
for (const entry of Object.values(postcodes)) {
  const constituency = municipalityToConstituency.get(entry.municipalityCode);
  if (!constituency) throw new Error(`No constituency for ${entry.municipalityCode}`);
  entry.constituency = constituency;
}

// --- Riksdag -----------------------------------------------------------------

const people = riksdag.personlista?.person ?? [];
if (people.length !== 348) {
  throw new Error(`Expected 348 current Riksdag members, got ${people.length}`);
}

function emailOf(person) {
  for (const item of person.personuppgift?.uppgift ?? []) {
    if (item.typ !== "eadress") continue;
    const value = item.uppgift?.[0];
    if (typeof value === "string") return value.replace("[på]", "@");
  }
  return null;
}

const members = people
  .map((person) => {
    const status = person.status ?? "";
    const substitute =
      status.includes("statsrådsersättare") || status === "Tjänstgörande ersättare";
    return {
      id: person.hangar_guid,
      intressentId: person.intressent_id,
      name: `${person.tilltalsnamn} ${person.efternamn}`.trim(),
      party: PARTY_NAMES[person.parti] ?? person.parti,
      partyShort: person.parti,
      constituency: person.valkrets,
      substitute,
      email: emailOf(person),
      photoUrl: person.bild_url_192 ?? null,
      sourceUrl: person.person_url_xml ?? null,
    };
  })
  .sort(
    (a, b) =>
      (a.constituency ?? "").localeCompare(b.constituency ?? "", "sv") ||
      a.name.localeCompare(b.name, "sv"),
  );

const memberConstituencies = new Set(members.map((member) => member.constituency));
if (memberConstituencies.size !== 29) {
  throw new Error(`Expected members in 29 constituencies, got ${memberConstituencies.size}`);
}
for (const constituency of memberConstituencies) {
  if (!constituencyNames.has(constituency)) {
    throw new Error(`Unknown Riksdag constituency ${constituency}`);
  }
}

// --- government --------------------------------------------------------------

const governmentEntries = GOVERNMENT_SNAPSHOT.map(([href, name, role]) => {
  const partyCode = MINISTER_PARTIES[name];
  if (!partyCode) throw new Error(`No party for minister ${name}`);
  return {
    id: href.replace(/^\/government-of-sweden\//, "").replace(/\/$/, "").replace(/\//g, "-"),
    name,
    role,
    party: PARTY_NAMES[partyCode],
    partyShort: partyCode,
    photoUrl: null,
    sourceUrl: `https://www.government.se${href}`,
  };
});
if (governmentEntries.length !== 25) {
  throw new Error(`Expected 25 ministers, got ${governmentEntries.length}`);
}
if (!governmentEntries.some((minister) => minister.name === "Ulf Kristersson")) {
  throw new Error("No Prime Minister in the cabinet");
}
const partyCounts = {};
for (const minister of governmentEntries) {
  partyCounts[minister.partyShort] = (partyCounts[minister.partyShort] ?? 0) + 1;
}
const expectedPartyCounts = { M: 11, C: 5, KD: 5, L: 4 };
for (const [party, count] of Object.entries(expectedPartyCounts)) {
  if (partyCounts[party] !== count) {
    throw new Error(`Expected ${count} ${party} ministers, got ${partyCounts[party] ?? 0}`);
  }
}

const kingQuery = `SELECT ?monarch ?monarchLabel ?image WHERE {
  wd:Q34 wdt:P35 ?monarch .
  OPTIONAL { ?monarch wdt:P18 ?image }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,sv". }
}`;
const kingData = await cached(
  "king.json",
  `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(kingQuery)}`,
  "json",
);
const kingBindings = kingData.results?.bindings ?? [];
if (kingBindings.length !== 1) {
  throw new Error(`Expected exactly one Swedish monarch, got ${kingBindings.length}`);
}
const kingBinding = kingBindings[0];
const kingName = kingBinding.monarchLabel.value.replace(/ of Sweden$/, "");
const king = {
  name: kingName,
  wikidataId: kingBinding.monarch.value.split("/").pop(),
  photoUrl: kingBinding.image
    ? `${kingBinding.image.value.replace(/^http:/, "https:")}${kingBinding.image.value.includes("?") ? "&" : "?"}width=330`
    : null,
  sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(kingName.replace(/ /g, "_"))}`,
};

// --- European Parliament -----------------------------------------------------

const mepTable = mepHtml.match(
  /Lista över nuvarande ledamöter[\s\S]*?<table[^>]*>([\s\S]*?)<\/table>/,
)?.[1];
if (!mepTable) throw new Error("No current MEP table found");
const mepRows = [...mepTable.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
  .map((row) => [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) => stripTags(cell[1])))
  .filter((cells) => cells.length >= 2);
const outgoingMeps = new Set(["Emma Ytterell"]);
const meps = mepRows
  .filter(([party, name]) => !outgoingMeps.has(name))
  .map(([party, name]) => {
    const canonical = PARTY_NAMES[party] ?? party;
    const group = EP_GROUPS[party];
    if (!group) throw new Error(`No EP group for ${party} (${name})`);
    return { id: name.toLocaleLowerCase("sv").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-"), name, party: canonical, epGroup: group };
  });
if (meps.length !== 20) {
  throw new Error(`Expected 20 sitting Swedish MEPs, got ${meps.length}`);
}

// --- write -------------------------------------------------------------------

const postcodeFile = {
  generatedAt: GENERATED_AT,
  source:
    "GeoNames SE postal codes (CC BY 4.0); Postort-Kommun-Lan; mackan.eu Kommunkollen (Lantmäteriet boundaries); Valmyndigheten 2026 constituencies",
  postcodes,
};

const riksdagFile = {
  generatedAt: GENERATED_AT,
  source: "Riksdagen open data — current members",
  period: "2026–2030",
  note:
    "The Speaker, Andreas Norlén, is not included in the open-data person list; 348 sitting members are shown.",
  members,
};

const executiveFile = {
  generatedAt: GENERATED_AT,
  source: "Government.se (cabinet); Wikidata P35 (monarch)",
  king,
  ministers: governmentEntries,
};

const mepFile = {
  generatedAt: GENERATED_AT,
  source:
    "https://www.val.se/valresultat-och-statistik/eu-val/nuvarande-och-avgangna-ledamoter",
  note:
    "Emma Ytterell resigned on 3 December 2026; her Centre Party seat was in transition at snapshot time, so 20 sitting MEPs are shown.",
  meps,
};

await mkdir(OUT, { recursive: true });
await mkdir(EU_OUT, { recursive: true });
await writeFile(join(OUT, "postcodes.json"), JSON.stringify(postcodeFile, null, 2) + "\n");
await writeFile(join(OUT, "riksdag.json"), JSON.stringify(riksdagFile, null, 2) + "\n");
await writeFile(join(OUT, "executive.json"), JSON.stringify(executiveFile, null, 2) + "\n");
await writeFile(join(EU_OUT, "meps-se.json"), JSON.stringify(mepFile, null, 2) + "\n");

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes ` +
    `(${Object.entries(methodCounts).map(([method, count]) => `${count} ${method}`).join(", ")}), ` +
    `${municipalityToConstituency.size} municipalities in ${constituencyNames.size} constituencies, ` +
    `${members.length} Riksdag members, ${governmentEntries.length} ministers, ` +
    `${meps.length} sitting MEPs, King ${king.name}`,
);
