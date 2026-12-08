// Refreshes the Danish member-photo fallbacks.
//
//   node scripts/refresh-dk-photos.mjs
//
// The official ft.dk photo URLs are blocked by the site's WAF (403), so this
// builds a licensed fallback from Wikidata P18 / Wikipedia page images.
// The generated file is read by the DK module; ft.dk remains the source URL.

import { readFileSync, writeFileSync } from "node:fs";

const MEMBERS = JSON.parse(
  readFileSync("src/countries/dk/data/folketing.json", "utf8"),
).members;

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function json(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "representative/0.1 (Denmark photo refresh)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

const sparql = `
SELECT DISTINCT ?person ?personLabel ?image WHERE {
  ?person p:P39 ?stmt .
  ?stmt ps:P39 wd:Q12311817 .
  FILTER NOT EXISTS { ?stmt pq:P582 ?end . }
  OPTIONAL { ?person wdt:P18 ?image . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "da,en". }
}
`;
const wikidata = await json(
  `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
);
const rows = wikidata.results.bindings
  .map((row) => ({
    name: row.personLabel?.value ?? "",
    image: row.image?.value?.replace(/^http:/, "https:") ?? null,
  }))
  .filter((row) => row.image);

const byKey = new Map();
for (const row of rows) {
  const key = normalize(row.name).split(" ").slice(0, 2).join(" ");
  if (key && !byKey.has(key)) byKey.set(key, []);
  byKey.get(key)?.push(row);
}

const photos = {};
const missing = [];
for (const member of MEMBERS) {
  const tokens = normalize(member.name).split(" ");
  const candidates = byKey.get(tokens.slice(0, 2).join(" ")) ?? [];
  const match =
    candidates.find((row) => normalize(row.name) === normalize(member.name)) ??
    candidates.find((row) => {
      const candidate = normalize(row.name).split(" ");
      return tokens.every((token) => candidate.includes(token));
    });
  if (match) photos[member.id] = match.image;
  else missing.push(member);
}

const stillMissing = [];
for (const member of missing) {
  let found = false;
  for (const language of ["da", "en"]) {
    try {
      const data = await json(
        `https://${language}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          `${member.name} Folketing`,
        )}&gsrlimit=1&prop=pageimages&pithumbsize=500&format=json`,
      );
      const page = Object.values(data.query?.pages ?? {})[0];
      const source = page?.thumbnail?.source;
      if (source) {
        photos[member.id] = source.split("?")[0];
        found = true;
        break;
      }
    } catch {
      // try the next language/source
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!found) stillMissing.push(member.name);
}

writeFileSync(
  "src/countries/dk/data/photos.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString().slice(0, 10),
      source: "Wikidata P18 / Wikipedia page images (CC BY-SA); official ft.dk URLs are WAF-blocked",
      note: "Fallback photos keyed by Folketing member id. Official profile and source links remain on each official.",
      photos,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

console.log(
  "members",
  MEMBERS.length,
  "photos",
  Object.keys(photos).length,
  "missing",
  stillMissing.length,
);
if (stillMissing.length) console.log(stillMissing.join("\n"));
