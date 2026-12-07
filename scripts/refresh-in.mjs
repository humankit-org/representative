// Refreshes the India snapshot.
//
//   node scripts/refresh-in.mjs [--fresh]
//
// Sources:
//  - Digital Sansad's public Lok Sabha member API for sitting MPs (official).
//  - Wikipedia's "List of current members of the Rajya Sabha" for the upper
//    house. The Rajya Sabha API returns 403 without a parliamentary-network
//    session, so a documented Wikipedia snapshot is the fallback.
//  - GeoNames IN for PIN codes, districts and states.
//
// A PIN code resolves to its state/district, not to a Lok Sabha constituency,
// so every MP returned for the state is listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "in", "data");
const CACHE = join(HERE, ".cache", "in");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTY_NAMES = {
  BJP: "Bharatiya Janata Party",
  INC: "Indian National Congress",
  DMK: "Dravida Munnetra Kazhagam",
  AITC: "All India Trinamool Congress",
  SP: "Samajwadi Party",
  TDP: "Telugu Desam Party",
  "SHS": "Shiv Sena",
  "JD(U)": "Janata Dal (United)",
  "NCP-SP": "Nationalist Congress Party – Sharadchandra Pawar",
  "CPI(M)": "Communist Party of India (Marxist)",
  "CPI": "Communist Party of India",
  AAP: "Aam Aadmi Party",
  BJD: "Biju Janata Dal",
  YSRCP: "Yuvajana Sramika Rythu Congress Party",
  RJD: "Rashtriya Janata Dal",
  JMM: "Jharkhand Mukti Morcha",
  "NOM": "Nominated",
  "IND": "Independent",
};

// Canonical names used by both the official Lok Sabha API and Wikipedia.
const STATE_NAMES = {
  "Andaman and Nicobar Islands": "Andaman and Nicobar Islands",
  "Andhra Pradesh": "Andhra Pradesh",
  "Arunachal Pradesh": "Arunachal Pradesh",
  "Assam": "Assam",
  "Bihar": "Bihar",
  "Chandigarh": "Chandigarh",
  "Chhattisgarh": "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi": "Delhi",
  "Goa": "Goa",
  "Gujarat": "Gujarat",
  "Haryana": "Haryana",
  "Himachal Pradesh": "Himachal Pradesh",
  "Jammu and Kashmir": "Jammu and Kashmir",
  "Jharkhand": "Jharkhand",
  "Karnataka": "Karnataka",
  "Kerala": "Kerala",
  "Ladakh": "Ladakh",
  "Lakshadweep": "Lakshadweep",
  "Madhya Pradesh": "Madhya Pradesh",
  "Maharashtra": "Maharashtra",
  "Manipur": "Manipur",
  "Meghalaya": "Meghalaya",
  "Mizoram": "Mizoram",
  "Nagaland": "Nagaland",
  "Odisha": "Odisha",
  "Puducherry": "Puducherry",
  "Punjab": "Punjab",
  "Rajasthan": "Rajasthan",
  "Sikkim": "Sikkim",
  "Tamil Nadu": "Tamil Nadu",
  "Telangana": "Telangana",
  "Tripura": "Tripura",
  "Uttar Pradesh": "Uttar Pradesh",
  "Uttarakhand": "Uttarakhand",
  "West Bengal": "West Bengal",
};

const GEONAMES_STATE = {
  "Andaman & Nicobar Islands": "Andaman and Nicobar Islands",
  "Andhra Pradesh": "Andhra Pradesh",
  "Arunachal Pradesh": "Arunachal Pradesh",
  "Assam": "Assam",
  "Bihar": "Bihar",
  "Chandigarh": "Chandigarh",
  "Chhattisgarh": "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi": "Delhi",
  "Goa": "Goa",
  "Gujarat": "Gujarat",
  "Haryana": "Haryana",
  "Himachal Pradesh": "Himachal Pradesh",
  "Jammu & Kashmir": "Jammu and Kashmir",
  "Jharkhand": "Jharkhand",
  "Karnataka": "Karnataka",
  "Kerala": "Kerala",
  "Lakshadweep": "Lakshadweep",
  "Madhya Pradesh": "Madhya Pradesh",
  "Maharashtra": "Maharashtra",
  "Manipur": "Manipur",
  "Meghalaya": "Meghalaya",
  "Mizoram": "Mizoram",
  "Nagaland": "Nagaland",
  "Odisha": "Odisha",
  "Pondicherry": "Puducherry",
  "Punjab": "Punjab",
  "Rajasthan": "Rajasthan",
  "Sikkim": "Sikkim",
  "Tamil Nadu": "Tamil Nadu",
  "Telangana": "Telangana",
  "Tripura": "Tripura",
  "Uttar Pradesh": "Uttar Pradesh",
  "Uttarakhand": "Uttarakhand",
  "West Bengal": "West Bengal",
};

async function cachedJson(file, url) {
  const path = join(CACHE, file);
  try {
    if (!FRESH) return JSON.parse(await readFile(path, "utf8"));
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = await response.text();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
  return JSON.parse(text);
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

function cleanText(value) {
  return value
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<sup[\s\S]*?<\/sup>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

console.log("fetching Lok Sabha members");
const lokSabha = await cachedJson("lok-sabha.json", "https://sansad.in/api_ls/member");
const sitting = lokSabha.membersDtoList.filter(
  (member) => member.status === "Sitting" && member.lastLoksabha === 18,
);
if (!sitting || sitting.length < 530) {
  throw new Error(`expected at least 530 sitting Lok Sabha members, got ${sitting?.length}`);
}

console.log("fetching Rajya Sabha membership table");
const rajyaHtml = await cachedText(
  "rajya-sabha.html",
  "https://en.wikipedia.org/api/rest_v1/page/html/List_of_current_members_of_the_Rajya_Sabha",
);
const headings = [...rajyaHtml.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((match) => ({
  name: cleanText(match[1]),
  index: match.index,
}));
const rajya = [];
for (let index = 0; index < headings.length; index += 1) {
  const heading = headings[index];
  const end = headings[index + 1]?.index ?? rajyaHtml.length;
  if (
    ["Party position", "See also", "Notes", "References", "External links"].includes(heading.name)
  ) {
    continue;
  }
  const section = rajyaHtml.slice(heading.index, end);
  const nominated = heading.name === "Nominated";
  let party = null;
  for (const table of section.matchAll(/<table[\s\S]*?<\/table>/g)) {
    for (const row of table[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      const cells = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((match) =>
        cleanText(match[1]),
      );
      if (!cells.length || cells[0] === "#" || !/^\d+$/.test(cells[0])) continue;
      if (/^Vacant/i.test(cells[1] ?? "")) continue;
      if (nominated) {
        const name = cells[1];
        const possibleParty = cells[3];
        party = /^[A-Z][A-Za-z0-9(). -]{1,20}$/.test(possibleParty ?? "")
          ? possibleParty
          : "Nominated";
        rajya.push({
          id: `in:rs:${slug(name)}`,
          name,
          state: null,
          party: PARTY_NAMES[party] ?? (party === "Nominated" ? "Nominated" : party),
          sourceUrl:
            "https://en.wikipedia.org/wiki/List_of_current_members_of_the_Rajya_Sabha#Nominated",
        });
        continue;
      }
      if (cells.length >= 6) party = cells[3];
      const name = cells[1];
      if (!name || !party) continue;
      const state = STATE_NAMES[heading.name] ?? heading.name;
      rajya.push({
        id: `in:rs:${slug(state)}:${slug(name)}`,
        name,
        state,
        party: PARTY_NAMES[party] ?? party,
        sourceUrl: `https://en.wikipedia.org/wiki/List_of_current_members_of_the_Rajya_Sabha#${heading.name.replaceAll(" ", "_")}`,
      });
    }
  }
}

const electedRajya = rajya.filter((member) => member.state);
const nominatedRajya = rajya.filter((member) => !member.state);
if (electedRajya.length !== 232) {
  throw new Error(`expected 232 elected Rajya Sabha members, got ${electedRajya.length}`);
}
if (nominatedRajya.length !== 12) {
  throw new Error(`expected 12 nominated Rajya Sabha members, got ${nominatedRajya.length}`);
}

const STATE_ALIASES = {
  Keralam: "Kerala",
  "NCT of Delhi": "Delhi",
};

const lokSabhaMembers = sitting.map((member) => ({
  id: `in:ls:${member.mpsno}`,
  name: member.mpFirstLastName ?? `${member.firstName} ${member.lastName}`,
  chamber: "lok-sabha",
  state: STATE_NAMES[STATE_ALIASES[member.stateName] ?? member.stateName] ?? member.stateName,
  constituency: member.constName,
  party: member.partyFname.trim(),
  partyAbbreviation: member.partySname,
  photoUrl: member.imageUrl
    ? member.imageUrl.startsWith("http")
      ? member.imageUrl
      : `https://${member.imageUrl}`
    : undefined,
  email: member.email?.[0] ?? undefined,
  sourceUrl: "https://sansad.in/ls/members",
}));

const rajyaMembers = rajya.map((member) => ({
  id: member.id,
  name: member.name,
  chamber: "rajya-sabha",
  state: member.state,
  constituency: member.state ?? "Nominated",
  party: member.party,
  partyAbbreviation: "",
  sourceUrl: member.sourceUrl,
}));

const members = [...lokSabhaMembers, ...rajyaMembers];
const states = new Set(
  members.map((member) => member.state).filter((state) => state && STATE_NAMES[state]),
);
if (states.size !== 36) {
  throw new Error(`expected members from 36 states and union territories, got ${states.size}`);
}

const executive = {
  generatedAt: TODAY,
  source:
    "President's Secretariat, Vice-President's Secretariat and Prime Minister's Office; verified 7 December 2026",
  note:
    "The Council of Ministers is not listed: it has more than 70 members and no stable single machine-readable roster. The President, Vice President and Prime Minister are shown.",
  officials: [
    {
      name: "Droupadi Murmu",
      role: "President of India",
      party: "Independent",
      sourceUrl: "https://presidentofindia.nic.in/",
    },
    {
      name: "C. P. Radhakrishnan",
      role: "Vice President of India",
      party: "Independent",
      sourceUrl: "https://vicepresidentofindia.nic.in/",
    },
    {
      name: "Narendra Modi",
      role: "Prime Minister of India",
      party: "Bharatiya Janata Party",
      sourceUrl: "https://www.pmindia.gov.in/",
    },
  ],
};

console.log("fetching GeoNames IN postcodes");
const geoZip = await cachedBuffer("IN.zip", "https://download.geonames.org/export/zip/IN.zip");
const geoText = unzip(geoZip, "IN.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{6}$/.test(code)) continue;
  let state = GEONAMES_STATE[cols[3]] ?? cols[3];
  if (state === "Jammu and Kashmir" && /^(Leh|Kargil)$/i.test(cols[5] ?? "")) {
    state = "Ladakh";
  }
  if (!STATE_NAMES[state]) continue;
  const place = {
    locality: cols[2]?.trim() ?? "",
    district: cols[5]?.trim() ?? "",
    state,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const districts = [...new Set(places.map((place) => place.district).filter(Boolean))];
  const statesForCode = [...new Set(places.map((place) => place.state))].sort();
  const localities = [...new Set(places.map((place) => place.locality).filter(Boolean))];
  if (!districts.length || !statesForCode.length) continue;
  postcodes[code] = {
    locality: localities[0] ?? districts[0],
    localities: localities.slice(0, 8),
    districts,
    states: statesForCode,
  };
}

if (Object.keys(postcodes).length < 15_000) {
  throw new Error(`expected >15,000 PIN codes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 36) {
  throw new Error("PIN register does not cover all 36 states and union territories");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Lok Sabha: Digital Sansad api_ls/member. Rajya Sabha: Wikipedia list of current members.",
      note:
        `The Lok Sabha snapshot has ${lokSabhaMembers.length} sitting members; the 18th Lok Sabha has 543 seats, so ${543 - lokSabhaMembers.length} are vacant. The Rajya Sabha has 232 elected members plus 12 nominated members; Maharashtra had one vacancy at snapshot time.`,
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
      source: "GeoNames IN postal-code export (CC BY 4.0), aggregated by PIN code",
      note:
        "PIN codes resolve to a district and state, not to a Lok Sabha constituency. Leh and Kargil districts are assigned to Ladakh.",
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
  `wrote ${Object.keys(postcodes).length} PIN codes, ${lokSabhaMembers.length} Lok Sabha, ${electedRajya.length} elected Rajya Sabha, ${nominatedRajya.length} nominated, ${states.size} states/UTs`,
);
