// Refreshes the Australia snapshot.
//
//   node scripts/refresh-au.mjs [--fresh]
//
// Sources:
//  - Political Gadgets' parliamentary roster (built from the APH Parliamentary
//    Handbook), 150 House members and 76 senators.
//  - Political Gadgets' AEC/ABS postcode-to-electorate table (CC BY 4.0),
//    2,641 postcodes with the share in each federal division.
//
// Government roles come from the roster's role field; the Governor-General is
// added separately from the official Governor-General site.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "au", "data");
const CACHE = join(HERE, ".cache", "au");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const STATES = {
  NSW: "New South Wales",
  VIC: "Victoria",
  QLD: "Queensland",
  WA: "Western Australia",
  SA: "South Australia",
  TAS: "Tasmania",
  ACT: "Australian Capital Territory",
  NT: "Northern Territory",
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

console.log("fetching Australian roster");
const roster = JSON.parse(
  await cachedText("roster.json", "https://politicalgadgets.com/politicians/roster.json"),
);
const house = roster.filter((member) => member.chamber === "House of Representatives");
const senate = roster.filter((member) => member.chamber === "Senate");
if (house.length !== 150) throw new Error(`expected 150 House members, got ${house.length}`);
if (senate.length !== 76) throw new Error(`expected 76 senators, got ${senate.length}`);

const members = roster.map((member) => ({
  id: `au:${member.chamber === "House of Representatives" ? "house" : "senate"}:${member.url
    .split("/")
    .filter(Boolean)
    .pop()}`,
  name: member.name,
  chamber: member.chamber === "House of Representatives" ? "house" : "senate",
  state: member.state,
  stateName: STATES[member.state] ?? member.state,
  electorate: member.chamber === "House of Representatives" ? member.electorate : null,
  party: member.party,
  role: member.role || null,
  sourceUrl: member.url,
}));

const isMinister = (role) =>
  Boolean(role) &&
  !/shadow/i.test(role) &&
  (/^Minister\b/i.test(role) ||
    /(^|; )Treasurer\b/i.test(role) ||
    /Prime Minister/i.test(role) ||
    /Deputy Prime Minister/i.test(role));

const governmentMembers = members.filter(
  (member) => isMinister(member.role) || /Prime Minister/i.test(member.role ?? ""),
);

const executive = {
  generatedAt: TODAY,
  source: "Political Gadgets roster (APH Parliamentary Handbook) and the Governor-General's office",
  note:
    "The Governor-General, Prime Minister, Deputy Prime Minister, Treasurer and ministers are listed. Shadow ministers and parliamentary presiding officers are not.",
  officials: [
    {
      name: "Sam Mostyn",
      role: "Governor-General of Australia",
      party: "Non-partisan",
      sourceUrl: "https://www.gg.gov.au/",
    },
    ...governmentMembers
      .sort((a, b) => {
        const rank = (member) =>
          /Prime Minister/i.test(member.role ?? "")
            ? 0
            : /Deputy Prime Minister/i.test(member.role ?? "")
              ? 1
              : /Treasurer/i.test(member.role ?? "")
                ? 2
                : 3;
        return rank(a) - rank(b) || a.name.localeCompare(b.name);
      })
      .map((member) => ({
        name: member.name,
        role: member.role,
        party: member.party,
        sourceUrl: member.sourceUrl,
      })),
  ],
};

console.log("fetching postcode table");
const csv = await cachedText(
  "postcodes.csv",
  "https://politicalgadgets.com/electorate_finder/data/postcodes.csv",
);
const lines = csv.trim().split(/\r?\n/);
const header = lines[0].split(",");
const postcodeIndex = header.indexOf("postcode");
const statesIndex = header.indexOf("states");
const electoratesIndex = header.indexOf("federal_electorates");
if (postcodeIndex < 0 || statesIndex < 0 || electoratesIndex < 0) {
  throw new Error("postcode CSV is missing a required column");
}

function parseShares(value) {
  return value
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(.*?)\s*\((\d+)%\)$/);
      return match
        ? { name: match[1].trim(), share: Number(match[2]) }
        : { name: part, share: 100 };
    });
}

const postcodes = {};
for (const line of lines.slice(1)) {
  const cells = line.split(",");
  const code = cells[postcodeIndex]?.trim();
  if (!/^\d{4}$/.test(code)) continue;
  const states = (cells[statesIndex] ?? "")
    .split(";")
    .map((state) => state.trim())
    .filter((state) => STATES[state]);
  const electorates = parseShares(cells[electoratesIndex] ?? "");
  if (!states.length || !electorates.length) continue;
  postcodes[code] = {
    states: [...new Set(states)],
    electorates,
  };
}

if (Object.keys(postcodes).length < 2600) {
  throw new Error(`expected >2,600 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 8) {
  throw new Error("postcode table does not cover all eight states/territories");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Political Gadgets roster, built from the Parliament of Australia Parliamentary Handbook",
      note:
        "150 House members and 76 senators. House members are matched to postcodes through the AEC/ABS federal-electorate correspondence.",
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
        "Political Gadgets federal electorate finder, from AEC boundaries and ABS postal-area correspondence (CC BY 4.0)",
      note:
        "A postcode can span more than one federal division. Every covering electorate is listed with its approximate share.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${house.length} House, ${senate.length} Senate, ${executive.officials.length} government officials`,
);
