// Refreshes the Brazil snapshot.
//
//   node scripts/refresh-br.mjs [--fresh]
//
// Sources:
//  - Câmara dos Deputados open data API (current deputies, party names).
//  - Senate open data API (current senators).
//  - GeoNames BR for CEP codes and states.
//
// Deputies and senators are elected by state, so a CEP resolves to its state
// and the whole state delegation is listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { unzip } from "./lib/unzip.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "br", "data");
const CACHE = join(HERE, ".cache", "br");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };

const STATES = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

function fold(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const STATE_BY_GEONAMES = Object.fromEntries(
  Object.entries(STATES).map(([code, name]) => [fold(name), code]),
);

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

console.log("fetching Câmara deputies");
const deputies = [];
for (let page = 1; page <= 6; page += 1) {
  const data = await cachedJson(
    `deputies-page-${page}.json`,
    `https://dadosabertos.camara.leg.br/api/v2/deputados?itens=100&pagina=${page}`,
  );
  deputies.push(...data.dados);
}
if (deputies.length !== 513) {
  throw new Error(`expected 513 sitting deputies, got ${deputies.length}`);
}

console.log("fetching party names");
const parties = [];
for (let page = 1; page <= 1; page += 1) {
  const data = await cachedJson(
    "parties.json",
    "https://dadosabertos.camara.leg.br/api/v2/partidos?itens=100&ordenarPor=sigla",
  );
  parties.push(...data.dados);
}
const partyName = new Map(parties.map((party) => [party.sigla, party.nome]));
for (const party of deputies) {
  if (!partyName.has(party.siglaPartido)) {
    partyName.set(party.siglaPartido, party.siglaPartido);
  }
}

console.log("fetching Senate");
const senate = await cachedJson(
  "senate.json",
  "https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json",
);
const senators = senate.ListaParlamentarEmExercicio.Parlamentares.Parlamentar;
if (senators.length !== 81) throw new Error(`expected 81 sitting senators, got ${senators.length}`);

const members = [
  ...deputies.map((deputy) => ({
    id: `br:camara:${deputy.id}`,
    name: deputy.nome,
    chamber: "deputies",
    state: deputy.siglaUf,
    stateName: STATES[deputy.siglaUf] ?? deputy.siglaUf,
    constituency: STATES[deputy.siglaUf] ?? deputy.siglaUf,
    party: partyName.get(deputy.siglaPartido) ?? deputy.siglaPartido,
    partyAbbreviation: deputy.siglaPartido,
    photoUrl: deputy.urlFoto,
    email: deputy.email ?? undefined,
    sourceUrl: `https://www.camara.leg.br/deputados/${deputy.id}`,
  })),
  ...senators.map((entry) => {
    const senator = entry.IdentificacaoParlamentar;
    const uf = senator.UfParlamentar;
    return {
      id: `br:senado:${senator.CodigoParlamentar}`,
      name: senator.NomeParlamentar,
      chamber: "senate",
      state: uf,
      stateName: STATES[uf] ?? uf,
      constituency: STATES[uf] ?? uf,
      party: partyName.get(senator.SiglaPartidoParlamentar) ?? senator.SiglaPartidoParlamentar,
      partyAbbreviation: senator.SiglaPartidoParlamentar,
      photoUrl: senator.UrlFotoParlamentar?.replace(/^http:/, "https:"),
      email: senator.EmailParlamentar ?? undefined,
      sourceUrl: senator.UrlPaginaParlamentar,
    };
  }),
];

const states = new Set(members.map((member) => member.state));
if (states.size !== 27) throw new Error(`expected 27 states/DF, got ${states.size}`);
for (const state of Object.keys(STATES)) {
  if (!members.some((member) => member.state === state)) {
    throw new Error(`no members for ${state}`);
  }
}

const executive = {
  generatedAt: TODAY,
  source: "Presidência da República",
  note:
    "The President and Vice President are listed. The full Council of Ministers is not included: there is no single stable machine-readable roster covering every ministry.",
  officials: [
    {
      name: "Luiz Inácio Lula da Silva",
      role: "President of Brazil",
      party: "Workers' Party",
      sourceUrl: "https://www.gov.br/planalto/",
    },
    {
      name: "Geraldo Alckmin",
      role: "Vice President of Brazil",
      party: "Brazilian Socialist Party",
      sourceUrl: "https://www.gov.br/planalto/",
    },
  ],
};

console.log("fetching GeoNames BR postcodes");
const geoZip = await cachedBuffer("BR.zip", "https://download.geonames.org/export/zip/BR.zip");
const geoText = unzip(geoZip, "BR.txt").toString("utf8");
const byCode = new Map();
for (const line of geoText.trim().split(/\r?\n/)) {
  const cols = line.split("\t");
  const raw = cols[1];
  if (!/^\d{5}-\d{3}$/.test(raw)) continue;
  const stateName = cols[3]?.trim();
  if (!stateName) continue;
  const state = STATE_BY_GEONAMES[fold(stateName)];
  if (!state) continue;
  const code = raw.replace("-", "");
  const place = {
    locality: cols[2]?.trim() ?? "",
    municipality: cols[5]?.trim() ?? cols[2]?.trim() ?? "",
    state,
  };
  if (!byCode.has(code)) byCode.set(code, []);
  byCode.get(code).push(place);
}

const postcodes = {};
for (const [code, places] of [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const statesForCode = [...new Set(places.map((place) => place.state))].sort();
  const localities = [...new Set(places.map((place) => place.locality).filter(Boolean))];
  if (!statesForCode.length) continue;
  postcodes[code] = {
    locality: localities[0] ?? STATES[statesForCode[0]],
    localities: localities.slice(0, 5),
    states: statesForCode,
  };
}

const prefixCounts = {};
for (const [code, entry] of Object.entries(postcodes)) {
  const prefix = code.slice(0, 2);
  prefixCounts[prefix] ??= {};
  for (const state of entry.states) {
    prefixCounts[prefix][state] = (prefixCounts[prefix][state] ?? 0) + 1;
  }
}
const prefixes = Object.fromEntries(
  Object.entries(prefixCounts).map(([prefix, counts]) => [
    prefix,
    Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0],
  ]),
);

if (Object.keys(postcodes).length < 3000) {
  throw new Error(`expected >3,000 CEPs, got ${Object.keys(postcodes).length}`);
}
if (new Set(Object.values(postcodes).flatMap((entry) => entry.states)).size !== 27) {
  throw new Error("CEP register does not cover all 27 states/DF");
}

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Câmara dos Deputados open data API and Senate open data API (current members)",
      note:
        "513 sitting deputies and 81 sitting senators. Both houses are elected by state; every member returned for the state is listed.",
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
      source: "GeoNames BR postal-code export (CC BY 4.0)",
      note:
        "GeoNames carries 5,525 general CEPs, not the full address-level register. A CEP not in the register is resolved to the most common state for its two-digit prefix.",
      prefixes,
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
  `wrote ${Object.keys(postcodes).length} CEPs, ${deputies.length} deputies, ${senators.length} senators, ${states.size} states, ${executive.officials.length} government officials`,
);
