// Server-only best-effort local officials. Do not import from a client component:
// this module reads a filesystem cache and calls third-party APIs.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Official, OfficialGroup } from "@/core/types";
import { lookupZcta } from "../geography";
import { STATES } from "../states";
import { logoFor } from "../parties";
import mayorsData from "../data/local-mayors.json";
import centroidsData from "../data/zcta-centroids.json";
import countyFipsData from "../data/county-fips.json";

interface MayorRecord {
  state: string;
  place: string;
  slug: string;
  name: string;
  endDate: string | null;
  sourceUrl: string | null;
}

interface MayorFile {
  generatedAt: string;
  mayors: MayorRecord[];
}

interface CentroidFile {
  generatedAt: string;
  centroids: Record<string, [number, number]>;
}

type CountyFipsFile = Record<string, string>;

const MAYORS = (mayorsData as unknown as MayorFile).mayors;
const MAYORS_GENERATED_AT = (mayorsData as unknown as MayorFile).generatedAt;
const CENTROIDS = (centroidsData as unknown as CentroidFile).centroids;
const COUNTY_FIPS = countyFipsData as unknown as CountyFipsFile;
const TODAY = new Date().toISOString().slice(0, 10);

export function normalizePlace(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bst\.?\b/g, "saint")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(
      /\b(city|town|village|cdp|municipality|borough|township|urban county|metro government|metropolitan government|of)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

const MAYOR_BY_KEY = new Map<string, MayorRecord>();
for (const mayor of MAYORS) {
  for (const value of [mayor.place, mayor.slug]) {
    const key = `${mayor.state}:${normalizePlace(value)}`;
    if (!MAYOR_BY_KEY.has(key)) MAYOR_BY_KEY.set(key, mayor);
  }
}

export function mayorFor(place: string, state: string): MayorRecord | undefined {
  return MAYOR_BY_KEY.get(`${state}:${normalizePlace(place)}`);
}

function mayorGroup(record: MayorRecord): OfficialGroup {
  return {
    id: "local",
    title: "Mayor",
    blurb: "Best-effort mayor match from Open States. Verify at the source.",
    officials: [
      {
        id: `us:local:mayor:${record.state}:${record.slug}`,
        name: record.name,
        role: "Mayor",
        scope: "at-large",
        constituency: `${record.place}, ${record.state}`,
        sourceUrl: record.sourceUrl ?? undefined,
        source: "Open States (mayors)",
        updatedAt: MAYORS_GENERATED_AT,
      },
    ],
  };
}

function stripHtml(value: string): string {
  return value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function parseCivicBallotDirectory(
  html: string,
  place: string,
  state: string,
): OfficialGroup | null {
  const section = html.match(/id="local-office-directory"[\s\S]*?<\/section>/i)?.[0];
  if (!section) return null;

  const observed = section.match(/observed\s+([A-Z][a-z]+ \d{1,2}, \d{4})/i)?.[1];
  const observedAt =
    observed && !Number.isNaN(Date.parse(`${observed} UTC`))
      ? new Date(`${observed} UTC`).toISOString().slice(0, 10)
      : TODAY;

  const officials: Official[] = [];
  for (const entry of section.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    const name = stripHtml(entry[1].match(/<strong>([\s\S]*?)<\/strong>/)?.[1] ?? "");
    if (!name) continue;

    const after = entry[1].slice(entry[1].indexOf("</strong>") + "</strong>".length);
    const role = stripHtml(after.split(/<br\s*\/?>/i)[0] ?? "")
      .replace(/^·\s*/, "")
      .trim();
    if (!role) continue;

    const href = entry[1].match(/href="([^"]+)"/)?.[1] ?? null;
    const sourceUrl = href
      ? href.startsWith("http")
        ? href
        : `https://www.civicballot.com${href}`
      : undefined;

    officials.push({
      id: `us:local:civicballot:${state}:${slug(place)}:${slug(name)}:${officials.length}`,
      name,
      role,
      scope: /\b(district|ward|precinct|place)\b/i.test(role) ? "district" : "at-large",
      constituency: `${place}, ${state}`,
      sourceUrl,
      source: "CivicBallot",
      updatedAt: observedAt,
    });
  }

  if (!officials.length) return null;
  return {
    id: "local",
    title: "Local officials",
    blurb: `Best-effort roster from CivicBallot for ${place}. Source links on each card.`,
    officials,
  };
}

async function civicBallotGroup(
  place: string,
  state: string,
): Promise<OfficialGroup | null> {
  if (!place) return null;
  const stateName = STATES[state]?.name ?? state;

  const search = async (query: string) => {
    const response = await fetch(
      `https://www.civicballot.com/api/search?q=${encodeURIComponent(query)}`,
      {
        headers: { accept: "application/json", "user-agent": "representative/0.1" },
        signal: AbortSignal.timeout(3_000),
      },
    );
    if (!response.ok) return [];
    const data = (await response.json()) as {
      results?: Array<{ n?: string; h?: string; t?: string; sc?: string }>;
    };
    return data.results ?? [];
  };

  let result = (await search(place)).find(
    (entry) => entry.t === "municipality" && entry.sc === state,
  );
  if (!result) {
    result = (await search(`${place}, ${stateName}`)).find(
      (entry) => entry.t === "municipality" && entry.sc === state,
    );
  }
  if (!result?.h) return null;

  const page = await fetch(`https://www.civicballot.com${result.h}`, {
    headers: { "user-agent": "representative/0.1" },
    signal: AbortSignal.timeout(4_000),
  });
  if (!page.ok) return null;
  return parseCivicBallotDirectory(await page.text(), result.n || place, state);
}

interface RallybaseOfficial {
  id?: string;
  level?: string;
  office?: string | null;
  office_label?: string | null;
  name?: string;
  jurisdiction?: string | null;
  party?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  source_url?: string | null;
  read_at?: string | null;
  recorded_on?: string | null;
  district_key?: string | null;
  ocd_id?: string | null;
}

function cleanText(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanJurisdiction(value: string | null | undefined): string | null {
  const text = cleanText(value);
  if (!text) return null;
  return text.replace(/,\s*([a-z]{2})$/i, (_, code: string) => `, ${code.toUpperCase()}`);
}

export function mapRallybaseOfficials(
  data: { officials?: RallybaseOfficial[] },
  fallbackPlace: string,
  fallbackState: string,
): OfficialGroup | null {
  const rows = (data.officials ?? []).filter((row) =>
    ["county", "place", "local"].includes(row.level ?? ""),
  );
  if (!rows.length) return null;

  const hasCounty = rows.some((row) => row.level === "county");
  const hasPlace = rows.some((row) => row.level === "place" || row.level === "local");
  const title =
    hasCounty && hasPlace
      ? "County & city officials"
      : hasCounty
        ? "County officials"
        : "City officials";

  const officials: Official[] = [];
  for (const row of rows) {
    const name = cleanText(row.name);
    if (!name) continue;
    const role = cleanText(row.office_label ?? row.office ?? "Local official");
    const constituency =
      cleanJurisdiction(row.jurisdiction) ?? `${fallbackPlace}, ${fallbackState}`;
    const party = cleanText(row.party) || undefined;

    officials.push({
      id: `us:local:rallybase:${row.id ?? `${fallbackState}:${slug(name)}:${officials.length}`}`,
      name,
      role,
      scope: /\b(district|precinct|ward|place)\b/i.test(role) ? "district" : "at-large",
      party,
      partyLogoUrl: logoFor(party),
      constituency,
      sourceUrl: row.source_url ?? row.website ?? undefined,
      source: "Rallybase",
      updatedAt: (row.read_at ?? row.recorded_on ?? TODAY).slice(0, 10),
    });
  }

  if (!officials.length) return null;
  return {
    id: "local",
    title,
    blurb: "Best-effort local roster from Rallybase. Source links on each card.",
    officials,
  };
}

interface RallybaseAttempt {
  group: OfficialGroup | null;
  failure: "quota" | "error" | "config" | null;
}

async function rallybaseGroup(
  zip: string,
  place: string,
  state: string,
  county: string,
): Promise<RallybaseAttempt> {
  const key = process.env.RALLYBASE_KEY;
  if (!key) return { group: null, failure: "config" };

  const center = CENTROIDS[zip];
  const fips = COUNTY_FIPS[`${state}:${county}`];
  let url: string;
  let headers: Record<string, string>;

  if (center) {
    const [lat, lng] = center;
    url = "https://rallybase.org/api/v2/lookup";
    headers = {
      Authorization: `Bearer ${key}`,
      "x-rb-lat": String(lat),
      "x-rb-lng": String(lng),
    };
  } else if (fips) {
    url = `https://rallybase.org/api/v2/lookup?county=${fips}`;
    headers = { Authorization: `Bearer ${key}` };
  } else {
    return { group: null, failure: null };
  }

  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(5_000),
  });

  if (response.status === 429) {
    return { group: null, failure: "quota" };
  }
  if (response.status === 401 || response.status === 403) {
    return { group: null, failure: "config" };
  }
  if (!response.ok) {
    return { group: null, failure: "error" };
  }

  const data = (await response.json()) as { officials?: RallybaseOfficial[] };
  return {
    group: mapRallybaseOfficials(data, place, state),
    failure: null,
  };
}

interface CacheEntry {
  at: string;
  ttl: number;
  group: OfficialGroup | null;
  reason?: "config" | "quota" | "error";
}

const CACHE_FILE = join(process.cwd(), "scripts", ".cache", "us", "local-cache.json");
const SUCCESS_TTL = 30 * 24 * 60 * 60 * 1000;
const NEGATIVE_TTL = 7 * 24 * 60 * 60 * 1000;
const QUOTA_TTL = 24 * 60 * 60 * 1000;
const CONFIG_TTL = 60 * 60 * 1000;

let cachePromise: Promise<Record<string, CacheEntry>> | null = null;
let writeQueue = Promise.resolve();

async function loadCache(): Promise<Record<string, CacheEntry>> {
  if (!cachePromise) {
    cachePromise = (async () => {
      try {
        const body = await readFile(CACHE_FILE, "utf8");
        return JSON.parse(body) as Record<string, CacheEntry>;
      } catch {
        return {};
      }
    })();
  }
  return cachePromise;
}

async function saveCache(cache: Record<string, CacheEntry>) {
  writeQueue = writeQueue.then(async () => {
    try {
      await mkdir(dirname(CACHE_FILE), { recursive: true });
      await writeFile(CACHE_FILE, JSON.stringify(cache, null, 2) + "\n", "utf8");
    } catch {
      // A read-only filesystem still gets the in-memory cache for this process.
    }
  });
  return writeQueue;
}

function cacheFresh(entry: CacheEntry): boolean {
  return Date.now() - Date.parse(entry.at) < entry.ttl;
}

export async function localGroup(postcode: string): Promise<OfficialGroup | null> {
  // Tests and CI must not spend the Rallybase allowance.
  if (process.env.VITEST) return null;

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 8_000);
  });

  try {
    return await Promise.race([lookupLocal(postcode), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function lookupLocal(postcode: string): Promise<OfficialGroup | null> {
  const entry = lookupZcta(postcode);
  if (!entry) return null;

  const place = entry.place || entry.county;
  if (!entry.states.length) return null;

  for (const state of entry.states) {
    const mayor = mayorFor(place, state);
    if (mayor) return mayorGroup(mayor);
  }

  const state = entry.states[0];
  const cache = await loadCache();
  const cached = cache[postcode];
  if (cached && cacheFresh(cached)) {
    if (!(cached.reason === "config" && process.env.RALLYBASE_KEY)) {
      return cached.group;
    }
  }

  let group: OfficialGroup | null = null;
  let failure: "quota" | "error" | "config" | null = null;

  try {
    group = await civicBallotGroup(place, state);
  } catch {
    group = null;
  }

  if (!group) {
    try {
      const attempt = await rallybaseGroup(postcode, place, state, entry.county);
      group = attempt.group;
      failure = attempt.failure;
    } catch {
      group = null;
      failure = "error";
    }
  }

  if (!group && failure === "config") {
    cache[postcode] = {
      at: new Date().toISOString(),
      ttl: CONFIG_TTL,
      group: null,
      reason: "config",
    };
    await saveCache(cache);
    return null;
  }

  const ttl = group
    ? SUCCESS_TTL
    : failure === "quota"
      ? QUOTA_TTL
      : NEGATIVE_TTL;
  cache[postcode] = {
    at: new Date().toISOString(),
    ttl,
    group,
    reason: failure ?? undefined,
  };
  await saveCache(cache);
  return group;
}
