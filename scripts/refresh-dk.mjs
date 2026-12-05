// Regenerates the checked-in Denmark snapshots.
//
//   node scripts/refresh-dk.mjs
//
// Geography comes from DAGI (Danmarks Administrative Geografiske Inddeling) via
// a point-in-polygon join, not from an address API. Prints a coverage report so
// drift is visible rather than silent.

import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "..", "src", "countries", "dk", "data");
const GENERATED_AT = new Date().toISOString().slice(0, 10);
const DAGI =
  "http://data.information.dk/open/dagi/geojson/dagi-500-postnumre.geojson";
const DAGI_KOMMUNER =
  "http://data.information.dk/open/dagi/geojson/dagi-500-kommuner.geojson";

// --- Folketingets storkredse -> kommuner -------------------------------------
// Source: https://da.wikipedia.org/wiki/Valgkredse_i_Danmark (2026-12)
const STORKREDSE = {
  "Københavns Storkreds": ["København", "Frederiksberg", "Tårnby", "Dragør"],
  "Københavns Omegns Storkreds": [
    "Gentofte", "Lyngby-Taarbæk", "Gladsaxe", "Rødovre", "Herlev", "Hvidovre",
    "Brøndby", "Ishøj", "Vallensbæk", "Høje-Taastrup", "Albertslund",
    "Ballerup", "Glostrup",
  ],
  "Nordsjællands Storkreds": [
    "Helsingør", "Fredensborg", "Hørsholm", "Hillerød", "Gribskov",
    "Frederikssund", "Halsnæs", "Egedal", "Furesø", "Rudersdal", "Allerød",
  ],
  "Bornholms Storkreds": ["Bornholm"],
  "Sjællands Storkreds": [
    "Lolland", "Guldborgsund", "Vordingborg", "Næstved", "Faxe", "Stevns",
    "Køge", "Lejre", "Greve", "Solrød", "Roskilde", "Holbæk", "Kalundborg",
    "Odsherred", "Ringsted", "Sorø", "Slagelse",
  ],
  "Fyns Storkreds": [
    "Odense", "Assens", "Middelfart", "Nordfyns", "Kerteminde", "Nyborg",
    "Svendborg", "Langeland", "Faaborg-Midtfyn", "Ærø",
  ],
  "Sydjyllands Storkreds": [
    "Sønderborg", "Aabenraa", "Tønder", "Esbjerg", "Fanø", "Varde", "Vejen",
    "Billund", "Vejle", "Fredericia", "Kolding", "Haderslev",
  ],
  "Østjyllands Storkreds": [
    "Aarhus", "Syddjurs", "Norddjurs", "Randers", "Favrskov", "Odder",
    "Samsø", "Skanderborg", "Horsens", "Hedensted",
  ],
  "Vestjyllands Storkreds": [
    "Lemvig", "Struer", "Skive", "Viborg", "Silkeborg", "Ikast-Brande",
    "Herning", "Holstebro", "Ringkøbing-Skjern",
  ],
  "Nordjyllands Storkreds": [
    "Frederikshavn", "Læsø", "Hjørring", "Brønderslev", "Jammerbugt",
    "Thisted", "Morsø", "Vesthimmerland", "Rebild", "Mariagerfjord", "Aalborg",
  ],
};

// Folds Danish orthography and separators so spelling variants match.
function norm(value) {
  return value
    .toLowerCase()
    .replace(/\s*\bkommune\b$/i, "")
    .replace(/å/g, "aa")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ø/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/ü/g, "ue")
    .replace(/[^a-z0-9]+/g, "")
    // Danish genitive: "Københavns Kommune" / "Vesthimmerlands Kommune".
    .replace(/(?<=[a-z])s$/, "");
}

// Spelling variants that denote the same municipality.
const ALIASES = [
  [/^christians/, "bornholm"], // Christiansø is administered by Bornholm.
  [/^bornholmsregion/, "bornholm"],
];

function canon(value) {
  const folded = norm(value);
  for (const [pattern, replacement] of ALIASES) {
    if (pattern.test(folded)) return replacement;
  }
  return folded;
}

const kommuneToStorkreds = new Map();
for (const [storkreds, kommuner] of Object.entries(STORKREDSE)) {
  for (const kommune of kommuner) {
    kommuneToStorkreds.set(canon(kommune), storkreds);
  }
}

async function json(url) {
  const res = await fetch(url, {
    headers: { "user-agent": "representative/0.1 (data refresh)" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

// --- geometry helpers ---------------------------------------------------------

function polygonsOf(geometry) {
  if (geometry?.type === "Polygon") return [geometry.coordinates];
  if (geometry?.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function inPolygon(point, polygon) {
  if (!inRing(point, polygon[0])) return false;
  for (let i = 1; i < polygon.length; i += 1) {
    if (inRing(point, polygon[i])) return false; // hole
  }
  return true;
}

function centroid(ring) {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const f = x0 * y1 - x1 * y0;
    area += f;
    x += (x0 + x1) * f;
    y += (y0 + y1) * f;
  }
  if (area === 0) return ring[0];
  area *= 0.5;
  return [x / (6 * area), y / (6 * area)];
}

function largestCentroid(geometry) {
  let best = null;
  let bestSize = -1;
  for (const polygon of polygonsOf(geometry)) {
    const ring = polygon[0];
    const size = ring.length;
    if (size > bestSize) {
      bestSize = size;
      best = ring;
    }
  }
  return best ? centroid(best) : null;
}

// A centroid can land in water for coastal postcodes, so try several points.
function candidatePoints(geometry) {
  const points = [];
  for (const polygon of polygonsOf(geometry)) {
    points.push(centroid(polygon[0]));
  }
  const { minX, minY, maxX, maxY } = bbox(geometry);
  points.push([(minX + maxX) / 2, (minY + maxY) / 2]);
  return points.filter(Boolean);
}

function bbox(geometry) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const polygon of polygonsOf(geometry)) {
    for (const [x, y] of polygon[0]) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, minY, maxX, maxY };
}

// Simplified 1:500.000 coastlines leave small gaps, so a point can fall just
// outside every municipality. Fall back to the closest polygon.
function nearestKommune(point, boxes) {
  const shortlist = boxes
    .map((candidate) => {
      const { box } = candidate;
      const dx = Math.max(box.minX - point[0], 0, point[0] - box.maxX);
      const dy = Math.max(box.minY - point[1], 0, point[1] - box.maxY);
      return { candidate, d: dx * dx + dy * dy };
    })
    .sort((a, b) => a.d - b.d)
    .slice(0, 5);

  let best = null;
  let bestD = Infinity;
  for (const { candidate } of shortlist) {
    for (const polygon of candidate.polygons) {
      for (const [x, y] of polygon[0]) {
        const d = (x - point[0]) ** 2 + (y - point[1]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = candidate.kommune;
        }
      }
    }
  }
  return best;
}

// --- 1. Kommuner --------------------------------------------------------------

async function kommuner() {
  const geo = await json(DAGI_KOMMUNER);

  const byCode = new Map();
  for (const feature of geo.features) {
    const { KOMKODE, KOMNAVN, REGIONNAVN } = feature.properties;
    if (!KOMKODE || !KOMNAVN) continue;
    const entry = byCode.get(KOMKODE) ?? {
      code: KOMKODE,
      name: KOMNAVN,
      region: REGIONNAVN,
      features: [],
    };
    entry.features.push(feature);
    byCode.set(KOMKODE, entry);
  }

  // Christiansø has its own code but is not a municipality; fold it into Bornholm.
  for (const [code, entry] of [...byCode]) {
    if (norm(entry.name) === canon(entry.name)) continue; // no alias applies
    const host = [...byCode.values()].find(
      (other) => other !== entry && canon(other.name) === canon(entry.name),
    );
    if (host) {
      host.features.push(...entry.features);
      byCode.delete(code);
    }
  }

  const list = [...byCode.values()]
    .map((entry) => ({
      code: entry.code,
      name: entry.name,
      region: entry.region,
      storkreds: kommuneToStorkreds.get(canon(entry.name)) ?? null,
      _features: entry.features,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "da"));

  return {
    list,
    file: {
      generatedAt: GENERATED_AT,
      source: `${DAGI_KOMMUNER} (DAGI 1:500.000)`,
      kommuner: list.map(({ _features, ...rest }) => rest),
    },
    report: {
      total: list.length,
      withoutStorkreds: list.filter((k) => !k.storkreds).map((k) => k.name),
    },
  };
}

// --- 2. Postcodes -------------------------------------------------------------

function expandPostcodes(properties) {
  const text = String(properties.POSTNR_TXT ?? "").trim();
  if (/^\d{4}$/.test(text)) return [text];

  const from = Number(properties.POSTNR_FRA);
  const to = Number(properties.POSTNR_TIL);
  if (Number.isInteger(from) && Number.isInteger(to) && to >= from && to - from < 700) {
    return Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
  }
  return [];
}

async function postcodes(kommuneList) {
  const geo = await json(DAGI);

  const boxes = kommuneList.map((k) => ({
    kommune: k,
    box: bbox({ type: "MultiPolygon", coordinates: k._features.flatMap((f) => polygonsOf(f.geometry)) }),
    polygons: k._features.flatMap((f) => polygonsOf(f.geometry)),
  }));

  const table = {};
  let ranged = 0;
  let unresolved = 0;
  let approximated = 0;
  const unresolvedSamples = [];
  const approximatedSamples = [];

  for (const feature of geo.features) {
    const city = feature.properties.POSTBYNAVN;
    const codes = expandPostcodes(feature.properties);
    if (
      codes.length > 1 ||
      (codes.length === 1 && codes[0] !== String(feature.properties.POSTNR_TXT).trim())
    ) {
      ranged += 1;
    }
    const points = candidatePoints(feature.geometry);
    if (!points.length || !codes.length) {
      unresolved += 1;
      continue;
    }

    let match = null;
    for (const point of points) {
      for (const candidate of boxes) {
        const { box } = candidate;
        if (point[0] < box.minX || point[0] > box.maxX) continue;
        if (point[1] < box.minY || point[1] > box.maxY) continue;
        if (candidate.polygons.some((polygon) => inPolygon(point, polygon))) {
          match = candidate.kommune;
          break;
        }
      }
      if (match) break;
    }

    if (!match) {
      match = nearestKommune(points[0], boxes);
      approximated += 1;
      if (approximatedSamples.length < 5) approximatedSamples.push(codes[0]);
    }

    if (!match) {
      unresolved += 1;
      if (unresolvedSamples.length < 5) unresolvedSamples.push(codes[0]);
      continue;
    }

    for (const code of codes) {
      table[code] = {
        city,
        kommune: match.name,
        region: match.region,
      };
    }
  }

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: `${DAGI} joined onto DAGI kommuner`,
      postcodes: table,
    },
    report: {
      features: geo.features.length,
      rangedFeatures: ranged,
      postcodes: Object.keys(table).length,
      approximated,
      approximatedSamples,
      unresolvedFeatures: unresolved,
      unresolvedSamples,
    },
  };
}

// --- 3. Folketinget -----------------------------------------------------------

function decodeEntities(value) {
  return value
    .replace(/&#248;/g, "ø")
    .replace(/&#230;/g, "æ")
    .replace(/&#229;/g, "å")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function pick(blob, tag) {
  const m = blob.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? decodeEntities(m[1]).trim() : null;
}

function all(blob, tag) {
  return [...blob.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(
    (m) => decodeEntities(m[1]).trim(),
  );
}

function storkredsFrom(blob) {
  const candidates = [pick(blob, "currentConstituency"), ...all(blob, "constituency")].filter(Boolean);
  for (const candidate of candidates) {
    const m = candidate.match(/i\s+([A-ZÆØÅ][\wÆØÅæøå.\- ]*?)\s*Storkreds/);
    if (m) return `${m[1].trim()} Storkreds`;
  }
  return null;
}

// "Justitsminister fra 3. juni 2026." is current; a range with an en dash is not.
function currentMinister(blob) {
  for (const entry of all(blob, "minister")) {
    const clean = entry.replace(/\s+/g, " ").trim();
    if (!clean.includes("–") && /\b(fra|siden)\b/i.test(clean)) {
      return clean.replace(/\s*(fra|siden)\b.*$/i, "").replace(/[,.]$/, "").trim();
    }
  }
  return null;
}

async function folketing() {
  const filter = encodeURIComponent(
    "substringof('<formattedTitle>Medlem af Folketinget',biografi) and substringof('<status>1</status>',biografi)",
  );
  const select = "id,navn,biografi";

  const raw = [];
  for (let skip = 0; skip < 400; skip += 100) {
    const page = await json(
      `https://oda.ft.dk/api/Akt%C3%B8r?$filter=${filter}&$select=${select}&$top=100&$skip=${skip}`,
    );
    raw.push(...page.value);
    if (page.value.length < 100) break;
  }

  const members = raw.map((row) => {
    const blob = row.biografi ?? "";
    const photo = pick(blob, "pictureMiRes");
    const path = pick(blob, "url");
    return {
      id: String(row.id),
      name: row.navn,
      party: pick(blob, "party"),
      partyShort: pick(blob, "partyShortname"),
      storkreds: storkredsFrom(blob),
      minister: currentMinister(blob),
      email: pick(blob, "email"),
      photoUrl: photo && !photo.endsWith(".zip") ? photo : null,
      sourceUrl: path ? `https://www.ft.dk${path}` : null,
    };
  });

  const withStorkreds = members.filter((m) => m.storkreds);

  return {
    file: {
      generatedAt: GENERATED_AT,
      source: "https://oda.ft.dk/api (Aktør)",
      note: "filter: <formattedTitle>Medlem af Folketinget + <status>1</status>; may overcount against 179 seats",
      members: members.sort((a, b) => a.name.localeCompare(b.name, "da")),
    },
    report: {
      records: members.length,
      withStorkreds: withStorkreds.length,
      withoutStorkreds: members.length - withStorkreds.length,
      withMinisterRole: members.filter((m) => m.minister).length,
      unknownStorkredse: [...new Set(withStorkreds.map((m) => m.storkreds))].filter(
        (s) => !Object.hasOwn(STORKREDSE, s),
      ),
    },
  };
}

// --- 4. Mayors ----------------------------------------------------------------

async function mayors() {
  const query = `
SELECT ?muni ?muniLabel ?person ?personLabel WHERE {
  ?muni wdt:P31 wd:Q2177636 .
  ?muni wdt:P6 ?person .
  SERVICE wikibase:label { bd:serviceParam wikibase:language "da,en". }
}`;

  const res = await json(
    "https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query),
  );

  const map = {};
  for (const row of res.results.bindings) {
    map[canon(row.muniLabel.value)] = {
      kommune: row.muniLabel.value,
      name: row.personLabel.value,
      wikidataId: row.person.value.split("/").pop(),
    };
  }

  return {
    byCanon: map,
    file: {
      generatedAt: GENERATED_AT,
      source: "Wikidata SPARQL: P6 (head of government) on Q2177636",
      byKommune: {},
    },
    report: { count: Object.keys(map).length },
  };
}

// --- run ----------------------------------------------------------------------

await mkdir(DATA, { recursive: true });

const kommuneResult = await kommuner();
const postcodeResult = await postcodes(kommuneResult.list);
const folketingResult = await folketing();
const mayorResult = await mayors();

const write = (name, value) =>
  writeFile(join(DATA, name), JSON.stringify(value, null, 2) + "\n", "utf8");

// Key mayors by the exact kommune name used everywhere else, so runtime lookups
// need no string normalisation.
for (const kommune of kommuneResult.list) {
  const mayor = mayorResult.byCanon[canon(kommune.name)];
  if (mayor) {
    mayorResult.file.byKommune[kommune.name] = {
      name: mayor.name,
      wikidataId: mayor.wikidataId,
    };
  }
}

await write("kommuner.json", kommuneResult.file);
await write("postnumre.json", postcodeResult.file);
await write("folketing.json", folketingResult.file);
await write("mayors.json", mayorResult.file);

const haveKommune = new Set(kommuneResult.list.map((k) => canon(k.name)));
const missingVsMayors = Object.entries(mayorResult.byCanon)
  .filter(([key]) => !haveKommune.has(key))
  .map(([, v]) => v.kommune);

console.log("kommuner   ", { ...kommuneResult.report, missingVsMayors });
console.log("postcodes  ", postcodeResult.report);
console.log("folketing  ", folketingResult.report);
console.log("mayors     ", { ...mayorResult.report, keyedByKommune: Object.keys(mayorResult.file.byKommune).length });

if (kommuneResult.report.withoutStorkreds.length) {
  console.error("FAIL: kommuner missing a storkreds");
  process.exit(1);
}
