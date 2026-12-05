// Regenerates the Netherlands snapshots.
//
//   node scripts/refresh-nl.mjs
//   node scripts/refresh-party-logos.mjs   (party logos)
//
// Sources:
//   CBS              PC6 -> municipality (2026), aggregated to PC4
//   PDOK             province for each municipality
//   Tweede Kamer     current 150 members (OData), photos and profile links
//   Wikipedia        current 31 Dutch MEPs
//   Wikidata         King and Prime Minister

import { writeFile, mkdir, readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { createInterface } from "node:readline";
import { inflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "nl", "data");
const EU_DATA = join(ROOT, "src", "countries", "eu", "data");
const CACHE = join(HERE, ".cache");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const CBS_ZIP = "https://download.cbs.nl/postcode/pc6hnr20260801_gwb.zip";
const TK_PAGE = "https://www.tweedekamer.nl/kamerleden_en_commissies/alle_kamerleden";
const MEMBERS = "https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Persoon";
const MEP_PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_the_Netherlands,_2024%E2%80%932029";

const KING_NAME = "Willem-Alexander";
const PARTY_SHORT = { "Democrats 66": "D66", "Democraten 66": "D66" };

// --- helpers -----------------------------------------------------------------

async function json(url, headers = {}) {
  const res = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "representative/0.1", ...headers },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

async function text(url, headers = {}) {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)", ...headers },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.text();
}

async function cached(url, filename) {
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

// Minimal ZIP reader, so the refresh script needs no extra dependency. CBS
// publishes the PC6 table only as a zip.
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

// --- 1. Postcode -> municipality --------------------------------------------

async function geography() {
  const zip = await cached(CBS_ZIP, "pc6hnr-2026.zip");
  const entries = zipEntries(zip);
  const pc6Name = [...entries.keys()].find((name) => /^pc6hnr.*\.csv$/.test(name));
  const gemName = [...entries.keys()].find((name) => /^gem_.*\.csv$/.test(name));
  if (!pc6Name || !gemName) throw new Error("CBS zip is missing the expected CSV files");

  const municipalities = new Map();
  for (const line of unzip(zip, entries.get(gemName)).toString("utf8").split(/\r?\n/)) {
    if (!line || /^Gemeente/.test(line)) continue;
    const [code, name] = line.split(";");
    if (code && name) municipalities.set(code, name);
  }

  const counts = new Map(); // pc4 -> Map(gemCode -> address count)
  const csv = unzip(zip, entries.get(pc6Name));
  const rl = createInterface({ input: Readable.from([csv]), crlfDelay: Infinity });
  let header = true;
  let rows = 0;

  for await (const line of rl) {
    if (header) {
      header = false;
      continue;
    }
    const parts = line.split(";");
    if (parts.length < 5) continue;
    const pc4 = parts[0].slice(0, 4);
    const gem = parts[4];
    if (!/^\d{4}$/.test(pc4) || !gem) continue;
    const tally = counts.get(pc4) ?? new Map();
    tally.set(gem, (tally.get(gem) ?? 0) + 1);
    counts.set(pc4, tally);
    rows += 1;
  }

  const chosen = new Map(); // pc4 -> { gem, split, pc4ForProvince }
  for (const [pc4, tally] of counts) {
    const sorted = [...tally].sort((a, b) => b[1] - a[1]);
    chosen.set(pc4, { gem: sorted[0][0], split: sorted.length > 1 });
  }

  // One representative PC4 per municipality is enough for its province. PDOK
  // returns the current province name; this also catches municipality mergers.
  const representatives = new Map();
  for (const [pc4, entry] of chosen) {
    if (!representatives.has(entry.gem)) representatives.set(entry.gem, pc4);
  }

  const provinces = new Map();
  const queue = [...representatives];
  for (let i = 0; i < queue.length; i += 8) {
    await Promise.all(
      queue.slice(i, i + 8).map(async ([gem, pc4]) => {
        const url = `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=${pc4}&rows=1&fq=type%3Apostcode&fl=provincienaam`;
        let lastError;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const data = await json(url);
            const province = data.response?.docs?.[0]?.provincienaam;
            if (province) {
              provinces.set(gem, province);
              return;
            }
            lastError = new Error(`no province for ${gem} (${pc4})`);
          } catch (error) {
            lastError = error;
          }
        }
        throw lastError;
      }),
    );
  }

  const postcodes = {};
  for (const pc4 of [...chosen.keys()].sort()) {
    const { gem } = chosen.get(pc4);
    const municipality = municipalities.get(gem);
    const province = provinces.get(gem);
    if (!municipality || !province) continue;
    postcodes[pc4] = { municipality, municipalityCode: gem, province };
  }

  return {
    postcodes,
    report: {
      rows,
      postcodes: Object.keys(postcodes).length,
      municipalities: provinces.size,
      splitPostcodes: [...chosen.values()].filter((entry) => entry.split).length,
    },
  };
}

// --- 2. Tweede Kamer ---------------------------------------------------------

async function members() {
  const filter = encodeURIComponent("Verwijderd eq false and Functie eq 'Tweede Kamerlid'");
  const expand = encodeURIComponent("FractieZetelPersoon($expand=FractieZetel($expand=Fractie))");
  const [odata, page] = await Promise.all([
    json(`${MEMBERS}?$filter=${filter}&$top=200&$expand=${expand}`),
    text(TK_PAGE),
  ]);

  const cards = page
    .split('<div data-history-node-id="')
    .slice(1)
    .map((block) => {
      const name = block
        .match(/<a href="\/kamerleden_en_commissies\/alle_kamerleden\/[^"]+"[^>]*>([^<]+)<\/a>/)?.[1]
        ?.trim();
      const img = block.match(
        /src="([^"]*external_data_ggm_sync\/photos\/([0-9a-f-]+)\.jpg[^"]*)"/,
      );
      const href = block.match(
        /href="(\/kamerleden_en_commissies\/alle_kamerleden\/[^"]+)"/,
      )?.[1];
      const party = block.match(
        /<span class="u-text-sm u-text-primary">([^<]+)<\/span>/,
      )?.[1]?.trim();
      return name
        ? {
            name,
            id: img?.[2],
            photo: img?.[1] ? `https://www.tweedekamer.nl${img[1]}` : null,
            href: href ? `https://www.tweedekamer.nl${href}` : null,
            party,
          }
        : null;
    })
    .filter(Boolean);

  const byId = new Map(cards.filter((card) => card.id).map((card) => [card.id, card]));
  const byName = new Map(cards.map((card) => [card.name, card]));

  const list = (odata.value ?? []).map((person) => {
    const seats = (person.FractieZetelPersoon ?? [])
      .filter((seat) => !seat.TotEnMet && !seat.Verwijderd)
      .sort((a, b) => (b.Van ?? "").localeCompare(a.Van ?? ""));
    const faction = seats[0]?.FractieZetel?.Fractie;
    const name = [person.Roepnaam || person.Voornamen, person.Tussenvoegsel, person.Achternaam]
      .filter(Boolean)
      .join(" ");
    const card = byId.get(person.Id) ?? byName.get(name);
    return {
      id: person.Id,
      name,
      surname: person.Achternaam,
      party: faction?.Afkorting ?? null,
      partyName: faction?.NaamNL ?? null,
      photoUrl: card?.photo ?? null,
      sourceUrl:
        card?.href ??
        `https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Persoon(${person.Id})`,
    };
  });

  if (list.length !== 150) throw new Error(`expected 150 members, got ${list.length}`);
  if (new Set(list.map((member) => member.id)).size !== 150) {
    throw new Error("duplicate member ids");
  }

  const missing = list.filter((member) => !byId.has(member.id) && !byName.has(member.name));
  if (missing.length) {
    throw new Error(`no Tweede Kamer card for: ${missing.map((m) => m.name).join(", ")}`);
  }

  list.sort(
    (a, b) =>
      a.surname.localeCompare(b.surname, "nl") || a.name.localeCompare(b.name, "nl"),
  );

  return {
    members: list.map(({ surname, ...member }) => member),
    report: {
      members: list.length,
      parties: new Set(list.map((member) => member.party)).size,
      photos: list.filter((member) => member.photoUrl).length,
    },
  };
}

// --- 3. Executive ------------------------------------------------------------

async function sparql(query) {
  const data = await json(
    "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
    { accept: "application/sparql-results+json" },
  );
  return data.results?.bindings ?? [];
}

async function executive() {
  const [kingRows, pmRows, partyRows] = await Promise.all([
    sparql(`SELECT ?person ?personLabel WHERE {
      wd:Q55 wdt:P35 ?person .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,nl". }
    }`),
    sparql(`SELECT ?person ?personLabel WHERE {
      wd:Q55 wdt:P6 ?person .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,nl". }
    }`),
    sparql(`SELECT ?party ?partyLabel WHERE {
      wd:Q28860866 wdt:P102 ?party .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en,nl". }
    }`),
  ]);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: row.person.value.split("/").pop() } : null;

  const king = person(kingRows[0]);
  const pm = person(pmRows[0]);
  if (king) king.name = KING_NAME;

  const partyLabel = partyRows[0]?.partyLabel?.value;
  const primeMinister = pm
    ? { ...pm, party: PARTY_SHORT[partyLabel] ?? partyLabel ?? null }
    : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 monarch, P6 Prime Minister)",
      monarch: king,
      primeMinister,
    },
    report: { monarch: Boolean(king), primeMinister: Boolean(primeMinister) },
  };
}

// --- 4. MEPs -----------------------------------------------------------------

async function meps() {
  const html = await text(MEP_PAGE);
  const table = [...html.matchAll(/<table[\s\S]*?<\/table>/g)][0]?.[0];
  if (!table) throw new Error("MEP table not found");

  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((row) => {
    const cells = [...row[1].matchAll(/<(t[dh])([^>]*)>([\s\S]*?)<\/\1>/g)];
    // Colour swatches are style-only cells; skip them so columns stay aligned.
    return cells.filter((cell) => !/\bstyle=/.test(cell[2])).map((cell) => cleanCell(cell[3]));
  });

  const members = rows
    .filter((row) => row.length >= 5 && row[0] && row[0] !== "Name" && !row[4])
    .map((row) => ({ name: row[0], party: row[1], group: row[2], begin: row[3] }));

  if (members.length !== 31) {
    throw new Error(`expected 31 current Dutch MEPs, parsed ${members.length}`);
  }

  const slug = (name) =>
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: MEP_PAGE,
      note: "current term snapshot from the Wikipedia delegation page",
      meps: members.map((member) => ({
        id: slug(member.name),
        name: member.name,
        party: member.party,
        epGroup: member.group,
      })),
    },
    report: { meps: members.length },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await mkdir(EU_DATA, { recursive: true });

const geo = await geography();
const tk = await members();
const exec = await executive();
const eu = await meps();

const write = (path, value) =>
  writeFile(path, JSON.stringify(value, null, 2) + "\n", "utf8");

await write(join(DATA, "geography.json"), {
  generatedAt: GENERATED_AT,
  source:
    "CBS PC6 to municipality 2026 (aggregated to PC4); PDOK Locatieserver for provinces",
  postcodes: geo.postcodes,
});
await write(join(DATA, "members.json"), {
  generatedAt: GENERATED_AT,
  source: "Tweede Kamer Open Data (OData) and tweedekamer.nl",
  members: tk.members,
});
await write(join(DATA, "executive.json"), exec.file);
await write(join(EU_DATA, "meps-nl.json"), eu.file);

console.log({
  geography: geo.report,
  members: tk.report,
  executive: exec.report,
  meps: eu.report,
});

if (geo.report.postcodes < 4_000) {
  console.error(`FAIL: expected >4,000 PC4 postcodes, got ${geo.report.postcodes}`);
  process.exit(1);
}
