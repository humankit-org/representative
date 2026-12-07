// Refreshes the Vietnam snapshot.
//
//   python scripts/parse-vn-pdf.py   # once, or when the roster changes
//   node scripts/refresh-vn.mjs [--fresh]
//
// Sources:
//  - scripts/.cache/vn/members-source.json, produced by parse-vn-pdf.py from
//    the official 16th National Assembly roster PDF (Resolution 232/NQ-HDBCQG,
//    21 March 2026, quochoi.vn).
//  - The MIT-licensed Vietnamese Provinces Database JSON, which carries the
//    3,321 commune/ward postal codes from Decision 2334/QĐ-BKHCN (2025) and the
//    National Statistics Office's 34-province administrative list.
//
// A postcode resolves to its commune/ward and province. The 16th Assembly has
// 182 multi-member constituencies, so every deputy elected for the province is
// listed.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA = join(ROOT, "src", "countries", "vn", "data");
const CACHE = join(HERE, ".cache", "vn");
const TODAY = new Date().toISOString().slice(0, 10);
const FRESH = process.argv.includes("--fresh");
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; representative-refresh/1.0)" };
const ROSTER_PDF =
  "https://quochoi.vn/content/tintuc/Lists/News/Attachments/98964/Cong%20bo%20Danh%20sach%20chinh%20thuc%20-%20ban%20chuan.pdf";
const ROSTER_PAGE = "https://quochoi.vn/tintuc/Pages/su-kien-noi-bat.aspx?ItemID=99126";

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value) {
  return normalize(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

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

console.log("reading the 16th Assembly roster");
let rosterText;
try {
  rosterText = await readFile(join(CACHE, "members-source.json"), "utf8");
} catch {
  throw new Error(
    "missing scripts/.cache/vn/members-source.json; run `python scripts/parse-vn-pdf.py` first",
  );
}
const roster = JSON.parse(rosterText);
if (roster.length !== 500) {
  throw new Error(`expected 500 deputies, got ${roster.length}`);
}

console.log("fetching Vietnamese provinces and postal codes");
const units = JSON.parse(
  await cachedText(
    "vn-units.json",
    "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/master/json/full_json_generated_data_vn_units.json",
  ),
);
if (units.length !== 34) {
  throw new Error(`expected 34 provinces, got ${units.length}`);
}

const provinces = new Map();
const postcodes = {};
for (const province of units) {
  provinces.set(normalize(province.Name), province);
  for (const ward of province.Wards ?? []) {
    const code = ward.PostalCode;
    if (!/^\d{5}$/.test(code ?? "")) continue;
    if (postcodes[code]) {
      throw new Error(`duplicate postal code: ${code}`);
    }
    postcodes[code] = {
      province: province.Name,
      provinceEn: province.NameEn,
      ward: ward.FullName,
      wardEn: ward.FullNameEn,
    };
  }
}

if (Object.keys(postcodes).length !== 3321) {
  throw new Error(`expected 3,321 postal codes, got ${Object.keys(postcodes).length}`);
}

const members = [];
const usedIds = new Set();
const provinceCounts = new Map();
for (const [index, person] of roster.entries()) {
  const province = provinces.get(normalize(person.provinceUpper));
  if (!province) {
    throw new Error(`unknown province for ${person.name}: ${person.provinceUpper}`);
  }
  let id = `vn:na:${slug(person.name)}-${province.Code}`;
  if (usedIds.has(id)) {
    let suffix = 2;
    while (usedIds.has(`${id}-${suffix}`)) suffix++;
    id = `${id}-${suffix}`;
  }
  usedIds.add(id);
  provinceCounts.set(province.Name, (provinceCounts.get(province.Name) ?? 0) + 1);
  members.push({
    id,
    name: person.name,
    dob: person.dob,
    province: province.Name,
    provinceKey: normalize(province.Name),
    provinceEn: province.NameEn,
    sourceUrl: ROSTER_PAGE,
  });
}

if (members.length !== 500) {
  throw new Error(`expected 500 members, got ${members.length}`);
}
if (provinceCounts.size !== 34) {
  throw new Error(`expected members in all 34 provinces, got ${provinceCounts.size}`);
}
for (const [province, count] of provinceCounts) {
  if (count < 1) throw new Error(`no members for ${province}`);
}

const executive = {
  generatedAt: TODAY,
  source:
    "Office of the President and the Government of Vietnam; verified 7 December 2026",
  note: "The President and Prime Minister are listed. The cabinet is not included.",
  officials: [
    {
      name: "Tô Lâm",
      role: "President of Vietnam",
      party: "Communist Party of Vietnam",
      sourceUrl: "https://quochoi.vn/",
    },
    {
      name: "Lê Minh Hưng",
      role: "Prime Minister of Vietnam",
      party: "Communist Party of Vietnam",
      sourceUrl: "https://chinhphu.vn/",
    },
  ],
};

await mkdir(DATA, { recursive: true });
await writeFile(
  join(DATA, "members.json"),
  JSON.stringify(
    {
      generatedAt: TODAY,
      source:
        "Official 16th National Assembly roster (Resolution 232/NQ-HDBCQG, 21 March 2026, quochoi.vn)",
      note:
        "500 deputies elected on 15 March 2026 for the 2026–2031 term, from 182 multi-member constituencies in 34 provinces and cities. The official roster does not list party affiliation; the election result was 482 Communist Party deputies and 18 independents.",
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
        "Vietnamese Provinces Database (MIT), based on Decision 2334/QĐ-BKHCN (2025) and the National Statistics Office",
      note:
        "3,321 five-digit postal codes, one per commune, ward or special zone across the 34 provinces and cities created by the 2025 administrative reform.",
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
  `wrote ${Object.keys(postcodes).length} postcodes, ${members.length} deputies, ${provinceCounts.size} provinces, ${executive.officials.length} government officials`,
);
