// Refreshes the Austria snapshot.
//
//   node scripts/refresh-at.mjs [--fresh]
//
// Sources:
//  - Parliament Austria Open Data dataset 409 (parliamentarians since 1918),
//    CC BY 4.0. The API is a public POST endpoint and needs no key.
//  - Each person page's ?json=TRUE view for the display name and portrait.
//  - GeoNames AT for postcodes, municipalities and states.
//
// The federal government is a checked-in snapshot: the Parliament dataset only
// contains ministers who also hold a parliamentary mandate, so the cabinet is
// verified against the Federal Chancellery's ministerial list.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "at", "data");
const CACHE = join(HERE, ".cache", "at");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTY_NAMES = {
  SPÖ: "Social Democratic Party of Austria",
  ÖVP: "Austrian People's Party",
  FPÖ: "Freedom Party of Austria",
  NEOS: "NEOS – The New Austria",
  GRÜNE: "The Greens",
  KPÖ: "Communist Party of Austria",
  "BZÖ": "Alliance for the Future of Austria",
  "STRONACH": "Team Stronach",
};

const STATE_NAMES = {
  Burgenland: "Burgenland",
  Kärnten: "Carinthia",
  Niederösterreich: "Lower Austria",
  Oberösterreich: "Upper Austria",
  Salzburg: "Salzburg",
  Steiermark: "Styria",
  Tirol: "Tyrol",
  Vorarlberg: "Vorarlberg",
  Wien: "Vienna",
};

// Verified against the Federal Chancellery on 7 December 2026. The Stocker
// government took office on 3 March 2025 (ÖVP, SPÖ, NEOS).
const GOVERNMENT = [
  {
    name: "Alexander Van der Bellen",
    role: "Federal President",
    party: "Independent",
    sourceUrl: "https://www.bundespraesident.at/",
  },
  {
    name: "Christian Stocker",
    role: "Federal Chancellor",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bundeskanzleramt.gv.at/",
  },
  {
    name: "Andreas Babler",
    role: "Vice Chancellor · Minister for Housing, Arts, Culture, Media and Sport",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.bundeskanzleramt.gv.at/",
  },
  {
    name: "Beate Meinl-Reisinger",
    role: "Minister for European and International Affairs",
    party: "NEOS – The New Austria",
    sourceUrl: "https://www.bmeia.gv.at/",
  },
  {
    name: "Wolfgang Hattmannsdorfer",
    role: "Minister for Economy, Energy and Tourism",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bmaw.gv.at/",
  },
  {
    name: "Gerhard Karner",
    role: "Minister for the Interior",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bmi.gv.at/",
  },
  {
    name: "Claudia Bauer",
    role: "Minister for Europe, Integration and Family",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bundeskanzleramt.gv.at/",
  },
  {
    name: "Klaudia Tanner",
    role: "Minister for Defence",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bmlv.gv.at/",
  },
  {
    name: "Norbert Totschnig",
    role: "Minister for Agriculture and Forestry, Climate and Environmental Protection, Regions and Water",
    party: "Austrian People's Party",
    sourceUrl: "https://www.bml.gv.at/",
  },
  {
    name: "Peter Hanke",
    role: "Minister for Innovation, Mobility and Infrastructure",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.bmk.gv.at/",
  },
  {
    name: "Eva-Maria Holzleitner",
    role: "Minister for Women, Science and Research",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.bmbwf.gv.at/",
  },
  {
    name: "Korinna Schumann",
    role: "Minister for Labour, Social Affairs, Health, Care and Consumer Protection",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.sozialministerium.gv.at/",
  },
  {
    name: "Anna Sporrer",
    role: "Minister for Justice",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.justiz.gv.at/",
  },
  {
    name: "Markus Marterbauer",
    role: "Minister for Finance",
    party: "Social Democratic Party of Austria",
    sourceUrl: "https://www.bmf.gv.at/",
  },
  {
    name: "Christoph Wiederkehr",
    role: "Minister for Education",
    party: "NEOS – The New Austria",
    sourceUrl: "https://www.bmbwf.gv.at/",
  },
];

async function cachedJson(file, url, init) {
  const path = join(CACHE, file);
  try {
    if (!FRESH) {
      const text = await readFile(path, "utf8");
      return JSON.parse(text.replace(/^\uFEFF/, ""));
    }
  } catch {
    // missing cache
  }
  const response = await fetch(url, { ...init, headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = (await response.text()).replace(/^\uFEFF/, "");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text, "utf8");
  return JSON.parse(text);
}

async function cachedBuffer(name, url) {
  const file = join(CACHE, name);
  try {
    if (!FRESH) return await readFile(file);
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, buffer);
  return buffer;
}

async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await mapper(items[index], index);
      }
    }),
  );
  return results;
}

console.log("fetching Austrian parliamentarians");
const dataset = await cachedJson(
  "parliamentarians.json",
  "https://www.parlament.gv.at/Filter/api/filter/data/409?1=1&showAll=true&export=true",
  { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
);

const current = [];
for (const row of dataset.rows) {
  const mandate = row[5]?.mandate_kompakt?.mandate?.find(
    (entry) => entry.aktiv === true && (entry.gremium === "NR" || entry.gremium === "BR"),
  );
  if (!mandate) continue;
  const detail = (row[5]?.mandate_detail ?? []).find(
    (entry) => entry.mand_code === mandate.gremium && !entry.mandat_bis,
  );
  current.push({
    row,
    mandate,
    detail,
    chamber: mandate.gremium === "NR" ? "national" : "federal",
    personId: String(row[9]).replace(/^\/person\//, ""),
  });
}

const national = current.filter((entry) => entry.chamber === "national");
const federal = current.filter((entry) => entry.chamber === "federal");
if (national.length !== 183) throw new Error(`expected 183 National Council members, got ${national.length}`);
if (federal.length !== 60) throw new Error(`expected 60 Federal Council members, got ${federal.length}`);

console.log("fetching 243 person pages");
const people = await mapLimit(current, 12, async (entry) => {
  const person = await cachedJson(
    join("persons", `${entry.personId}.json`),
    `https://www.parlament.gv.at/person/${entry.personId}?json=TRUE`,
  );
  return {
    personId: entry.personId,
    name: person.content?.headingbox?.title_plain ?? person.content?.headingbox?.title,
    photo: person.content?.banner?.portrait?.src,
  };
});
const personById = new Map(people.map((person) => [person.personId, person]));

function stateFor(entry) {
  const mandate = entry.mandate;
  const states = Object.keys(STATE_NAMES);
  let raw = entry.detail?.wahlkreis_bundesland ?? mandate.wahlkreis_bundesland;
  if (!states.includes(raw)) {
    raw = states.find((state) => String(entry.row[8]).includes(state));
  }
  if (raw && STATE_NAMES[raw]) return raw;
  if (entry.chamber === "national" && mandate.wahlkreis === "Bundeswahlvorschlag") {
    return null;
  }
  throw new Error(`cannot determine state for ${entry.row[0]} (${mandate.wahlkreis})`);
}

const members = current.map((entry) => {
  const person = personById.get(entry.personId);
  const state = stateFor(entry);
  const partyCode = entry.detail?.wahlpartei_code ?? entry.mandate.wahlpartei ?? JSON.parse(entry.row[4] ?? '[""]')[0];
  return {
    id: `at:parl:${entry.personId}`,
    personId: entry.personId,
    name: person?.name ?? entry.row[0],
    chamber: entry.chamber,
    state,
    stateName: state ? STATE_NAMES[state] : null,
    constituency:
      !state
        ? "Federal list"
        : entry.chamber === "national"
          ? entry.mandate.wahlkreis === "Bundeswahlvorschlag"
            ? `${STATE_NAMES[state]} · federal list`
            : entry.mandate.wahlkreis || STATE_NAMES[state]
          : `Delegated by the ${STATE_NAMES[state]} Landtag`,
    party: PARTY_NAMES[partyCode] ?? partyCode,
    partyAbbreviation: partyCode,
    photoUrl: person?.photo ? `https://www.parlament.gv.at${person.photo}` : undefined,
    sourceUrl: `https://www.parlament.gv.at/person/${entry.personId}`,
  };
});

const states = new Set(members.map((member) => member.state).filter(Boolean));
if (states.size !== 9) throw new Error(`expected 9 states, got ${states.size}`);
const federalList = members.filter((member) => member.chamber === "national" && !member.state);
if (federalList.length !== 19) {
  throw new Error(`expected 19 National Council federal-list members, got ${federalList.length}`);
}
if (members.some((member) => member.chamber === "federal" && !member.state)) {
  throw new Error("every Federal Council member must belong to a state");
}

console.log("fetching GeoNames AT postcodes");
const geoZip = await cachedBuffer("AT.zip", "https://download.geonames.org/export/zip/AT.zip");
const geoText = unzip(geoZip, "AT.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{4}$/.test(code)) continue;
  if (!STATE_NAMES[cols[3]]) continue;
  const place = {
    locality: (cols[2]?.trim() ?? "").replace(/,\d+\.Bez\..*$/, ""),
    municipality: cols[5]?.trim() ?? "",
    state: cols[3],
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const municipalities = [...new Set(places.map((place) => place.municipality).filter(Boolean))];
  const statesForCode = [...new Set(places.map((place) => place.state))].sort();
  const localities = [...new Set(places.map((place) => place.locality).filter(Boolean))];
  if (!municipalities.length || !statesForCode.length) continue;
  postcodes[code] = {
    locality: localities[0] ?? municipalities[0],
    localities: localities.slice(0, 8),
    municipalities,
    states: statesForCode,
  };
}

if (Object.keys(postcodes).length < 2000) {
  throw new Error(`expected >2,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 9) {
  throw new Error("postcode register does not cover all nine states");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Parliament Austria Open Data, dataset 409 (parliamentarians since 1918), CC BY 4.0",
      note:
        "Only mandates marked active are included: 183 National Council members (164 state members and 19 federal-list members) and 60 Federal Council members. The Federal Council is delegated by the nine Landtage.",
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
      source: "GeoNames AT postal-code export (CC BY 4.0), aggregated by postcode",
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
        "Federal Chancellery ministerial list and the President's office; cabinet verified 7 December 2026",
      note:
        "The Stocker government (ÖVP, SPÖ, NEOS) took office on 3 March 2025. State secretaries are not listed.",
      officials: GOVERNMENT,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${national.length} National Council, ${federal.length} Federal Council, ${GOVERNMENT.length} government officials, ${states.size} states`,
);
