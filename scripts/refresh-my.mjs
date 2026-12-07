// Refreshes the Malaysia snapshot.
//
//   node scripts/refresh-my.mjs [--fresh]
//
// Sources:
//  - election.my Dewan Rakyat roster (current to 28 November 2026), which
//    lists all 222 seats with the winner and party.
//  - data.gov.my postcode dataset (MCMC, CC BY 4.0), postcode -> city/state.
//
// The Dewan Negara is not included: its 70 members are a mix of appointed
// senators and state-assembly delegates, and the official roster was not
// reachable from this environment.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "my", "data");
const CACHE = join(HERE, ".cache", "my");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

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

function clean(value) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

console.log("fetching Dewan Rakyat roster");
const html = await cachedText("mp.html", "https://election.my/mp");
const sections = [...html.matchAll(/<section class="mp-state"[\s\S]*?<\/section>/g)].map(
  (match) => match[0],
);
if (sections.length !== 16) throw new Error(`expected 16 state sections, got ${sections.length}`);

const members = [];
for (const section of sections) {
  const state = clean(section.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? "");
  if (!state) throw new Error("missing state heading");
  for (const row of section.matchAll(/<tr role="row">([\s\S]*?)<\/tr>/g)) {
    const cells = [...row[1].matchAll(/<td role="cell"[^>]*>([\s\S]*?)<\/td>/g)].map((match) =>
      match[1],
    );
    if (cells.length < 3) continue;
    const seat = clean(cells[0]);
    const seatMatch = seat.match(/^(P\d{3})\s+(.*)$/);
    if (!seatMatch) continue;
    const winner = clean(cells[1]);
    const how = clean(cells[2]);
    if (!winner || /^(vacant|—|-)$/i.test(winner)) continue;
    const person = cells[1].match(/href="\/person\/([^"]+)"/)?.[1];
    members.push({
      id: `my:dr:${person ?? seatMatch[1].toLowerCase()}`,
      name: winner,
      seatCode: seatMatch[1],
      constituency: seatMatch[2],
      state,
      party: how.replace(/,\s*.*$/, ""),
      sourceUrl: person
        ? `https://election.my/person/${person}`
        : `https://election.my/mp#${state.toLowerCase().replace(/\s+/g, "-")}`,
    });
  }
}

if (members.length < 215) {
  throw new Error(`expected at least 215 sitting members, got ${members.length}`);
}
if (new Set(members.map((member) => member.state)).size !== 16) {
  throw new Error("roster does not cover all 16 states and federal territories");
}

const executive = {
  generatedAt: TODAY,
  source: "Prime Minister's Office and the Istana Negara; verified 7 December 2026",
  note:
    "The Yang di-Pertuan Agong, Prime Minister and two Deputy Prime Ministers are listed. The rest of the cabinet is not included.",
  officials: [
    {
      name: "Sultan Ibrahim",
      role: "Yang di-Pertuan Agong",
      party: "Non-partisan",
      sourceUrl: "https://www.istananegara.gov.my/",
    },
    {
      name: "Anwar Ibrahim",
      role: "Prime Minister",
      party: "Pakatan Harapan",
      sourceUrl: "https://www.pmo.gov.my/",
    },
    {
      name: "Ahmad Zahid Hamidi",
      role: "Deputy Prime Minister",
      party: "Barisan Nasional",
      sourceUrl: "https://www.pmo.gov.my/",
    },
    {
      name: "Fadillah Yusof",
      role: "Deputy Prime Minister",
      party: "Gabungan Parti Sarawak",
      sourceUrl: "https://www.pmo.gov.my/",
    },
  ],
};

console.log("fetching postcodes");
const csv = await cachedText(
  "postcodes.csv",
  "https://storage.data.gov.my/dictionaries/postcodes.csv",
);
const lines = csv.trim().split(/\r?\n/);
const postcodes = {};
for (const line of lines.slice(1)) {
  const [state, city, postcode] = line.split(",");
  if (!/^\d{5}$/.test(postcode ?? "")) continue;
  const cleanState = state.trim();
  if (!postcodes[postcode]) {
    postcodes[postcode] = { state: cleanState, cities: [] };
  }
  if (!postcodes[postcode].cities.includes(city.trim())) {
    postcodes[postcode].cities.push(city.trim());
  }
}

if (Object.keys(postcodes).length < 2900) {
  throw new Error(`expected >2,900 postcodes, got ${Object.keys(postcodes).length}`);
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "election.my Dewan Rakyat roster, current to 28 November 2026 (from SPR results and Parliament records)",
      note:
        "The 15th Parliament has 222 seats. Vacant seats are omitted. The Dewan Negara is not included because its official roster was unavailable.",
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
        "data.gov.my postcode dataset, Malaysian Communications and Multimedia Commission (CC BY 4.0)",
      note:
        "A postcode can cover more than one city in the same state. The state is the join to the Dewan Rakyat roster.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.length} Dewan Rakyat members, ${new Set(members.map((member) => member.state)).size} states/territories, ${executive.officials.length} government officials`,
);
