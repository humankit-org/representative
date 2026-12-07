// Refreshes the Switzerland snapshot.
//
//   node scripts/refresh-ch.mjs [--fresh]
//
// Sources:
//  - Swiss Federal Assembly OData service (ws.parlament.ch) for sitting members
//    and the Federal Council. Public, no key, but a browser user-agent is required.
//  - swisstopo's official locality and postcode register (AMTOVZ), monthly.
//
// The OData service carries French labels even in the English language view, so
// party and canton names are normalised to English here.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "ch", "data");
const CACHE = join(HERE, ".cache", "ch");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");

const UA = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTY_EN = {
  "Union Démocratique du Centre": "Swiss People's Party",
  "Parti socialiste suisse": "Social Democratic Party",
  "PLR.Les Libéraux-Radicaux": "FDP.The Liberals",
  "Le Centre": "The Centre",
  "Les VERT-E-S suisses": "Green Party",
  "Parti vert'libéral": "Green Liberal Party",
  "Parti évangélique suisse": "Evangelical People's Party",
  "Mouvement Citoyens Genevois": "Geneva Citizens' Movement",
  "Lega dei Ticinesi": "Ticino League",
  "Union Démocratique Féderale": "Federal Democratic Union",
  "Parti libéral démocrate": "Liberal Democratic Party",
  "Alternative-die Grünen Kanton Zug": "Alternative – the Greens Zug",
  "sans parti": "Independent",
};

const PARTY_ABBR_EN = {
  "Union Démocratique du Centre": "SVP",
  "Parti socialiste suisse": "SP",
  "PLR.Les Libéraux-Radicaux": "FDP",
  "Le Centre": "Centre",
  "Les VERT-E-S suisses": "Greens",
  "Parti vert'libéral": "GLP",
  "Parti évangélique suisse": "EVP",
  "Mouvement Citoyens Genevois": "MCG",
  "Lega dei Ticinesi": "Lega",
  "Union Démocratique Féderale": "EDU",
  "Parti libéral démocrate": "LDP",
  "Alternative-die Grünen Kanton Zug": "ALG",
  "sans parti": "Independent",
};

const CANTON_EN = {
  AG: "Aargau",
  AI: "Appenzell Innerrhoden",
  AR: "Appenzell Ausserrhoden",
  BE: "Bern",
  BL: "Basel-Landschaft",
  BS: "Basel-Stadt",
  FR: "Fribourg",
  GE: "Geneva",
  GL: "Glarus",
  GR: "Graubünden",
  JU: "Jura",
  LU: "Lucerne",
  NE: "Neuchâtel",
  NW: "Nidwalden",
  OW: "Obwalden",
  SG: "St. Gallen",
  SH: "Schaffhausen",
  SO: "Solothurn",
  SZ: "Schwyz",
  TG: "Thurgau",
  TI: "Ticino",
  UR: "Uri",
  VD: "Vaud",
  VS: "Valais",
  ZG: "Zug",
  ZH: "Zurich",
};

// The OData membership record identifies the seven councillors and the
// chancellor, but not their departments or the annual presidency. These are
// verified against admin.ch on 7 December 2026. A by-election for the seat of
// Guy Parmelin is scheduled for 9 December 2026, so refresh after that date.
const EXECUTIVE = {
  1108: {
    role: "President of the Confederation",
    department: "Federal Department of Economic Affairs, Education and Research",
  },
  3828: {
    role: "Vice President of the Federal Council",
    department: "Federal Department of Foreign Affairs",
  },
  4062: { role: "Federal Councillor", department: "Federal Department of Finance" },
  4100: {
    role: "Federal Councillor",
    department: "Federal Department of the Environment, Transport, Energy and Communications",
  },
  4238: { role: "Federal Councillor", department: "Federal Department of Home Affairs" },
  4032: { role: "Federal Councillor", department: "Federal Department of Justice and Police" },
  14904: {
    role: "Federal Councillor",
    department: "Federal Department of Defence, Civil Protection and Sport",
  },
};

const EXECUTIVE_ORDER = [1108, 3828, 4062, 4100, 4238, 4032, 14904];

async function cachedText(name, url) {
  const file = join(CACHE, name);
  try {
    if (!FRESH) {
      const { readFile } = await import("node:fs/promises");
      return await readFile(file, "utf8");
    }
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = await response.text();
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, text, "utf8");
  return text;
}

async function cachedBuffer(name, url) {
  const file = join(CACHE, name);
  try {
    if (!FRESH) {
      const { readFile } = await import("node:fs/promises");
      return await readFile(file);
    }
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, buffer);
  return buffer;
}

function parseCsvLine(line) {
  // The AMTOVZ export uses semicolons and does not quote names containing them.
  return line.split(";");
}

function percentage(text) {
  return Number.parseFloat(String(text).replace("%", "").replace(",", ".")) || 0;
}

function cleanLocality(name) {
  return name.replace(/\s+\d+$/, "").trim();
}

console.log("fetching Swiss Parliament members");
const memberText = await cachedText(
  "members.json",
  "https://ws.parlament.ch/odata.svc/MemberCouncil?$format=json&$filter=Language%20eq%20'EN'%20and%20Active%20eq%20true",
);
const memberJson = JSON.parse(memberText);
const rawMembers = memberJson.d.results ?? memberJson.d;

const members = rawMembers
  .filter((item) => item.Council === 1 || item.Council === 2)
  .map((item) => {
    const canton = item.CantonAbbreviation;
    return {
      id: `ch:parl:${item.PersonNumber}`,
      personNumber: item.PersonNumber,
      name: `${item.FirstName} ${item.LastName}`.trim(),
      party: PARTY_EN[item.PartyName] ?? item.PartyName ?? "Independent",
      partyAbbreviation: PARTY_ABBR_EN[item.PartyName] ?? item.PartyAbbreviation ?? "",
      council: item.Council === 1 ? "national" : "states",
      canton,
      cantonName: CANTON_EN[canton] ?? canton,
      sourceUrl: `https://www.parlament.ch/en/biografie?councillorid=${item.PersonNumber}`,
    };
  });

const seen = new Set();
for (const member of members) {
  if (seen.has(member.id)) throw new Error(`duplicate member ${member.id}`);
  seen.add(member.id);
}

const national = members.filter((member) => member.council === "national");
const states = members.filter((member) => member.council === "states");
if (national.length !== 200) throw new Error(`expected 200 National Council members, got ${national.length}`);
if (states.length !== 46) throw new Error(`expected 46 Council of States members, got ${states.length}`);
if (new Set(national.map((member) => member.canton)).size !== 26) {
  throw new Error("National Council does not cover all 26 cantons");
}

console.log("fetching swisstopo locality register");
const zip = await cachedBuffer(
  "AMTOVZ_CSV_WGS84.csv.zip",
  "https://data.geo.admin.ch/ch.swisstopo-vd.ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz_4326.csv.zip",
);
const csv = unzip(zip, ".csv").toString("utf8").replace(/^\uFEFF/, "");
const lines = csv.trim().split(/\r?\n/);
const header = parseCsvLine(lines[0]).map((cell) => cell.trim());
const index = Object.fromEntries(header.map((name, i) => [name, i]));
for (const required of ["Ortschaftsname", "PLZ4", "Zusatzziffer", "Gemeindename", "BFS-Nr", "Kantonskürzel", "Adressenanteil"]) {
  if (index[required] === undefined) throw new Error(`AMTOVZ is missing ${required}`);
}

const byCode = new Map();
for (const line of lines.slice(1)) {
  const cols = parseCsvLine(line);
  const code = cols[index.PLZ4]?.trim();
  const canton = cols[index["Kantonskürzel"]]?.trim();
  if (!/^\d{4}$/.test(code)) continue;
  // Liechtenstein uses the Swiss postal range but is not part of Switzerland.
  if (!canton) continue;

  const entry = {
    locality: cleanLocality(cols[index.Ortschaftsname]?.trim() ?? ""),
    municipality: cols[index.Gemeindename]?.trim() ?? "",
    bfs: cols[index["BFS-Nr"]]?.trim() ?? "",
    canton,
    share: percentage(cols[index.Adressenanteil]),
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(entry);
}

const postcodes = {};
for (const [code, entries] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const places = [];
  for (const entry of [...entries].sort((a, b) => b.share - a.share)) {
    if (
      places.some(
        (place) =>
          place.locality === entry.locality &&
          place.municipality === entry.municipality &&
          place.canton === entry.canton,
      )
    ) {
      continue;
    }
    places.push({
      locality: entry.locality,
      municipality: entry.municipality,
      bfs: entry.bfs,
      canton: entry.canton,
    });
  }

  const cantons = [...new Set(places.map((place) => place.canton))].sort();
  if (cantons.length === 0) continue;
  postcodes[code] = {
    locality: places[0].locality,
    places,
    cantons,
  };
}

// The official register deliberately omits PO-box and large-account codes such
// as 3001 (Bern) and 6000 (Lucerne). Fill only those gaps from GeoNames; never
// let GeoNames override a locality from swisstopo.
const geonamesZip = await cachedBuffer(
  "CH.zip",
  "https://download.geonames.org/export/zip/CH.zip",
);
const geonames = unzip(geonamesZip, "CH.txt").toString("utf8");
for (const line of geonames.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{4}$/.test(code) || postcodes[code]) continue;
  const place = {
    locality: cols[2]?.trim() ?? "",
    municipality: cols[7]?.trim() ?? cols[2]?.trim() ?? "",
    bfs: cols[8]?.trim() ?? "",
    canton: cols[4]?.trim() ?? "",
  };
  if (!place.canton || !place.locality) continue;
  const existing = postcodes[code] ?? { locality: place.locality, places: [], cantons: [] };
  if (
    !existing.places.some(
      (candidate) =>
        candidate.locality === place.locality &&
        candidate.municipality === place.municipality &&
        candidate.canton === place.canton,
    )
  ) {
    existing.places.push(place);
  }
  existing.cantons = [...new Set(existing.places.map((candidate) => candidate.canton))].sort();
  postcodes[code] = existing;
}

if (Object.keys(postcodes).length < 3000) {
  throw new Error(`expected >3,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.cantons)).size !== 26) {
  throw new Error("postcode register does not cover all 26 cantons");
}

const executiveMembers = rawMembers.filter(
  (item) => item.Council === 99 || item.Council === 98,
);
const councillors = executiveMembers
  .filter((item) => item.Council === 99)
  .sort((a, b) => {
    const ai = EXECUTIVE_ORDER.indexOf(a.PersonNumber);
    const bi = EXECUTIVE_ORDER.indexOf(b.PersonNumber);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  })
  .map((item) => {
    const extra = EXECUTIVE[item.PersonNumber] ?? {
      role: "Federal Councillor",
      department: undefined,
    };
    return {
      id: `ch:fc:${item.PersonNumber}`,
      personNumber: item.PersonNumber,
      name: `${item.FirstName} ${item.LastName}`.trim(),
      party: PARTY_EN[item.PartyName] ?? item.PartyName ?? "Independent",
      partyAbbreviation: PARTY_ABBR_EN[item.PartyName] ?? item.PartyAbbreviation ?? "",
      role: extra.role,
      department: extra.department,
      canton: item.CantonAbbreviation,
      sourceUrl: `https://www.parlament.ch/en/biografie?councillorid=${item.PersonNumber}`,
    };
  });

const chancellorRaw = executiveMembers.find((item) => item.Council === 98);
if (!chancellorRaw) throw new Error("no Federal Chancellor in the OData response");
const chancellor = {
  id: `ch:chancellor:${chancellorRaw.PersonNumber}`,
  personNumber: chancellorRaw.PersonNumber,
  name: `${chancellorRaw.FirstName} ${chancellorRaw.LastName}`.trim(),
  party: PARTY_EN[chancellorRaw.PartyName] ?? chancellorRaw.PartyName ?? "Independent",
  partyAbbreviation: PARTY_ABBR_EN[chancellorRaw.PartyName] ?? chancellorRaw.PartyAbbreviation ?? "",
  role: "Federal Chancellor",
  canton: chancellorRaw.CantonAbbreviation,
  sourceUrl: `https://www.parlament.ch/en/biografie?councillorid=${chancellorRaw.PersonNumber}`,
};

if (councillors.length !== 7) throw new Error(`expected 7 federal councillors, got ${councillors.length}`);

const note =
  "The 2026 presidential year has Guy Parmelin as President and Ignazio Cassis as Vice President. Guy Parmelin has announced his resignation; the Federal Assembly elects his successor on 9 December 2026, so the government snapshot must be refreshed after that date.";

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "postcodes.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "swisstopo — Amtliches Ortschaftenverzeichnis mit Postleitzahl und Perimeter (AMTOVZ), supplemented by GeoNames CH for PO-box and large-account codes",
      postcodes,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Swiss Federal Assembly OData service (ws.parlament.ch), sitting members, language EN",
      note: "The OData service labels parties and cantons in French; this snapshot normalises them to English.",
      members,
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
      source: "Swiss Federal Assembly OData service; departments and presidency verified against admin.ch",
      note,
      councillors,
      chancellor,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

const cantonCoverage = new Set(Object.values(postcodes).flatMap((entry) => entry.cantons));
console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${cantonCoverage.size} cantons, ${national.length} National Council, ${states.length} Council of States, ${councillors.length} federal councillors`,
);
