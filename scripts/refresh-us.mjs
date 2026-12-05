// Regenerates the United States snapshots.
//
//   node scripts/refresh-us.mjs
//   node scripts/refresh-party-logos.mjs   (party logos)
//
// Sources:
//   Census        ZCTA -> 119th congressional district
//   Census        ZCTA -> 2024 state senate / state house districts
//   Census        ZCTA -> county and place
//   Census        ZCTA centroids and county FIPS (for best-effort local lookups)
//   Open States   current state legislators, and municipal mayors
//   House Clerk   current House roster (including delegates)
//   U.S. Senate   current Senate roster
//   Congress.gov  member photos (API key from .env)
//   Wikipedia     current governors
//   Wikidata      President and Vice President

import { writeFile, mkdir, readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "us", "data");
const CACHE = join(HERE, ".cache", "us");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const CENSUS = "https://www2.census.gov/geo/docs/maps-data/data/rel2020";
const CD_FILE = `${CENSUS}/cd-sld/tab20_cd11920_zcta520_natl.txt`;
const SLDU_FILE = `${CENSUS}/cd-sld/tab20_sldu202420_zcta520_natl.txt`;
const SLDL_FILE = `${CENSUS}/cd-sld/tab20_sldl202420_zcta520_natl.txt`;
const COUNTY_FILE = `${CENSUS}/zcta520/tab20_zcta520_county20_natl.txt`;
const PLACE_FILE = `${CENSUS}/zcta520/tab20_zcta520_place20_natl.txt`;
const HOUSE_XML = "https://clerk.house.gov/xml/lists/MemberData.xml";
const SENATE_XML =
  "https://www.senate.gov/general/contact_information/senators_cfm.xml";
const GOVERNORS_PAGE =
  "https://en.wikipedia.org/wiki/List_of_current_United_States_governors";
const GAZETTEER_ZIP =
  "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2020_Gazetteer/2020_Gaz_zcta_national.zip";
const OPENSTATES_TREE =
  "https://api.github.com/repos/openstates/people/git/trees/main?recursive=1";
const OPENSTATES_RAW =
  "https://raw.githubusercontent.com/openstates/people/main/";

const STATE_LIST = [
  ["AL", "01", "Alabama", "State Senate", "State House", "Senate", "House"],
  ["AK", "02", "Alaska", "State Senate", "State House", "Senate", "House"],
  ["AZ", "04", "Arizona", "State Senate", "State House", "Senate", "House"],
  ["AR", "05", "Arkansas", "State Senate", "State House", "Senate", "House"],
  ["CA", "06", "California", "State Senate", "Assembly", "Senate", "Assembly"],
  ["CO", "08", "Colorado", "State Senate", "State House", "Senate", "House"],
  ["CT", "09", "Connecticut", "State Senate", "State House", "Senate", "House"],
  ["DE", "10", "Delaware", "State Senate", "State House", "Senate", "House"],
  ["DC", "11", "District of Columbia", "Council", "", "Ward", ""],
  ["FL", "12", "Florida", "State Senate", "State House", "Senate", "House"],
  ["GA", "13", "Georgia", "State Senate", "State House", "Senate", "House"],
  ["HI", "15", "Hawaii", "State Senate", "State House", "Senate", "House"],
  ["ID", "16", "Idaho", "State Senate", "State House", "Senate", "House"],
  ["IL", "17", "Illinois", "State Senate", "State House", "Senate", "House"],
  ["IN", "18", "Indiana", "State Senate", "State House", "Senate", "House"],
  ["IA", "19", "Iowa", "State Senate", "State House", "Senate", "House"],
  ["KS", "20", "Kansas", "State Senate", "State House", "Senate", "House"],
  ["KY", "21", "Kentucky", "State Senate", "State House", "Senate", "House"],
  ["LA", "22", "Louisiana", "State Senate", "State House", "Senate", "House"],
  ["ME", "23", "Maine", "State Senate", "State House", "Senate", "House"],
  ["MD", "24", "Maryland", "State Senate", "House of Delegates", "Senate", "Delegates"],
  ["MA", "25", "Massachusetts", "State Senate", "State House", "Senate", "House"],
  ["MI", "26", "Michigan", "State Senate", "State House", "Senate", "House"],
  ["MN", "27", "Minnesota", "State Senate", "State House", "Senate", "House"],
  ["MS", "28", "Mississippi", "State Senate", "State House", "Senate", "House"],
  ["MO", "29", "Missouri", "State Senate", "State House", "Senate", "House"],
  ["MT", "30", "Montana", "State Senate", "State House", "Senate", "House"],
  ["NE", "31", "Nebraska", "Legislature", "", "Legislature", ""],
  ["NV", "32", "Nevada", "State Senate", "Assembly", "Senate", "Assembly"],
  ["NH", "33", "New Hampshire", "State Senate", "House of Representatives", "Senate", "House"],
  ["NJ", "34", "New Jersey", "State Senate", "General Assembly", "Senate", "Assembly"],
  ["NM", "35", "New Mexico", "State Senate", "State House", "Senate", "House"],
  ["NY", "36", "New York", "State Senate", "Assembly", "Senate", "Assembly"],
  ["NC", "37", "North Carolina", "State Senate", "State House", "Senate", "House"],
  ["ND", "38", "North Dakota", "State Senate", "State House", "Senate", "House"],
  ["OH", "39", "Ohio", "State Senate", "State House", "Senate", "House"],
  ["OK", "40", "Oklahoma", "State Senate", "State House", "Senate", "House"],
  ["OR", "41", "Oregon", "State Senate", "State House", "Senate", "House"],
  ["PA", "42", "Pennsylvania", "State Senate", "State House", "Senate", "House"],
  ["RI", "44", "Rhode Island", "State Senate", "State House", "Senate", "House"],
  ["SC", "45", "South Carolina", "State Senate", "State House", "Senate", "House"],
  ["SD", "46", "South Dakota", "State Senate", "State House", "Senate", "House"],
  ["TN", "47", "Tennessee", "State Senate", "State House", "Senate", "House"],
  ["TX", "48", "Texas", "State Senate", "State House", "Senate", "House"],
  ["UT", "49", "Utah", "State Senate", "State House", "Senate", "House"],
  ["VT", "50", "Vermont", "State Senate", "State House", "Senate", "House"],
  ["VA", "51", "Virginia", "State Senate", "House of Delegates", "Senate", "Delegates"],
  ["WA", "53", "Washington", "State Senate", "State House", "Senate", "House"],
  ["WV", "54", "West Virginia", "State Senate", "House of Delegates", "Senate", "Delegates"],
  ["WI", "55", "Wisconsin", "State Senate", "Assembly", "Senate", "Assembly"],
  ["WY", "56", "Wyoming", "State Senate", "State House", "Senate", "House"],
];

const STATES = Object.fromEntries(
  STATE_LIST.map(([code, fips, name, upper, lower, upperShort, lowerShort]) => [
    code,
    { code, fips, name, upper, lower, upperShort, lowerShort },
  ]),
);
const BY_FIPS = Object.fromEntries(Object.values(STATES).map((s) => [s.fips, s]));
const BY_NAME = Object.fromEntries(Object.values(STATES).map((s) => [s.name, s]));

const ORDINALS = {
  first: "1", second: "2", third: "3", fourth: "4", fifth: "5",
  sixth: "6", seventh: "7", eighth: "8", ninth: "9", tenth: "10",
  eleventh: "11", twelfth: "12", thirteenth: "13", fourteenth: "14",
  fifteenth: "15", sixteenth: "16", seventeenth: "17", eighteenth: "18",
  nineteenth: "19", twentieth: "20",
};
const STOP = new Set([
  "state", "senate", "house", "representative", "representatives", "assembly",
  "legislative", "district", "subdistrict", "senatorial", "general", "delegate",
  "and", "the", "of", "at", "large",
]);

// --- helpers -----------------------------------------------------------------

async function text(url, headers = {}, tries = 3) {
  let lastError;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "representative/0.1 (data refresh)", ...headers },
        signal: AbortSignal.timeout(180_000),
      });
      if (!res.ok) throw new Error(`${res.status} from ${url}`);
      return res.text();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function cached(url, filename) {
  const path = join(CACHE, filename);
  try {
    return await readFile(path, "utf8");
  } catch {
    // Not cached yet.
  }
  const body = await text(url);
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, body, "utf8");
  return body;
}

async function cachedBuffer(url, filename) {
  const path = join(CACHE, filename);
  try {
    return await readFile(path);
  } catch {
    // Not cached yet.
  }
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, buffer);
  return buffer;
}

// Minimal ZIP reader for the Census Gazetteer, which ships only as a zip.
function zipEntries(buffer) {
  let eocd = -1;
  const stop = Math.max(0, buffer.length - 65_557);
  for (let i = buffer.length - 22; i >= stop; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");

  const count = buffer.readUInt16LE(eocd + 10);
  const offset = buffer.readUInt32LE(eocd + 16);
  const entries = new Map();
  let p = offset;

  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip directory");
    const method = buffer.readUInt16LE(p + 10);
    const compressedSize = buffer.readUInt32LE(p + 20);
    const nameLength = buffer.readUInt16LE(p + 28);
    const extraLength = buffer.readUInt16LE(p + 30);
    const commentLength = buffer.readUInt16LE(p + 32);
    const localOffset = buffer.readUInt32LE(p + 42);
    const name = buffer.toString("utf8", p + 46, p + 46 + nameLength);
    entries.set(name, { method, compressedSize, localOffset });
    p += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

function unzip(buffer, entry) {
  if (!entry) throw new Error("missing zip entry");
  const p = entry.localOffset;
  if (buffer.readUInt32LE(p) !== 0x04034b50) throw new Error("bad zip header");
  const nameLength = buffer.readUInt16LE(p + 26);
  const extraLength = buffer.readUInt16LE(p + 28);
  const start = p + 30 + nameLength + extraLength;
  const data = buffer.subarray(start, start + entry.compressedSize);

  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) return inflateRawSync(data);
  throw new Error(`unsupported zip method ${entry.method}`);
}

function parseCsv(body) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < body.length; i += 1) {
    const char = body[i];
    if (quoted) {
      if (char === '"') {
        if (body[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function cleanCell(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\[\s*[a-z0-9]+\s*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeNumberTokens(value) {
  return value.replace(/\b0+(\d+)\b/g, "$1");
}

function districtKey(name) {
  const lower = (name ?? "").trim().toLowerCase();
  if (lower === "at-large" || lower === "at large") return "atlarge";
  if (lower === "chairman") return "chairman";

  const s = lower
    .replace(/&/g, " and ")
    .replace(/\bsouth\s+east\b/g, "southeast")
    .replace(/\bsouth\s+west\b/g, "southwest")
    .replace(/\bnorth\s+east\b/g, "northeast")
    .replace(/\bnorth\s+west\b/g, "northwest");

  const tokens = s.split(/[^a-z0-9]+/).filter(Boolean);
  const out = [];
  let ordinal = null;

  for (const token of tokens) {
    if (ORDINALS[token]) {
      ordinal = ORDINALS[token];
      continue;
    }
    const ordinalMatch = token.match(/^(\d+)(st|nd|rd|th)$/);
    if (ordinalMatch) {
      ordinal = String(Number(ordinalMatch[1]));
      continue;
    }
    if (/^\d+$/.test(token)) {
      out.push(String(Number(token)));
      continue;
    }
    if (STOP.has(token)) continue;
    out.push(token);
  }

  if (ordinal !== null) return `${ordinal} ${out.sort().join(" ")}`;
  return out.join(" ");
}

function districtSuffix(label) {
  const after = label.match(/(?:Subdistrict|District)\s+(.+)$/i);
  if (after) return normalizeNumberTokens(after[1]);
  return normalizeNumberTokens(
    label
      .replace(/\s+Senatorial\s+District$/i, "")
      .replace(/\s+State\s+House\s+District$/i, "")
      .replace(/\s+State\s+Senate\s+District$/i, "")
      .replace(/\s+Assembly\s+District$/i, "")
      .replace(/\s+District$/i, "")
      .trim(),
  );
}

function districtShort(state, type, label) {
  if (type === "cd") {
    if (/at Large/i.test(label)) return `${state.code}-AL`;
    return `${state.code}-${label.match(/(\d+)/)?.[1] ?? "AL"}`;
  }
  const suffix = districtSuffix(label);
  if (state.code === "DC") return label;
  return type === "sd" ? `${state.upperShort} ${suffix}` : `${state.lowerShort} ${suffix}`;
}

function primaryParty(value) {
  if (!value) return "Unknown";
  const first = value.split("/")[0].trim();
  if (first === "D") return "Democratic";
  if (first === "R") return "Republican";
  if (first === "I") return "Independent";
  return first;
}

function stateRole(state, chamber) {
  if (state.code === "DC") return "Councilmember";
  if (chamber === "upper") return "State Senator";
  if (["CA", "NV", "NY", "WI", "NJ"].includes(state.code)) return "Assemblymember";
  if (["MD", "VA", "WV"].includes(state.code)) return "Delegate";
  return "State Representative";
}

function cleanPlace(value) {
  return (value ?? "")
    .replace(/\s+(city and borough|city|town|village|CDP|borough|township|municipality|urban county|metropolitan government \(balance\)|metro government \(balance\))$/i, "")
    .replace(/\s+\(balance\)$/i, "")
    .trim();
}

// --- 1. Census geography -----------------------------------------------------

function parseCensus() {
  const zctas = new Map(); // zcta -> { cd:Set, sd:Set, hd:Set }
  const districts = new Map(); // geoid -> { label, type, stateFips }
  const countyArea = new Map(); // zcta -> Map(county, area)
  const placeArea = new Map(); // zcta -> Map(place, area)
  const countyFips = new Map(); // "CA:San Francisco County" -> 06075

  const getZcta = (zip) => {
    let entry = zctas.get(zip);
    if (!entry) {
      entry = { cd: new Set(), sd: new Set(), hd: new Set() };
      zctas.set(zip, entry);
    }
    return entry;
  };

  const readRel = (body, callback) => {
    const lines = body.split(/\r?\n/);
    const header = lines[0].split("|");
    const index = Object.fromEntries(header.map((name, i) => [name, i]));
    for (let i = 1; i < lines.length; i += 1) {
      if (!lines[i]) continue;
      callback(lines[i].split("|"), index);
    }
  };

  const cdText = readFileSyncCached("tab20_cd11920_zcta520_natl.txt");
  readRel(cdText, (row, i) => {
    const zip = row[i.GEOID_ZCTA5_20];
    const raw = row[i.GEOID_CD119_20];
    const label = row[i.NAMELSAD_CD119_20];
    if (!zip || !raw || !label) return;
    const geoid = `cd:${raw}`;
    getZcta(zip).cd.add(geoid);
    if (!districts.has(geoid)) {
      districts.set(geoid, { label, type: "cd", stateFips: raw.slice(0, 2) });
    }
  });

  const slduText = readFileSyncCached("tab20_sldu202420_zcta520_natl.txt");
  readRel(slduText, (row, i) => {
    const zip = row[i.GEOID_ZCTA5_20];
    const raw = row[i.GEOID_SLDU2024_20];
    const label = row[i.NAMELSAD_SLDU2024_20];
    if (!zip || !raw || !label) return;
    const geoid = `sd:${raw}`;
    getZcta(zip).sd.add(geoid);
    if (!districts.has(geoid)) {
      districts.set(geoid, { label, type: "sd", stateFips: raw.slice(0, 2) });
    }
  });

  const sldlText = readFileSyncCached("tab20_sldl202420_zcta520_natl.txt");
  readRel(sldlText, (row, i) => {
    const zip = row[i.GEOID_ZCTA5_20];
    const raw = row[i.GEOID_SLDL2024_20];
    const label = row[i.NAMELSAD_SLDL2024_20];
    if (!zip || !raw || !label) return;
    const geoid = `hd:${raw}`;
    getZcta(zip).hd.add(geoid);
    if (!districts.has(geoid)) {
      districts.set(geoid, { label, type: "hd", stateFips: raw.slice(0, 2) });
    }
  });

  const countyText = readFileSyncCached("tab20_zcta520_county20_natl.txt");
  readRel(countyText, (row, i) => {
    const zip = row[i.GEOID_ZCTA5_20];
    const county = row[i.NAMELSAD_COUNTY_20];
    const fips = row[i.GEOID_COUNTY_20];
    const area = Number(row[i.AREALAND_PART] ?? 0);
    if (!zip || !county || !area) return;
    if (!countyArea.has(zip)) countyArea.set(zip, new Map());
    const tally = countyArea.get(zip);
    tally.set(county, (tally.get(county) ?? 0) + area);
    if (fips) {
      const state = BY_FIPS[fips.slice(0, 2)];
      if (state) countyFips.set(`${state.code}:${county}`, fips);
    }
  });

  const placeText = readFileSyncCached("tab20_zcta520_place20_natl.txt");
  readRel(placeText, (row, i) => {
    const zip = row[i.GEOID_ZCTA5_20];
    const place = row[i.NAMELSAD_PLACE_20];
    const area = Number(row[i.AREALAND_PART] ?? 0);
    if (!zip || !place || !area) return;
    if (!placeArea.has(zip)) placeArea.set(zip, new Map());
    const tally = placeArea.get(zip);
    tally.set(place, (tally.get(place) ?? 0) + area);
  });

  return { zctas, districts, countyArea, placeArea, countyFips };
}

// `cached` is async, but the Census parser is sync. Load the five files first.
const censusTexts = {};
async function loadCensusFiles() {
  for (const [filename, url] of [
    ["tab20_cd11920_zcta520_natl.txt", CD_FILE],
    ["tab20_sldu202420_zcta520_natl.txt", SLDU_FILE],
    ["tab20_sldl202420_zcta520_natl.txt", SLDL_FILE],
    ["tab20_zcta520_county20_natl.txt", COUNTY_FILE],
    ["tab20_zcta520_place20_natl.txt", PLACE_FILE],
  ]) {
    censusTexts[filename] = await cached(url, filename);
  }
}
function readFileSyncCached(filename) {
  return censusTexts[filename];
}

// --- 2. State legislators ----------------------------------------------------

async function stateLegislators(districts) {
  const sldKeyMaps = new Map(); // state -> { sd: Map, hd: Map }
  for (const [geoid, info] of districts) {
    const state = BY_FIPS[info.stateFips];
    if (!state) continue;
    const type = info.type;
    if (type === "cd") continue;
    const chamber = type === "sd" ? "upper" : "lower";
    if (!sldKeyMaps.has(state.code)) sldKeyMaps.set(state.code, { upper: new Map(), lower: new Map() });
    const map = sldKeyMaps.get(state.code)[chamber];
    const key = districtKey(info.label);
    if (map.has(key) && map.get(key).geoid !== geoid) {
      throw new Error(`duplicate ${state.code} ${type} district key ${key}`);
    }
    map.set(key, { geoid, label: info.label });
  }

  const legislators = [];
  const unmatched = [];
  const codes = Object.keys(STATES);

  for (let offset = 0; offset < codes.length; offset += 6) {
    await Promise.all(
      codes.slice(offset, offset + 6).map(async (code) => {
        const body = await cached(
          `https://data.openstates.org/people/current/${code.toLowerCase()}.csv`,
          `people-${code.toLowerCase()}.csv`,
        );
        const rows = parseCsv(body);
        const header = rows[0];
        const index = Object.fromEntries(header.map((name, i) => [name, i]));
        const state = STATES[code];

        for (let i = 1; i < rows.length; i += 1) {
          const row = rows[i];
          if (!row.length || !row[index.name]) continue;
          const rawChamber = (row[index.current_chamber] ?? "").trim().toLowerCase();
          if (!["upper", "lower", "legislature"].includes(rawChamber)) continue;
          const chamber = rawChamber === "legislature" ? "upper" : rawChamber;
          const rawDistrict = (row[index.current_district] ?? "").trim();
          if (!rawDistrict && rawChamber !== "legislature") continue;

          const party = primaryParty(row[index.current_party]);
          const photoUrl = (row[index.image] ?? "").trim() || null;
          const links = (row[index.links] ?? "").split(";").map((link) => link.trim());
          const sources = (row[index.sources] ?? "").split(";").map((source) => source.trim());
          const sourceUrl =
            links.find((link) => /^https?:\/\//.test(link)) ??
            sources.find((source) => /^https?:\/\//.test(source)) ??
            null;

          let geoid = null;
          let atLarge = false;
          let county = null;
          let districtLabel = rawDistrict;

          if (state.code === "DC" && ["at-large", "at large", "chairman"].includes(rawDistrict.toLowerCase())) {
            atLarge = true;
            districtLabel = rawDistrict.toLowerCase() === "chairman" ? "Chairman" : "At-Large";
          } else if (
            state.code === "ME" &&
            /(tribe|band)/i.test(rawDistrict)
          ) {
            atLarge = true;
            districtLabel = rawDistrict;
          } else {
            let matchDistrict = rawDistrict;
            if (state.code === "ID" && chamber === "lower") {
              matchDistrict = rawDistrict.replace(/[A-Z]$/, "");
            }
            const key = districtKey(matchDistrict);
            const match = sldKeyMaps.get(state.code)?.[chamber]?.get(key);

            if (match) {
              geoid = match.geoid;
              districtLabel = match.label;
            } else if (
              state.code === "NH" &&
              chamber === "lower" &&
              /^[A-Za-z]+\s+\d+$/.test(rawDistrict)
            ) {
              atLarge = true;
              county = rawDistrict.split(/\s+/)[0];
              districtLabel = `State House District ${rawDistrict}`;
            } else {
              unmatched.push({ state: state.code, chamber, district: rawDistrict, name: row[index.name] });
              continue;
            }
          }

          const role =
            state.code === "DC"
              ? districtLabel === "Chairman"
                ? "Chairman"
                : "Councilmember"
              : state.code === "ME" && atLarge
                ? "Tribal Representative"
                : stateRole(state, chamber);

          legislators.push({
            id: row[index.id],
            name: row[index.name],
            party,
            state: state.code,
            chamber,
            geoid,
            atLarge,
            county,
            districtLabel,
            role,
            photoUrl,
            sourceUrl,
          });
        }
      }),
    );
  }

  if (unmatched.length) {
    throw new Error(
      `unmatched state legislative districts:\n${unmatched
        .map((entry) => `${entry.state} ${entry.chamber} ${entry.district} (${entry.name})`)
        .join("\n")}`,
    );
  }

  const chamberRank = { upper: 0, lower: 1 };
  legislators.sort(
    (a, b) =>
      a.state.localeCompare(b.state) ||
      (chamberRank[a.chamber] ?? 2) - (chamberRank[b.chamber] ?? 2) ||
      a.name.localeCompare(b.name, "en"),
  );

  return { legislators };
}

// --- 3. Congress -------------------------------------------------------------

async function congress(apiKey) {
  const [houseXml, senateXml] = await Promise.all([
    text(HOUSE_XML),
    text(SENATE_XML, {
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      referer: "https://www.senate.gov/senators/senators-contact.htm",
    }),
  ]);

  const photoMap = new Map();
  const websiteMap = new Map();
  if (apiKey) {
    for (let offset = 0; offset < 750; offset += 250) {
      const url = `https://api.congress.gov/v3/member?currentMember=true&limit=250&offset=${offset}&api_key=${encodeURIComponent(apiKey)}&format=json`;
      const response = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "representative/0.1" },
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) throw new Error(`${response.status} from Congress.gov`);
      const data = await response.json();
      for (const member of data.members ?? []) {
        if (member.depiction?.imageUrl) photoMap.set(member.bioguideId, member.depiction.imageUrl);
        if (member.officialWebsiteUrl) websiteMap.set(member.bioguideId, member.officialWebsiteUrl);
      }
      if ((data.members ?? []).length < 250) break;
    }
  }

  const house = [];
  const vacancies = [];
  for (const match of houseXml.matchAll(/<member>([\s\S]*?)<\/member>/g)) {
    const block = match[1];
    const stateCode = block.match(/postal-code="([^"]+)"/)?.[1];
    const state = STATES[stateCode];
    if (!state) continue;
    const bioguide = block.match(/<bioguideID>([^<]+)</)?.[1];
    const name = block.match(/<official-name>([^<]+)</)?.[1];
    const districtText = block.match(/<district>([^<]+)</)?.[1] ?? "";
    const party = primaryParty(block.match(/<party>([^<]+)</)?.[1]);
    const numeric = districtText.match(/^\d+/) ? Number(districtText.match(/^\d+/)[0]) : null;

    if (!bioguide || !name) {
      if (numeric !== null) {
        vacancies.push({
          state: state.code,
          geoid: `cd:${state.fips}${String(numeric).padStart(2, "0")}`,
          districtLabel: `${state.code}-${numeric}`,
        });
      }
      continue;
    }

    const isDelegate = /delegate|resident commissioner/i.test(districtText);
    const isAtLarge = /at large/i.test(districtText);
    const geoid = isDelegate
      ? `cd:${state.fips}98`
      : isAtLarge || numeric === 0
        ? `cd:${state.fips}00`
        : `cd:${state.fips}${String(numeric).padStart(2, "0")}`;

    house.push({
      bioguide,
      name,
      party,
      state: state.code,
      geoid,
      districtLabel: `${state.code}-${isAtLarge || isDelegate ? "AL" : numeric}`,
      role: isDelegate
        ? /resident/i.test(districtText)
          ? "Resident Commissioner"
          : "Delegate"
        : "Representative",
      atLarge: isAtLarge || isDelegate,
      photoUrl: photoMap.get(bioguide) ?? `https://www.congress.gov/img/member/${bioguide.toLowerCase()}_200.jpg`,
      sourceUrl: websiteMap.get(bioguide) ?? `https://www.congress.gov/member/${bioguide}`,
    });
  }

  const senate = [];
  for (const match of senateXml.matchAll(/<member>([\s\S]*?)<\/member>/g)) {
    const block = match[1];
    const bioguide = block.match(/<bioguide_id>([^<]+)</)?.[1];
    const first = block.match(/<first_name>([^<]+)</)?.[1]?.trim();
    const last = block.match(/<last_name>([^<]+)</)?.[1]?.trim();
    const stateCode = block.match(/<state>([^<]+)</)?.[1];
    const party = primaryParty(block.match(/<party>([^<]+)</)?.[1]);
    if (!bioguide || !first || !last || !STATES[stateCode]) continue;
    senate.push({
      bioguide,
      name: `${first} ${last}`,
      party,
      state: stateCode,
      role: "Senator",
      photoUrl: photoMap.get(bioguide) ?? `https://www.congress.gov/img/member/${bioguide.toLowerCase()}_200.jpg`,
      sourceUrl: websiteMap.get(bioguide) ?? `https://www.congress.gov/member/${bioguide}`,
    });
  }

  senate.sort((a, b) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name, "en"));
  return {
    house,
    senate,
    vacancies,
    report: { house: house.length, senate: senate.length, vacancies: vacancies.length },
  };
}

// --- 4. Governors ------------------------------------------------------------

async function governors() {
  const html = await text(GOVERNORS_PAGE, { accept: "text/html" });
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((match) => match[0]);

  const parseTable = (table, role) => {
    const out = [];
    for (const row of table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      const cells = [...row[1].matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/\1>/g)];
      const visible = cells.filter((cell) => !/\bstyle=/.test(cell[2]));
      if (visible.length < 5) continue;
      const stateName = cleanCell(visible[0][3]).replace(/\s*\(list\)$/i, "");
      const state = BY_NAME[stateName];
      if (!state) continue;
      const name = cleanCell(visible[2][3]);
      if (!name || /^Governor/i.test(name)) continue;
      const party = cleanCell(visible[3][3]);
      const image = visible[1][3].match(/src="([^"]+)"/)?.[1];
      const href = visible[2][3].match(/href="([^"]+)"/)?.[1];
      const photoUrl = image
        ? (image.startsWith("//") ? `https:${image}` : image).replace(/&amp;/g, "&")
        : null;
      const sourceUrl = href
        ? href.startsWith("http")
          ? href
          : `https://en.wikipedia.org${href.replace(/^\.\//, "/wiki/").startsWith("/") ? "" : "/"}${href.replace(/^\.\//, "/wiki/")}`
        : GOVERNORS_PAGE;
      out.push({
        state: state.code,
        name,
        party,
        role,
        photoUrl,
        sourceUrl,
      });
    }
    return out;
  };

  const stateTable = tables.find((table) => {
    const body = cleanCell(table);
    return (
      body.includes("Incumbent state governors") &&
      body.includes("Alabama") &&
      body.includes("Wyoming")
    );
  });
  const dcTable = tables.find((table) => {
    const body = cleanCell(table);
    return body.includes("federal district mayors") && body.includes("District of Columbia");
  });
  if (!stateTable || !dcTable) throw new Error("governor tables not found");

  const governors = [...parseTable(stateTable, "Governor"), ...parseTable(dcTable, "Mayor")];
  if (governors.length !== 51) {
    throw new Error(`expected 51 governors/mayor, parsed ${governors.length}`);
  }
  return { governors, report: { governors: governors.length } };
}

// --- 5. Executive ------------------------------------------------------------

async function sparql(query) {
  let lastError;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(
      "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
      {
        headers: { accept: "application/sparql-results+json", "user-agent": "representative/0.1" },
        signal: AbortSignal.timeout(120_000),
      },
    );
    if (response.ok) return (await response.json()).results?.bindings ?? [];
    lastError = new Error(`${response.status} from Wikidata`);
    if (response.status !== 429 && response.status < 500) break;
    await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
  }
  throw lastError;
}

async function executive() {
  const rows = await sparql(`SELECT ?role ?person ?personLabel ?partyLabel WHERE {
    VALUES (?role ?office ?prop) {
      ("president" wd:Q30 wdt:P6)
      ("vice" wd:Q11699 wdt:P1308)
    }
    ?office ?prop ?person .
    OPTIONAL { ?person wdt:P102 ?party . }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`);

  const build = async (role) => {
    const row = rows.find((entry) => entry.role?.value === role);
    if (!row) return null;
    const qid = row.person.value.split("/").pop();
    const title = row.personLabel.value;
    const summary = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { "user-agent": "representative/0.1" } },
    );
    const photo = summary.ok ? (await summary.json()).thumbnail?.source ?? null : null;
    return {
      name: title,
      wikidataId: qid,
      party: (row.partyLabel?.value ?? "Unknown").replace(/\s+Party$/i, ""),
      role: role === "president" ? "President" : "Vice President",
      photoUrl: photo,
      sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`,
    };
  };

  const president = await build("president");
  const vicePresident = await build("vice");
  if (!president || !vicePresident) throw new Error("missing President or Vice President");
  return { president, vicePresident, report: { president: true, vicePresident: true } };
}

// --- 6. Assemble geography ---------------------------------------------------

function assembleGeography(census) {
  const { zctas, districts, countyArea, placeArea } = census;

  // Compact representation: ZCTAs point at district indexes, and districts are
  // a flat array. This keeps the checked-in snapshot around 4 MB instead of 11.
  const districtEntries = [...districts]
    .filter(([, info]) => BY_FIPS[info.stateFips])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const districtIndex = new Map();
  const districtArray = districtEntries.map(([id, info], index) => {
    const state = BY_FIPS[info.stateFips];
    districtIndex.set(id, index);
    return [
      id,
      info.label,
      districtShort(state, info.type, info.label),
      info.type,
      state.code,
    ];
  });

  const zctaData = {};

  for (const [zip, entry] of zctas) {
    const all = [...entry.cd, ...entry.sd, ...entry.hd];
    const states = [
      ...new Set(
        all
          .map((geoid) => BY_FIPS[districts.get(geoid)?.stateFips]?.code)
          .filter(Boolean),
      ),
    ].sort();
    if (!states.length) continue;

    const counties = [...(countyArea.get(zip) ?? new Map()).entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    const places = [...(placeArea.get(zip) ?? new Map()).entries()].sort((a, b) => b[1] - a[1]);
    const place = cleanPlace(places[0]?.[0] ?? "");
    const county = counties[0] ?? "";

    const cd = [...entry.cd].map((id) => districtIndex.get(id)).filter((i) => i !== undefined);
    const sd = [...entry.sd].map((id) => districtIndex.get(id)).filter((i) => i !== undefined);
    const hd = [...entry.hd].map((id) => districtIndex.get(id)).filter((i) => i !== undefined);

    const record = [states.join(","), place, county, cd, sd, hd];
    if (counties.length > 1) record.push(counties);
    zctaData[zip] = record;
  }

  const sortedZctas = {};
  for (const zip of Object.keys(zctaData).sort()) sortedZctas[zip] = zctaData[zip];

  return { zctas: sortedZctas, districts: districtArray };
}

// --- 7. Local lookups --------------------------------------------------------

async function centroids() {
  const buffer = await cachedBuffer(GAZETTEER_ZIP, "gazetteer-zcta-2020.zip");
  const entries = zipEntries(buffer);
  const name = [...entries.keys()].find((entry) => entry.endsWith(".txt"));
  if (!name) throw new Error("gazetteer csv not found");
  const body = unzip(buffer, entries.get(name)).toString("utf8");
  const lines = body.split(/\r?\n/);
  const header = lines[0].split("\t").map((value) => value.trim());
  const index = Object.fromEntries(header.map((value, i) => [value, i]));
  const result = {};

  for (let i = 1; i < lines.length; i += 1) {
    if (!lines[i]) continue;
    const row = lines[i].split("\t").map((value) => value.trim());
    const zip = row[index.GEOID];
    const lat = Number(row[index.INTPTLAT]);
    const lng = Number(row[index.INTPTLONG]);
    if (!/^\d{5}$/.test(zip ?? "") || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }
    result[zip] = [lat, lng];
  }

  const sorted = {};
  for (const zip of Object.keys(result).sort()) sorted[zip] = result[zip];
  return sorted;
}

function slugToPlace(slug) {
  return slug
    .replace(/_/g, " ")
    .replace(/\b[a-z]/g, (char) => char.toUpperCase());
}

async function localMayors() {
  const tree = JSON.parse(
    await text(OPENSTATES_TREE, {
      accept: "application/vnd.github+json",
      "user-agent": "representative/0.1",
    }),
  );
  const files = (tree.tree ?? []).filter((entry) =>
    /^data\/[a-z]{2}\/municipalities\/.+\.yml$/.test(entry.path),
  );
  const mayors = new Map();

  for (let offset = 0; offset < files.length; offset += 8) {
    await Promise.all(
      files.slice(offset, offset + 8).map(async (entry) => {
        const stateFromPath = entry.path.slice(5, 7).toUpperCase();
        const yaml = await cached(
          OPENSTATES_RAW + entry.path,
          `mayor-${entry.path.replace(/\//g, "_")}`,
        );
        const name = yaml.match(/^name:\s*(.+)$/m)?.[1]?.trim();
        if (!name) return;

        const roles = yaml.split(/^roles:\s*$/m)[1]?.split(/^[a-z_]+:/m)[0] ?? "";
        for (const block of roles.split(/\n(?=\s*-\s)/)) {
          if (!/type:\s*["']?mayor/i.test(block)) continue;
          const jurisdiction = block.match(/jurisdiction:\s*(\S+)/)?.[1];
          const endDate = block.match(/end_date:\s*['"]?(\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
          const placeSlug = jurisdiction?.match(/\/place:([a-z0-9_]+)/i)?.[1];
          const state =
            jurisdiction?.match(/\/state:([a-z]{2})/i)?.[1]?.toUpperCase() ??
            stateFromPath;
          if (!placeSlug) continue;
          if (endDate && endDate < GENERATED_AT) continue;

          const urls = [...yaml.matchAll(/- url:\s*(\S+)/g)].map((match) => match[1]);
          const record = {
            state,
            place: slugToPlace(placeSlug),
            slug: placeSlug,
            name,
            endDate,
            sourceUrl: urls[0] ?? null,
          };
          const key = `${state}:${placeSlug}`;
          const existing = mayors.get(key);
          if (
            !existing ||
            (existing.endDate && !endDate) ||
            (existing.endDate && endDate && endDate > existing.endDate)
          ) {
            mayors.set(key, record);
          }
        }
      }),
    );
  }

  return [...mayors.values()].sort(
    (a, b) => a.state.localeCompare(b.state) || a.place.localeCompare(b.place),
  );
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await loadCensusFiles();

const census = parseCensus();
const geography = assembleGeography(census);
const state = await stateLegislators(census.districts);
const center = await centroids();
const mayors = await localMayors();

const env = await readFile(join(ROOT, ".env"), "utf8").catch(() => "");
const apiKey = env.match(/^CONGRESS_API_KEY=(.*)$/m)?.[1]?.trim() ?? "";
const congressData = await congress(apiKey);
const governorData = await governors();
const executiveData = await executive();

const write = (name, value) =>
  writeFile(join(DATA, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write("geography.json", {
  generatedAt: GENERATED_AT,
  source:
    "U.S. Census Bureau 2020 ZCTA relationship files (119th Congress, 2024 state legislative districts, county and place)",
  ...geography,
});
await write("legislators.json", {
  generatedAt: GENERATED_AT,
  source: "Open States current legislators (CSV)",
  legislators: state.legislators,
});
await write("congress.json", {
  generatedAt: GENERATED_AT,
  source:
    "U.S. House Clerk MemberData, U.S. Senate contact XML, Congress.gov API",
  house: congressData.house,
  senate: congressData.senate,
  vacancies: congressData.vacancies,
});
await write("governors.json", {
  generatedAt: GENERATED_AT,
  source: "Wikipedia — List of current United States governors",
  governors: governorData.governors,
});
await write("executive.json", {
  generatedAt: GENERATED_AT,
  source: "Wikidata (P6 President, P1308 Vice President)",
  president: executiveData.president,
  vicePresident: executiveData.vicePresident,
});
await write("county-fips.json", Object.fromEntries([...census.countyFips].sort()));
await write("zcta-centroids.json", {
  generatedAt: GENERATED_AT,
  source: "U.S. Census Bureau 2020 Gazetteer ZCTA centroids",
  centroids: center,
});
await write("local-mayors.json", {
  generatedAt: GENERATED_AT,
  source: "Open States people (municipal mayors)",
  mayors,
});

console.log({
  geography: {
    zctas: Object.keys(geography.zctas).length,
    districts: Object.keys(geography.districts).length,
  },
  stateLegislators: state.legislators.length,
  congress: congressData.report,
  governors: governorData.report,
  executive: executiveData.report,
  local: {
    mayors: mayors.length,
    centroids: Object.keys(center).length,
    counties: census.countyFips.size,
  },
  congressApi: apiKey ? "configured" : "missing",
});

if (Object.keys(geography.zctas).length < 33_000) {
  throw new Error("expected >33,000 ZCTAs");
}
if (congressData.house.length + congressData.vacancies.length !== 436) {
  throw new Error(
    `expected 436 House seats for the 50 states + DC, got ${congressData.house.length} members + ${congressData.vacancies.length} vacancies`,
  );
}
if (congressData.senate.length !== 100) {
  throw new Error(`expected 100 senators, got ${congressData.senate.length}`);
}
if (state.legislators.length < 7_000) {
  throw new Error(`expected >7,000 state legislators, got ${state.legislators.length}`);
}
if (governorData.governors.length !== 51) {
  throw new Error(`expected 51 governors/mayor, got ${governorData.governors.length}`);
}
if (mayors.length < 200) {
  throw new Error(`expected >200 municipal mayors, got ${mayors.length}`);
}
if (Object.keys(center).length < 33_000) {
  throw new Error(`expected >33,000 ZCTA centroids, got ${Object.keys(center).length}`);
}
if (census.countyFips.size < 3_000) {
  throw new Error(`expected >3,000 county FIPS codes, got ${census.countyFips.size}`);
}
