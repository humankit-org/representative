// Refreshes the Mexico snapshot.
//
//   node scripts/refresh-mx.mjs [--fresh]
//
// Members and photos come from OpenCodice's CC0 congreso-mexicano dataset,
// which mirrors the federal Sistema de Información Legislativa (SIL). The
// postcode spine is GeoNames' MX postal-code export, because SEPOMEX does not
// publish a stable bulk download. Mexico has no free national postcode-to-
// federal-district join, so a postcode resolves to its state and the whole
// state delegation is listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "mx", "data");
const CACHE = join(HERE, ".cache", "mx");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const PARTIES = {
  PRI: "Institutional Revolutionary Party",
  PAN: "National Action Party",
  Morena: "Morena",
  PVEM: "Ecologist Green Party of Mexico",
  PT: "Labor Party",
  MC: "Citizens' Movement",
  "Ind.": "Independent",
  "Sin Partido": "Independent",
};

const STATE_NAMES = {
  aguascalientes: "Aguascalientes",
  "baja-california": "Baja California",
  "baja-california-sur": "Baja California Sur",
  campeche: "Campeche",
  cdmx: "Ciudad de México",
  chiapas: "Chiapas",
  chihuahua: "Chihuahua",
  coahuila: "Coahuila",
  colima: "Colima",
  durango: "Durango",
  edomex: "Estado de México",
  guanajuato: "Guanajuato",
  guerrero: "Guerrero",
  hidalgo: "Hidalgo",
  jalisco: "Jalisco",
  michoacan: "Michoacán",
  morelos: "Morelos",
  nayarit: "Nayarit",
  "nuevo-leon": "Nuevo León",
  oaxaca: "Oaxaca",
  puebla: "Puebla",
  queretaro: "Querétaro",
  "quintana-roo": "Quintana Roo",
  "san-luis-potosi": "San Luis Potosí",
  sinaloa: "Sinaloa",
  sonora: "Sonora",
  tabasco: "Tabasco",
  tamaulipas: "Tamaulipas",
  tlaxcala: "Tlaxcala",
  veracruz: "Veracruz",
  yucatan: "Yucatán",
  zacatecas: "Zacatecas",
};

function fold(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const GEONAMES_STATE = {
  aguascalientes: "aguascalientes",
  "baja california": "baja-california",
  "baja california sur": "baja-california-sur",
  campeche: "campeche",
  chiapas: "chiapas",
  chihuahua: "chihuahua",
  "coahuila de zaragoza": "coahuila",
  colima: "colima",
  "distrito federal": "cdmx",
  durango: "durango",
  guanajuato: "guanajuato",
  guerrero: "guerrero",
  hidalgo: "hidalgo",
  jalisco: "jalisco",
  mexico: "edomex",
  "michoacan de ocampo": "michoacan",
  morelos: "morelos",
  nayarit: "nayarit",
  "nuevo leon": "nuevo-leon",
  oaxaca: "oaxaca",
  puebla: "puebla",
  queretaro: "queretaro",
  "quintana roo": "quintana-roo",
  "san luis potosi": "san-luis-potosi",
  sinaloa: "sinaloa",
  sonora: "sonora",
  tabasco: "tabasco",
  tamaulipas: "tamaulipas",
  tlaxcala: "tlaxcala",
  "veracruz de ignacio de la llave": "veracruz",
  yucatan: "yucatan",
  zacatecas: "zacatecas",
};

async function cachedJson(path, url) {
  const file = join(CACHE, path);
  try {
    if (!FRESH) return JSON.parse(await readFile(file, "utf8"));
  } catch {
    // missing cache
  }
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const text = await response.text();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text, "utf8");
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
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

console.log("fetching OpenCodice mandate tree");
const tree = await cachedJson(
  "tree.json",
  "https://api.github.com/repos/OpenCodice/congreso-mexicano/git/trees/main?recursive=1",
);
const mandatePaths = tree.tree
  .filter((item) => /^mandatos\/lxvi\/(diputados|senado)\/.*\.json$/.test(item.path))
  .map((item) => item.path);
if (mandatePaths.length !== 785) {
  throw new Error(`expected 785 mandate files, got ${mandatePaths.length}`);
}

console.log(`fetching ${mandatePaths.length} mandate files`);
const mandates = await mapLimit(mandatePaths, 16, async (path) => {
  const name = path.replaceAll("/", "__");
  return cachedJson(
    join("mandatos", name),
    `https://raw.githubusercontent.com/OpenCodice/congreso-mexicano/main/${path}`,
  );
});

const active = mandates.filter((mandate) => /^Activo/i.test(mandate.estatus ?? ""));
const deputies = active.filter((mandate) => mandate.organization_id === "camara-de-diputados");
const senators = active.filter((mandate) => mandate.organization_id === "senado");
if (deputies.length !== 500) throw new Error(`expected 500 sitting deputies, got ${deputies.length}`);
if (senators.length !== 128) throw new Error(`expected 128 sitting senators, got ${senators.length}`);
if (new Set(active.map((mandate) => mandate.person_id)).size !== 628) {
  throw new Error("sitting mandates do not identify 628 unique people");
}

console.log("fetching 628 person records");
const persons = await mapLimit(
  [...new Set(active.map((mandate) => mandate.person_id))],
  20,
  async (personId) => {
    const name = `${personId}.json`;
    try {
      return cachedJson(
        join("personas", name),
        `https://raw.githubusercontent.com/OpenCodice/congreso-mexicano/main/personas/${name}`,
      );
    } catch {
      return { id: personId, name: personId.replaceAll("-", " ") };
    }
  },
);
const personById = new Map(persons.map((person) => [person.id, person]));

function silReference(mandate) {
  return String(mandate.id).replace(/^sil-/, "");
}

function photoFor(mandate, person) {
  const archive = mandate.sources?.find(
    (source) => source.archivo && /\.(jpe?g|png)$/i.test(source.archivo),
  );
  if (archive?.sha256) {
    return `https://constitucion.app/congreso/fotos/${archive.sha256}.jpg`;
  }
  if (person.image) return person.image.replace(/^http:/, "https:");
  return undefined;
}

function stateFor(mandate) {
  const slug = mandate.area?.entidad;
  if (!slug) {
    if (mandate.principio === "representacion-proporcional") return null;
    throw new Error(`missing state on ${mandate.id}`);
  }
  if (!STATE_NAMES[slug]) {
    throw new Error(`unknown state ${JSON.stringify(slug)} on ${mandate.id}`);
  }
  return slug;
}

function constituencyFor(mandate, stateName) {
  if (!stateName) return "National list";
  if (mandate.role === "diputado") {
    if (mandate.principio === "mayoria-relativa" && mandate.area?.distrito) {
      const cabecera = mandate.area.cabecera ? ` · ${mandate.area.cabecera}` : "";
      return `District ${mandate.area.distrito}${cabecera}, ${stateName}`;
    }
    return `${stateName} · proportional representation`;
  }
  if (mandate.principio === "mayoria-relativa") return `${stateName} · majority`;
  if (mandate.principio === "primera-minoria") return `${stateName} · first minority`;
  return `${stateName} · national list`;
}

const members = active.map((mandate) => {
  const person = personById.get(mandate.person_id);
  const stateSlug = stateFor(mandate);
  const stateName = stateSlug ? STATE_NAMES[stateSlug] : null;
  const silId = silReference(mandate);
  const substitute = mandate.calidad === "suplente";
  const chamber = mandate.role === "diputado" ? "deputies" : "senate";
  return {
    id: `mx:sil:${silId}`,
    silId,
    personId: mandate.person_id,
    name: person.name ?? person.fullname ?? mandate.person_id.replaceAll("-", " "),
    chamber,
    state: stateSlug,
    stateName,
    constituency: constituencyFor(mandate, stateName),
    principle: mandate.principio,
    substitute,
    party: PARTIES[mandate.partido_fuente] ?? mandate.partido_fuente,
    partySource: mandate.partido_fuente,
    photoUrl: photoFor(mandate, person),
    sourceUrl: `https://sil.gobernacion.gob.mx/Librerias/pp_PerfilLegislador.php?SID=&Referencia=${silId}`,
  };
});

for (const state of Object.keys(STATE_NAMES)) {
  if (!members.some((member) => member.state === state)) {
    throw new Error(`no sitting members for ${state}`);
  }
}
const nationalList = members.filter((member) => !member.state);
if (nationalList.length !== 48) {
  throw new Error(`expected 48 national-list members, got ${nationalList.length}`);
}
if (nationalList.some((member) => member.principle !== "representacion-proporcional")) {
  throw new Error("a non-proportional member has no state");
}

console.log("fetching GeoNames MX postcodes");
const geoZip = await cachedBuffer(
  "MX.zip",
  "https://download.geonames.org/export/zip/MX.zip",
);
const geoText = unzip(geoZip, "MX.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const code = cols[1];
  if (!/^\d{5}$/.test(code)) continue;
  const stateSlug = GEONAMES_STATE[fold(cols[3] ?? "")];
  if (!stateSlug) continue;
  const place = {
    locality: cols[2]?.trim() ?? "",
    municipality: cols[5]?.trim() ?? "",
    state: stateSlug,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const municipalities = [...new Set(places.map((place) => place.municipality).filter(Boolean))];
  const states = [...new Set(places.map((place) => place.state))].sort();
  const localities = [...new Set(places.map((place) => place.locality).filter(Boolean))];
  if (states.length === 0 || municipalities.length === 0) continue;
  postcodes[code] = {
    locality: localities[0] ?? municipalities[0],
    localities: localities.slice(0, 8),
    municipalities,
    states,
  };
}

if (Object.keys(postcodes).length < 25_000) {
  throw new Error(`expected >25,000 postcodes, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 32) {
  throw new Error("postcode register does not cover all 32 federal entities");
}

const executive = {
  generatedAt: TODAY,
  source: "Presidencia de la República",
  note:
    "The federal cabinet is not listed: there is no stable machine-readable roster covering the current secretaries. Only the President is shown.",
  president: {
    id: "mx:president:claudia-sheinbaum",
    name: "Claudia Sheinbaum Pardo",
    role: "President of Mexico",
    party: "Morena",
    termStart: "2024-10-01",
    sourceUrl: "https://www.gob.mx/presidencia",
  },
};

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "OpenCodice/congreso-mexicano (CC0), derived from Mexico's Sistema de Información Legislativa (SIL); LXVI Legislature",
      note:
        "OpenCodice includes every mandate, including substitutes and former members. This snapshot keeps only mandates the source marks Activo(a): 500 deputies and 128 senators. Photos are the official SIL portraits mirrored by OpenCodice.",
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
      source: "GeoNames MX postal-code export (CC BY 4.0), aggregated by postcode",
      note:
        "GeoNames is colonia-level and can be stale. It gives the state and municipality, not the federal electoral district.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.filter((member) => member.chamber === "deputies").length} deputies, ${members.filter((member) => member.chamber === "senate").length} senators, ${new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size} federal entities`,
);
