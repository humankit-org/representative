// Builds Norway's snapshots from live sources.
//
//   node scripts/refresh-no.mjs
//
// Sources:
//   - Bring postnummerregister (postcode -> municipality)
//   - SSB classification 543 / correspondence table 2215
//     (municipality -> Storting constituency, which follows the 19 pre-2020
//     counties rather than the current 15 counties)
//   - Stortinget open data (current members and the cabinet)
//   - Wikipedia lists of current mayors and county mayors (2023-2027)
//   - Wikidata for the monarch
//
// The script refuses to write a partial snapshot: every real municipality must
// have a mayor and a constituency, and the chamber/cabinet counts are checked.

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const OUT = join(ROOT, "src", "countries", "no", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);
const UA = "representative/0.1 (Norwegian representatives; local use)";

const BRING = "https://www.bring.no/postnummerregister-ansi.txt";
const SSB_CORRESPONDENCE = "https://data.ssb.no/api/klass/v1/correspondencetables/2215";
const STORTING_MEMBERS = "https://data.stortinget.no/eksport/dagensrepresentanter?format=json";
const STORTING_CABINET = "https://data.stortinget.no/eksport/regjering?format=json";
const MAYORS_PAGE =
  "https://no.wikipedia.org/wiki/" +
  encodeURIComponent("Liste over ordførere i Norge 2023–2027").replace(/%20/g, "_");
const COUNTY_MAYORS_PAGE =
  "https://no.wikipedia.org/wiki/" +
  encodeURIComponent("Liste over Norges fylkesordførere").replace(/%20/g, "_");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, kind = "text") {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": UA,
          accept: kind === "json" ? "application/json" : "*/*",
        },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`${response.status} from ${url}`);
        await sleep(1500 * attempt);
        continue;
      }
      if (!response.ok) throw new Error(`${response.status} from ${url}`);
      if (kind === "json") return await response.json();
      if (kind === "buffer") return await response.arrayBuffer();
      return await response.text();
    } catch (error) {
      lastError = error;
      await sleep(1000 * attempt);
    }
  }
  throw lastError;
}

function cellText(html) {
  return html
    .replace(/<br[^>]*>/gi, "\n")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&#160;/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function firstWikitable(html) {
  const table = html.match(
    /<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/i,
  );
  if (!table) throw new Error("No wikitable found");
  return [...table[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((row) =>
    [...row[1].matchAll(/<(td|th)[^>]*>([\s\S]*?)<\/\1>/gi)].map((cell) =>
      cellText(cell[2]),
    ),
  );
}

const PARTY_ALIASES = {
  Ap: "Arbeiderpartiet",
  H: "Høyre",
  Frp: "Fremskrittspartiet",
  FrP: "Fremskrittspartiet",
  KrF: "Kristelig Folkeparti",
  Sp: "Senterpartiet",
  SV: "Sosialistisk Venstreparti",
  V: "Venstre",
  R: "Rødt",
  MDG: "Miljøpartiet De Grønne",
  BL: "Bygdeliste",
  LL: "Lokale lister",
  TvP: "Tverrpolitisk liste",
  Tvp: "Tverrpolitisk liste",
};

const KNOWN_PARTY_TOKENS = new Set([
  ...Object.keys(PARTY_ALIASES),
  "Uavh.",
  "Uavh",
]);

function currentMayorName(value) {
  const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
  let line = (lines[lines.length - 1] ?? "").replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
  const changed = line.match(
    /\btil\s+[\d.]+\s*\)?\s*(.+?)\s*\(?\s*\bfra\s+[\d.]+\s*\)?\s*$/i,
  );
  if (changed) return changed[1].trim();
  return line.replace(/\s*\(?\s*\bfra\s+[\d.]+\s*\)?\s*$/i, "").trim();
}

function currentMayorParty(value) {
  const lines = value.split("\n").map((line) => line.trim()).filter(Boolean);
  let line = (lines[lines.length - 1] ?? "").replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const tokens = line.split(/[\s/]+/).filter(Boolean);
  const allKnown = tokens.length > 1 && tokens.every((token) => KNOWN_PARTY_TOKENS.has(token));
  if (allKnown) {
    const last = tokens[tokens.length - 1];
    return PARTY_ALIASES[last] ?? last;
  }
  return PARTY_ALIASES[line] ?? line;
}

function titleCase(value) {
  return value
    .toLocaleLowerCase("nb-NO")
    .replace(/(^|[\s-])(\p{L})/gu, (_, prefix, letter) => prefix + letter.toLocaleUpperCase("nb-NO"));
}

function withWidth(url, width) {
  return `${url}${url.includes("?") ? "&" : "?"}width=${width}`;
}

const ROLE_MAP = {
  Statsminister: "Prime Minister",
  "Helse- og omsorgsminister": "Minister of Health and Care Services",
  Finansminister: "Minister of Finance",
  Utenriksminister: "Minister of Foreign Affairs",
  Energiminister: "Minister of Energy",
  "Kultur- og likestillingsminister": "Minister of Culture and Equality",
  "Kommunal- og distriktsminister": "Minister of Local Government and Regional Development",
  Næringsminister: "Minister of Trade and Industry",
  Kunnskapsminister: "Minister of Education",
  "Fiskeri- og havminister": "Minister of Fisheries and the Sea",
  Forsvarsminister: "Minister of Defence",
  "Justis- og beredskapsminister": "Minister of Justice and Public Security",
  "Arbeids- og inkluderingsminister": "Minister of Labour and Social Inclusion",
  "Klima- og miljøminister": "Minister of Climate and the Environment",
  Utviklingsminister: "Minister of International Development",
  "Barne- og familieminister": "Minister of Children and Families",
  "Landbruks- og matminister": "Minister of Agriculture and Food",
  "Forsknings- og høyere utdanningsminister": "Minister of Research and Higher Education",
  "Digitaliserings- og forvaltningsminister": "Minister of Digitalisation and Public Administration",
  Samferdselsminister: "Minister of Transport",
};

const [bringBuffer, correspondence, storting, cabinet, mayorsHtml, countyMayorsHtml] =
  await Promise.all([
    fetchWithRetry(BRING, "buffer"),
    fetchWithRetry(SSB_CORRESPONDENCE, "json"),
    fetchWithRetry(STORTING_MEMBERS, "json"),
    fetchWithRetry(STORTING_CABINET, "json"),
    fetchWithRetry(MAYORS_PAGE),
    fetchWithRetry(COUNTY_MAYORS_PAGE),
  ]);

const municipalityToConstituency = new Map();
for (const row of correspondence.correspondenceMaps ?? []) {
  const constituency = row.sourceName.replace(/ valgdistrikt$/, "");
  const previous = municipalityToConstituency.get(row.targetCode);
  if (previous && previous !== constituency) {
    throw new Error(`Municipality ${row.targetCode} maps to both ${previous} and ${constituency}`);
  }
  municipalityToConstituency.set(row.targetCode, constituency);
}

const mayorRows = firstWikitable(mayorsHtml);
const mayors = {};
for (const cells of mayorRows) {
  if (!/^\d{4}$/.test(cells[0] ?? "")) continue;
  const [code, municipality, county] = cells;
  const name = currentMayorName(cells[4] ?? "");
  const party = currentMayorParty(cells[5] ?? "");
  if (!name) throw new Error(`No mayor name for ${code} ${municipality}`);
  mayors[code] = { name, party: party || null, municipality, county };
}
if (Object.keys(mayors).length !== 357) {
  throw new Error(`Expected 357 mayors, got ${Object.keys(mayors).length}`);
}

const countyMayorRows = firstWikitable(countyMayorsHtml);
const countyMayors = {};
for (const cells of countyMayorRows) {
  if (!cells[0] || cells[0] === "Fylke" || cells.length < 3) continue;
  countyMayors[cells[0]] = {
    name: cells[1],
    party: cells[2] || null,
  };
}
if (Object.keys(countyMayors).length !== 15) {
  throw new Error(`Expected 15 county mayors, got ${Object.keys(countyMayors).length}`);
}
for (const county of new Set(Object.values(mayors).map((mayor) => mayor.county))) {
  if (!countyMayors[county]) {
    throw new Error(`No county mayor for ${county}`);
  }
}

const lines = Buffer.from(bringBuffer).toString("latin1").split(/\r?\n/).filter(Boolean);
const postcodes = {};
for (const line of lines) {
  const [postcode, city, code, municipality] = line.split("\t");
  if (!postcode || !/^\d{4}$/.test(postcode)) continue;
  if (code === "9999") continue;

  const special = code === "2100" || code === "2211";
  const mayor = mayors[code];
  if (!mayor && !special) {
    throw new Error(`No mayor for municipality ${code} (${municipality})`);
  }
  const county = mayor?.county ?? (code === "2100" ? "Svalbard" : "Jan Mayen");
  const constituency = municipalityToConstituency.get(code) ?? null;
  if (!constituency && !special) {
    throw new Error(`No Storting constituency for municipality ${code} (${municipality})`);
  }

  postcodes[postcode] = {
    city: titleCase(city),
    municipality: mayor?.municipality ?? titleCase(municipality),
    municipalityCode: code,
    county,
    constituency,
  };
}
if (Object.keys(postcodes).length !== 5112) {
  throw new Error(`Expected 5,112 postcodes, got ${Object.keys(postcodes).length}`);
}

const memberList = storting.dagensrepresentanter_liste ?? [];
if (memberList.length !== 169) {
  throw new Error(`Expected 169 sitting members, got ${memberList.length}`);
}
const members = memberList
  .map((member) => ({
    id: member.id,
    name: `${member.fornavn} ${member.etternavn}`,
    party: member.parti?.navn ?? null,
    partyShort: member.parti?.id ?? null,
    constituency: member.fylke?.navn ?? null,
    email: member.epost ?? null,
    substitute: Boolean(member.vara_representant),
    substituteFor: member.fast_vara_for
      ? `${member.fast_vara_for.fornavn} ${member.fast_vara_for.etternavn}`
      : null,
    photoUrl: `https://data.stortinget.no/eksport/personbilde?personid=${encodeURIComponent(member.id)}&storrelse=middels`,
    sourceUrl: `https://www.stortinget.no/no/Representanter-og-komiteer/Representantene/Representant/?perid=${encodeURIComponent(member.id)}`,
  }))
  .sort(
    (a, b) =>
      (a.constituency ?? "").localeCompare(b.constituency ?? "", "nb") ||
      a.name.localeCompare(b.name, "nb"),
  );
const constituencies = new Set(members.map((member) => member.constituency));
if (constituencies.size !== 19) {
  throw new Error(`Expected 19 Storting constituencies, got ${constituencies.size}`);
}

const ministerList = cabinet.regjeringsmedlemmer_liste ?? [];
if (ministerList.length !== 20) {
  throw new Error(`Expected 20 ministers, got ${ministerList.length}`);
}
const ministers = ministerList
  .sort((a, b) => a.sortering - b.sortering)
  .map((minister) => ({
    id: minister.id,
    name: `${minister.fornavn} ${minister.etternavn}`,
    title: minister.tittel,
    role: ROLE_MAP[minister.tittel] ?? minister.tittel,
    department: minister.departement,
    party: minister.parti?.navn ?? null,
    photoUrl: `https://data.stortinget.no/eksport/personbilde?personid=${encodeURIComponent(minister.id)}&storrelse=middels`,
    sourceUrl: `https://www.stortinget.no/no/Representanter-og-komiteer/Representantene/Representant/?perid=${encodeURIComponent(minister.id)}`,
  }));
if (!ministers.some((minister) => minister.title === "Statsminister")) {
  throw new Error("No Statsminister in the cabinet");
}

const kingQuery = `SELECT ?monarch ?monarchLabel ?image WHERE {
  wd:Q20 wdt:P35 ?monarch .
  OPTIONAL { ?monarch wdt:P18 ?image }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
const kingData = await fetchWithRetry(
  `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(kingQuery)}`,
  "json",
);
const kingBindings = kingData.results?.bindings ?? [];
if (kingBindings.length !== 1) {
  throw new Error(`Expected exactly one current monarch, got ${kingBindings.length}`);
}
const kingBinding = kingBindings[0];
const kingName = kingBinding.monarchLabel.value.replace(/ of Norway$/, "");
const king = {
  name: kingName,
  wikidataId: kingBinding.monarch.value.split("/").pop(),
  photoUrl: kingBinding.image
    ? withWidth(kingBinding.image.value.replace(/^http:/, "https:"), 330)
    : null,
  sourceUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(kingName.replace(/ /g, "_"))}`,
};

const postcodeFile = {
  generatedAt: GENERATED_AT,
  source: "Bring postnummerregister (ANSI); SSB classification 131/543",
  postcodes,
};

const mayorFile = {
  generatedAt: GENERATED_AT,
  source:
    "Wikipedia — Liste over ordførere i Norge 2023–2027; Liste over Norges fylkesordførere",
  mayors,
  countyMayors,
};

const stortingFile = {
  generatedAt: GENERATED_AT,
  source: "Stortinget open data — dagens representanter",
  period: "2025–2029",
  members,
};

const executiveFile = {
  generatedAt: GENERATED_AT,
  source: "Stortinget open data (regjering); Wikidata P35 (monarch)",
  king,
  ministers,
};

await writeFile(join(OUT, "postcodes.json"), JSON.stringify(postcodeFile, null, 2) + "\n");
await writeFile(join(OUT, "mayors.json"), JSON.stringify(mayorFile, null, 2) + "\n");
await writeFile(join(OUT, "storting.json"), JSON.stringify(stortingFile, null, 2) + "\n");
await writeFile(join(OUT, "executive.json"), JSON.stringify(executiveFile, null, 2) + "\n");

console.log(
  `wrote ${Object.keys(postcodes).length} postcodes, ${Object.keys(mayors).length} mayors, ` +
    `${Object.keys(countyMayors).length} county mayors, ${members.length} Storting members, ` +
    `${ministers.length} ministers, King ${king.name}`,
);
