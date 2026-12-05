// Regenerates the checked-in Great Britain snapshots.
//
//   node scripts/refresh-gb.mjs
//
// Sources:
//   mySociety 2025  full GB postcode -> constituency lookup (CC-BY-4.0)
//   postcodes.io    bulk postcode -> constituency name
//   Parliament API  current 650 MPs, parties, photos
//   Wikidata        monarch and Prime Minister

import { writeFile, mkdir } from "node:fs/promises";
import { Readable } from "node:stream";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "gb", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const POSTCODES =
  "https://pages.mysociety.org/2025-constituencies/data/uk_parliament_2025_postcode_lookup/latest/postcodes_with_con.csv";
const PARLIAMENT = "https://members-api.parliament.uk/api/Members/Search";

async function json(url) {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "representative/0.1" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

function normalizePostcode(value) {
  const compact = value.toUpperCase().replace(/\s+/g, "");
  const match = compact.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/);
  return match ? `${match[1]} ${match[2]}` : null;
}

// --- 1. Postcode sectors -----------------------------------------------------

async function sectors() {
  const res = await fetch(POSTCODES, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`${res.status} from postcode lookup`);

  const counts = new Map(); // sector -> Map(shortCode -> count)
  const representative = new Map(); // shortCode -> postcode[]
  const seen = new Map(); // shortCode -> Set(postcode)

  const rl = createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });
  let lineNo = 0;

  for await (const line of rl) {
    lineNo += 1;
    if (lineNo === 1 || !line) continue;

    const [postcodeRaw, shortCode] = line.split(",");
    const postcode = normalizePostcode(postcodeRaw ?? "");
    if (!postcode || !shortCode) continue;

    const [outward, inward] = postcode.split(" ");
    const sector = `${outward} ${inward[0]}`;

    const tally = counts.get(sector) ?? new Map();
    tally.set(shortCode, (tally.get(shortCode) ?? 0) + 1);
    counts.set(sector, tally);

    // Keep a handful of candidate postcodes per constituency so a terminated
    // one can be skipped during the bulk lookup.
    const seenForCode = seen.get(shortCode) ?? new Set();
    if (!seenForCode.has(postcode)) {
      seenForCode.add(postcode);
      seen.set(shortCode, seenForCode);
      const list = representative.get(shortCode) ?? [];
      if (list.length < 5) list.push(postcode);
      representative.set(shortCode, list);
    }
  }

  const sectorToCode = {};
  for (const [sector, tally] of counts) {
    const [best] = [...tally].sort((a, b) => b[1] - a[1]);
    sectorToCode[sector] = best[0];
  }

  return { sectorToCode, representative };
}

// --- 2. Short code -> constituency name --------------------------------------

async function constituencyNames(representative) {
  const nameByCode = {};
  const unresolved = new Set([...representative.keys()]);

  for (let round = 0; round < 5 && unresolved.size; round += 1) {
    const items = [...unresolved]
      .map((code) => ({ code, postcode: representative.get(code)?.[round] }))
      .filter((item) => item.postcode);
    if (!items.length) break;

    for (let i = 0; i < items.length; i += 100) {
      const batch = items.slice(i, i + 100);
      const res = await fetch("https://api.postcodes.io/postcodes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postcodes: batch.map((item) => item.postcode) }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`${res.status} from postcodes.io`);
      const data = await res.json();

      for (const entry of data.result ?? []) {
        const item = batch.find((candidate) => candidate.postcode === entry.query);
        if (!item || !entry.result) continue;
        const name =
          entry.result.parliamentary_constituency_2024 ??
          entry.result.parliamentary_constituency;
        if (name) {
          nameByCode[item.code] = name;
          unresolved.delete(item.code);
        }
      }
    }
  }

  return { nameByCode, unresolved: [...unresolved] };
}

// --- 3. MPs ------------------------------------------------------------------

async function members() {
  const all = [];
  for (let skip = 0; skip < 700; skip += 20) {
    const page = await json(
      `${PARLIAMENT}?House=Commons&IsCurrentMember=true&take=20&skip=${skip}`,
    );
    all.push(...(page.items ?? []));
    if ((page.items ?? []).length < 20) break;
  }

  const byId = new Map();
  for (const item of all) {
    const value = item.value;
    if (!value) continue;
    byId.set(value.id, {
      id: String(value.id),
      name: value.nameDisplayAs,
      party: value.latestParty?.name ?? null,
      constituency: value.latestHouseMembership?.membershipFrom ?? null,
      photoUrl: `https://members-api.parliament.uk/api/Members/${value.id}/Thumbnail`,
      sourceUrl: `https://members.parliament.uk/member/${value.id}`,
    });
  }

  const byConstituency = {};
  for (const member of byId.values()) {
    if (!member.constituency) continue;
    (byConstituency[member.constituency] ??= []).push(member);
  }
  for (const list of Object.values(byConstituency)) {
    list.sort((a, b) => a.name.localeCompare(b.name, "en"));
  }

  return {
    byConstituency,
    report: {
      members: byId.size,
      constituencies: Object.keys(byConstituency).length,
    },
  };
}

// --- 4. Executive ------------------------------------------------------------

async function wikidata(query) {
  const res = await fetch(
    "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
    {
      headers: {
        accept: "application/sparql-results+json",
        "user-agent": "representative/0.1 (data refresh)",
      },
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error(`${res.status} from Wikidata`);
  return res.json();
}

const qid = (uri) => uri.split("/").pop();

async function executive() {
  const king = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q145 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`);
  const pm = await wikidata(`
SELECT ?person ?personLabel WHERE {
  wd:Q145 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: qid(row.person.value) } : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 monarch, P6 Prime Minister)",
      monarch: person(king.results.bindings[0]),
      primeMinister: person(pm.results.bindings[0]),
    },
    report: { monarch: Boolean(king.results.bindings[0]) },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });

const sectorData = await sectors();
const names = await constituencyNames(sectorData.representative);
const mps = await members();
const exec = await executive();

// Join sectors to constituency names, dropping sectors whose code has no name.
const geography = {};
let dropped = 0;
for (const [sector, code] of Object.entries(sectorData.sectorToCode)) {
  const constituency = names.nameByCode[code];
  if (!constituency) {
    dropped += 1;
    continue;
  }
  geography[sector] = { constituency, code };
}

const write = (name, value) =>
  writeFile(join(DATA, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write("geography.json", {
  generatedAt: GENERATED_AT,
  source: "mySociety 2025 postcode lookup (CC-BY-4.0), aggregated to postcode sectors",
  sectors: geography,
});
await write("members.json", {
  generatedAt: GENERATED_AT,
  source: "UK Parliament Members API (current Commons members)",
  byConstituency: mps.byConstituency,
});
await write("executive.json", exec.file);

const report = {
  sectors: Object.keys(geography).length,
  sectorsDropped: dropped,
  shortCodes: sectorData.representative.size,
  namesResolved: Object.keys(names.nameByCode).length,
  unresolvedCodes: names.unresolved,
  members: mps.report,
  executive: exec.report,
};
console.log(report);

if (mps.report.members !== 650) {
  console.error(`FAIL: expected 650 MPs, got ${mps.report.members}`);
  process.exit(1);
}
if (Object.keys(geography).length < 9000) {
  console.error(`FAIL: expected >9,000 postcode sectors, got ${Object.keys(geography).length}`);
  process.exit(1);
}
