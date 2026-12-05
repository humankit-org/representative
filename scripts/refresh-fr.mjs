// Regenerates the checked-in France snapshots.
//
//   node scripts/refresh-fr.mjs
//
// Sources:
//   La Poste        postcode -> commune (INSEE), incl. Paris/Lyon/Marseille arrondissements
//   data.gouv.fr    commune -> circonscription (2024 bureaux de vote)
//   Assemblée nat.  current deputies, groups, photos
//   Sénat           current senators, groups
//   RNE             mayors
//   Wikipedia       French MEP delegation
//   Wikidata        President and Prime Minister

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "fr", "data");
const EU_DATA = join(HERE, "..", "src", "countries", "eu", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);

const LAPOSTE = "https://data.laposte.fr/data-fair/api/v1/datasets/laposte-hexasmal/raw";
const BUREAUX =
  "https://static.data.gouv.fr/resources/liste-des-bureaux-de-vote-associes-a-leur-circonscription-legislative/20240612-133914/bureaux-de-vote-circonscriptions.csv";
const DEPUTES =
  "https://data.assemblee-nationale.fr/static/openData/repository/17/amo/deputes_actifs_csv_opendata/liste_deputes_libre_office.csv";
const SENAT = "https://data.senat.fr/data/senateurs/ODSEN_GENERAL.csv";
const MAIRES =
  "https://static.data.gouv.fr/resources/repertoire-national-des-elus-1/20261120-104746/elus-maire-mai.csv";
const DEPARTEMENTS = "https://geo.api.gouv.fr/departements?fields=nom,code,region";
const MEPS_PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_France,_2024%E2%80%932029";

async function text(url, encoding = "utf8") {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  const buf = await res.arrayBuffer();
  return Buffer.from(buf)
    .toString(encoding === "latin1" ? "latin1" : "utf8")
    .replace(/^\uFEFF/, "");
}

async function json(url) {
  return JSON.parse(await text(url));
}

/** Minimal RFC4180-ish parser; handles quoted fields and embedded newlines. */
function parseCsv(input, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const c = input[i];
    if (quoted) {
      if (c === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function fold(value) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(le|la|les|l')\s+/, "")
    .replace(/[^a-z0-9]/g, "");
}

function deptCodeFromInsee(insee) {
  if (insee.startsWith("97") || insee.startsWith("98")) return insee.slice(0, 3);
  return insee.slice(0, 2);
}

function parentCommune(code) {
  if (/^751\d{2}$/.test(code)) return "75056";
  if (/^6938\d$/.test(code)) return "69123";
  if (/^132\d{2}$/.test(code)) return "13055";
  return code;
}

// --- 1. Departments ----------------------------------------------------------

async function departments() {
  const list = await json(DEPARTEMENTS);
  const byCode = new Map();
  const byName = new Map();

  for (const dept of list) {
    const entry = {
      code: dept.code,
      name: dept.nom,
      region: dept.region?.nom ?? null,
    };
    byCode.set(dept.code, entry);
    byName.set(fold(dept.nom), entry);
  }

  return { list: [...byCode.values()], byCode, byName };
}

// --- 2. Postcodes ------------------------------------------------------------

async function postcodes(departments) {
  const csv = await text(LAPOSTE, "latin1");
  const rows = parseCsv(csv, ";");

  const table = {};
  const communes = new Set();
  const unmatched = new Set();

  for (const row of rows.slice(1)) {
    const insee = row[0]?.trim();
    const name = row[1]?.trim();
    const postcode = row[2]?.trim();
    if (!insee || !postcode || !/^\d{5}$/.test(postcode)) continue;

    const deptCode = deptCodeFromInsee(insee);
    const dept = departments.byCode.get(deptCode);
    if (!dept) unmatched.add(deptCode);

    const entry = (table[postcode] ??= { communes: [] });
    if (entry.communes.some((c) => c.code === insee)) continue;

    communes.add(insee);
    entry.communes.push({
      code: insee,
      name,
      department: dept?.name ?? deptCode,
      departmentCode: deptCode,
      region: dept?.region ?? null,
      circonscriptions: [],
    });
  }

  return {
    table,
    report: {
      postcodes: Object.keys(table).length,
      communes: communes.size,
      unmatchedDepartments: [...unmatched],
    },
  };
}

// --- 3. Circonscriptions -----------------------------------------------------

async function circonscriptions(table) {
  const csv = await text(BUREAUX);
  const rows = parseCsv(csv, ",");
  const header = rows[0];
  const idx = (name) => header.indexOf(name);

  const iDeptCode = idx("codeDepartement");
  const iDeptName = idx("nomDepartement");
  const iCircoCode = idx("codeCirconscription");
  const iCircoName = idx("nomCirconscription");
  const iCommune = idx("codeCommune");

  const byCommune = new Map();
  const departmentNames = new Map();

  for (const row of rows.slice(1)) {
    const commune = row[iCommune]?.trim();
    const code = row[iCircoCode]?.trim();
    if (!commune || !code) continue;

    const list = byCommune.get(commune) ?? new Map();
    list.set(code, {
      code,
      name: row[iCircoName]?.trim(),
      department: row[iDeptName]?.trim(),
      departmentCode: row[iDeptCode]?.trim(),
    });
    byCommune.set(commune, list);
    if (row[iDeptName]) {
      departmentNames.set(fold(row[iDeptName]), {
        code: row[iDeptCode]?.trim(),
        name: row[iDeptName]?.trim(),
      });
    }
  }

  let withCirco = 0;
  let without = 0;
  let viaParent = 0;

  for (const entry of Object.values(table)) {
    for (const commune of entry.communes) {
      let list = byCommune.get(commune.code);
      if (!list) {
        // Paris/Lyon/Marseille arrondissements are keyed to the parent city in
        // the bureau file, so fall back to it and let the UI list every seat.
        const parent = byCommune.get(parentCommune(commune.code));
        if (parent) {
          list = parent;
          viaParent += 1;
        }
      }

      if (list) {
        commune.circonscriptions = [...list.values()];
        withCirco += 1;
      } else {
        without += 1;
      }
    }
  }

  return {
    departmentNames,
    report: {
      communesWithCirco: withCirco,
      communesViaParent: viaParent,
      communesWithoutCirco: without,
      circonscriptions: new Set(
        [...byCommune.values()].flatMap((m) => [...m.keys()]),
      ).size,
    },
  };
}

// --- 4. Deputies -------------------------------------------------------------

async function deputies(departments, departmentNames) {
  const csv = await text(DEPUTES);
  const rows = parseCsv(csv, ",");
  const header = rows[0];
  const idx = (name) => header.indexOf(name);

  const iId = idx("identifiant");
  const iFirst = idx("Prénom");
  const iLast = idx("Nom");
  const iDept = idx("Département");
  const iNum = idx("Numéro de circonscription");
  const iGroup = idx("Groupe politique (complet)");
  const iGroupShort = idx("Groupe politique (abrégé)");

  const byCirco = new Map();
  const unmatchedDepartments = new Set();

  for (const row of rows.slice(1)) {
    const id = row[iId]?.trim();
    if (!id) continue;

    const deptName = row[iDept]?.trim();
    const dept =
      departments.byName.get(fold(deptName)) ?? departmentNames.get(fold(deptName));
    if (!dept) {
      unmatchedDepartments.add(deptName);
      continue;
    }

    const circoCode = `${dept.code}${String(row[iNum]?.trim()).padStart(2, "0")}`;
    byCirco.set(circoCode, {
      id,
      name: `${row[iFirst]?.trim()} ${row[iLast]?.trim()}`.trim(),
      group: row[iGroup]?.trim() || row[iGroupShort]?.trim() || null,
      groupShort: row[iGroupShort]?.trim() || null,
      department: dept.name,
      departmentCode: dept.code,
      circoCode,
      photoUrl: `https://www.assemblee-nationale.fr/dyn/static/tribun/17/photos/carre/${id}.jpg`,
      sourceUrl: `https://www.assemblee-nationale.fr/dyn/deputes/PA${id}`,
    });
  }

  return {
    byCirco: Object.fromEntries(byCirco),
    report: {
      deputies: byCirco.size,
      unmatchedDepartments: [...unmatchedDepartments],
    },
  };
}

// --- 5. Senators -------------------------------------------------------------

async function senators(departments, departmentNames) {
  const csv = await text(SENAT, "latin1");
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() && !line.startsWith("%"));
  const rows = parseCsv(lines.join("\n"), ",");
  const header = rows[0];
  const idx = (name) => header.indexOf(name);

  const iMatricule = idx("Matricule");
  const iFirst = idx("Prénom usuel");
  const iLast = idx("Nom usuel");
  const iState = idx("État");
  const iGroup = idx("Groupe politique");
  const iCirco = idx("Circonscription");
  const iEmail = idx("Courrier électronique");

  const byDepartment = new Map();
  let active = 0;
  const unmatchedDepartments = new Set();

  for (const row of rows.slice(1)) {
    if (row[iState]?.trim() !== "ACTIF") continue;
    active += 1;

    const circo = row[iCirco]?.trim();
    const dept =
      departments.byName.get(fold(circo)) ?? departmentNames.get(fold(circo));
    if (!dept) {
      unmatchedDepartments.add(circo);
      continue;
    }

    const senator = {
      id: row[iMatricule]?.trim(),
      name: `${row[iFirst]?.trim()} ${row[iLast]?.trim()}`.trim(),
      group: row[iGroup]?.trim() || null,
      department: dept.name,
      departmentCode: dept.code,
      email: row[iEmail]?.trim() && row[iEmail] !== "Non public" ? row[iEmail].trim() : null,
    };

    const list = byDepartment.get(dept.code) ?? [];
    list.push(senator);
    byDepartment.set(dept.code, list);
  }

  for (const list of byDepartment.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }

  return {
    byDepartment: Object.fromEntries(byDepartment),
    report: {
      active,
      matched: [...byDepartment.values()].flat().length,
      unmatchedDepartments: [...unmatchedDepartments],
    },
  };
}

// --- 6. Mayors ---------------------------------------------------------------

async function mayors() {
  const csv = await text(MAIRES);
  const rows = parseCsv(csv, ";");
  const header = rows[0];
  const idx = (name) => header.indexOf(name);

  const iDept = idx("Code du département");
  const iCommune = idx("Code de la commune");
  const iCommuneName = idx("Libellé de la commune");
  const iLast = idx("Nom de l'élu");
  const iFirst = idx("Prénom de l'élu");

  const byCommune = {};
  for (const row of rows.slice(1)) {
    const code = row[iCommune]?.trim();
    if (!code) continue;
    byCommune[code] = {
      name: `${row[iFirst]?.trim()} ${row[iLast]?.trim()}`.trim(),
      commune: row[iCommuneName]?.trim(),
      departmentCode: row[iDept]?.trim(),
    };
  }

  return {
    file: { byCommune },
    report: { mayors: Object.keys(byCommune).length },
  };
}

// --- 7. MEPs -----------------------------------------------------------------

function cleanCell(html) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\[\s*[a-z0-9]+\s*\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function meps() {
  const res = await fetch(MEPS_PAGE, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${res.status} from Wikipedia`);
  const html = await res.text();

  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map((m) => m[0]);
  const table = tables.find(
    (candidate) => candidate.includes("National party") && candidate.includes("EP Group"),
  );
  if (!table) throw new Error("MEP table not found");

  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) =>
    [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((cell) =>
      cleanCell(cell[1]),
    ),
  );

  const members = [];
  let party = null;
  let group = null;

  for (const row of rows) {
    if (!row.length) continue;
    if (row[0] === "Name") continue;

    if (row.length >= 3) {
      party = row[1] || party;
      group = row[2] || group;
      members.push({ name: row[0], party, group });
    } else if (row[0] && /[A-Za-zÀ-ÿ]/.test(row[0])) {
      members.push({ name: row[0], party, group });
    }

    if (members.length === 81) break;
  }

  if (members.length !== 81) {
    throw new Error(`expected 81 French MEPs, parsed ${members.length}`);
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
      source: MEPS_PAGE,
      note: "term snapshot from the Wikipedia delegation page",
      meps: members.map((m) => ({
        id: slug(m.name),
        name: m.name,
        party: m.party,
        epGroup: m.group,
      })),
    },
    report: { meps: members.length },
  };
}

// --- 8. Executive ------------------------------------------------------------

async function sparql(query) {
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
  const presidents = await sparql(`
SELECT ?person ?personLabel WHERE {
  wd:Q142 wdt:P35 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
}`);
  const premiers = await sparql(`
SELECT ?person ?personLabel WHERE {
  wd:Q142 wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
}`);

  const person = (row) =>
    row ? { name: row.personLabel.value, wikidataId: qid(row.person.value) } : null;

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata (P35 President, P6 Prime Minister)",
      president: person(presidents.results.bindings[0]),
      primeMinister: person(premiers.results.bindings[0]),
    },
    report: { president: Boolean(presidents.results.bindings[0]) },
  };
}

// --- run ---------------------------------------------------------------------

await mkdir(DATA, { recursive: true });
await mkdir(EU_DATA, { recursive: true });

const deps = await departments();
const geo = await postcodes(deps);
const circos = await circonscriptions(geo.table);
const dep = await deputies(deps, circos.departmentNames);
const sen = await senators(deps, circos.departmentNames);
const mai = await mayors();
const eu = await meps();
const exec = await executive();

const write = (dir, name, value) =>
  writeFile(join(dir, name), JSON.stringify(value, null, 2) + "\n", "utf8");

await write(DATA, "geography.json", {
  generatedAt: GENERATED_AT,
  source: `${LAPOSTE} + ${BUREAUX}`,
  postcodes: geo.table,
});
await write(DATA, "deputies.json", {
  generatedAt: GENERATED_AT,
  source: `${DEPUTES} (Assemblée nationale, 17e législature)`,
  byCirco: dep.byCirco,
});
await write(DATA, "senators.json", {
  generatedAt: GENERATED_AT,
  source: `${SENAT} (Sénat, active senators)`,
  byDepartment: sen.byDepartment,
});
await write(DATA, "mayors.json", {
  generatedAt: GENERATED_AT,
  source: `${MAIRES} (Répertoire national des élus)`,
  ...mai.file,
});
await write(DATA, "executive.json", exec.file);
await write(EU_DATA, "meps-fr.json", eu.file);

console.log("postcodes  ", geo.report);
console.log("circonscriptions", circos.report);
console.log("deputies   ", dep.report);
console.log("senators   ", sen.report);
console.log("mayors     ", mai.report);
console.log("meps       ", eu.report);
console.log("executive  ", exec.report);

if (dep.report.deputies < 560) {
  console.error("FAIL: expected at least 560 deputies");
  process.exit(1);
}
if (sen.report.active !== 348) {
  console.error(`FAIL: expected 348 active senators, got ${sen.report.active}`);
  process.exit(1);
}
if (mai.report.mayors < 34000) {
  console.error(`FAIL: expected >34,000 mayors, got ${mai.report.mayors}`);
  process.exit(1);
}
