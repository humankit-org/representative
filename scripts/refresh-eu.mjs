// Regenerates the Denmark MEP snapshot.
//
//   node scripts/refresh-eu.mjs
//
// The European Parliament open data API (/api/v2/meps) exposes no country
// filter — `?country=`, `?memberCountry=` and `?countryCode=` are all ignored,
// and /mandates and /organizations return 404. The Wikipedia term page is the
// most reliable structured list available, so it is the source here. This only
// changes after a European election or a mid-term replacement.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "eu", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);
const PAGE =
  "https://en.wikipedia.org/wiki/List_of_members_of_the_European_Parliament_for_Denmark,_2024%E2%80%932029";

// The HTML actor feeds occasionally truncate the last character of a name.
const NAME_FIXES = { "Rasmus Nordqvis": "Rasmus Nordqvist" };

const html = await (
  await fetch(`https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent("List_of_members_of_the_European_Parliament_for_Denmark,_2024–2029")}`, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(30_000),
  })
).text();

function cell(value) {
  return value
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const members = [];
let party = null;
let group = null;

for (const row of html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? []) {
  const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((m) => cell(m[1]));
  if (!cells.length) continue;
  if (cells[0] === "Name" || /^Delegation/.test(cells[0])) continue;
  if (/^\d{4}–\d{4}$/.test(cells[0]) || cells[0] === "Women" || cells[0] === "Observers") continue;

  if (cells.length >= 4) {
    [, party, group] = cells;
    members.push({ name: cells[0], party, group });
  } else if (cells.length === 2 && party) {
    members.push({ name: cells[0], party, group });
  }
  if (members.length === 15) break;
}

if (members.length !== 15) {
  console.error(`Expected 15 Danish MEPs, parsed ${members.length}`);
  process.exit(1);
}

const slug = (name) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const snapshot = {
  generatedAt: GENERATED_AT,
  source: PAGE,
  note: "manual term snapshot; EP API has no country filter",
  meps: members.map((m) => ({
    id: slug(m.name),
    name: NAME_FIXES[m.name] ?? m.name,
    party: m.party,
    epGroup: m.group,
  })),
};

await mkdir(DATA, { recursive: true });
await writeFile(join(DATA, "meps-dk.json"), JSON.stringify(snapshot, null, 2) + "\n", "utf8");

console.log(`wrote ${snapshot.meps.length} MEPs`);
