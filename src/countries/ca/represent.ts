import type { Level, Official, OfficialGroup, ResolveData } from "@/core/types";
import { buildGroups } from "@/core/groups";
import { PROVINCES } from "./provinces";
import { quebecMnaForPoint } from "./quebec";
import { governmentOfficials } from "./officials/executive";
import { logoFor } from "./parties";

const BASE = "https://represent.opennorth.ca";
const CACHE_TTL = 6 * 60 * 60 * 1000;
const TODAY = new Date().toISOString().slice(0, 10);

interface ApiRep {
  name: string;
  district_name: string;
  elected_office: string;
  party_name?: string;
  photo_url?: string;
  url?: string;
  source_url?: string;
  representative_set_name?: string;
}

interface PostalResponse {
  code: string;
  city: string;
  province: string;
  centroid: { coordinates: [number, number] };
  representatives_centroid?: ApiRep[];
}

interface Boundary {
  name: string;
  url?: string;
}

interface ProvincialOfficial {
  name: string;
  district: string;
  role: string;
  party?: string;
  photoUrl?: string;
  sourceUrl?: string;
  source: string;
  updatedAt: string;
}

const postalCache = new Map<string, { at: number; value: PostalResponse | null }>();
const repsCache = new Map<string, { at: number; value: ApiRep[] }>();

function fresh<T>(entry: { at: number; value: T } | undefined): entry is { at: number; value: T } {
  return Boolean(entry && Date.now() - entry.at < CACHE_TTL);
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "representative/0.1" },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status} from Represent`);
  return (await response.json()) as T;
}

async function getPostal(code: string): Promise<PostalResponse | null> {
  const cached = postalCache.get(code);
  if (fresh(cached)) return cached.value;

  const value = await fetchJson<PostalResponse>(`${BASE}/postcodes/${code}/`);
  postalCache.set(code, { at: Date.now(), value });
  return value;
}

async function getReps(set: string): Promise<ApiRep[]> {
  const cached = repsCache.get(set);
  if (fresh(cached)) return cached.value;

  const data = await fetchJson<{ objects?: ApiRep[] }>(
    `${BASE}/representatives/${set}/?limit=200`,
  );
  const value = data?.objects ?? [];
  repsCache.set(set, { at: Date.now(), value });
  return value;
}

async function getBoundary(
  set: string,
  lat: number,
  lng: number,
): Promise<Boundary | null> {
  const data = await fetchJson<{ objects?: Boundary[] }>(
    `${BASE}/boundaries/${set}/?contains=${lat},${lng}`,
  );
  return data?.objects?.[0] ?? null;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function slug(value: string): string {
  return normalize(value).replace(/\s+/g, "-");
}

function matchRep(reps: ApiRep[], district: string): ApiRep | null {
  const wanted = normalize(district);
  return reps.find((rep) => normalize(rep.district_name) === wanted) ?? null;
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-ÿ])/g, (_, prefix: string, char: string) => prefix + char.toUpperCase());
}

function municipalWardFrom(postal: PostalResponse): string | null {
  const city = normalize(postal.city);
  const wards = new Set<string>();
  for (const rep of postal.representatives_centroid ?? []) {
    if (!/councillor|conseiller|alderman/i.test(rep.elected_office)) continue;
    if (!rep.district_name) continue;
    if (normalize(rep.district_name) === city) continue;
    wards.add(rep.district_name);
  }
  return wards.size ? [...wards].join(" · ") : null;
}

function federalFromRep(rep: ApiRep): Official {
  const id = `ca:mp:${slug(rep.district_name)}:${slug(rep.name)}`;
  return {
    id,
    name: rep.name,
    role: "Member of Parliament",
    scope: "district",
    party: rep.party_name || undefined,
    partyLogoUrl: logoFor(rep.party_name),
    constituency: rep.district_name,
    photoUrl: rep.photo_url || undefined,
    sourceUrl: rep.url || rep.source_url || undefined,
    votesHref: `/official/ca/${encodeURIComponent(id)}`,
    source: "Represent (Open North)",
    updatedAt: TODAY,
  };
}

function provincialFromRep(
  rep: ApiRep,
  config: { role: string },
): ProvincialOfficial {
  return {
    name: rep.name,
    district: rep.district_name,
    role: config.role,
    party: rep.party_name || undefined,
    photoUrl: rep.photo_url || undefined,
    sourceUrl: rep.url || rep.source_url || undefined,
    source: "Represent (Open North)",
    updatedAt: TODAY,
  };
}

function provincialFromQuebec(mna: {
  name: string;
  district: string;
  party: string;
  sourceUrl: string;
  updatedAt: string;
}): ProvincialOfficial {
  return {
    name: mna.name,
    district: mna.district,
    role: "Member of the National Assembly",
    party: mna.party,
    sourceUrl: mna.sourceUrl,
    source: "Wikipedia — 44th Quebec Legislature",
    updatedAt: mna.updatedAt,
  };
}

function provincialOfficial(
  provincial: ProvincialOfficial,
  provinceCode: string,
): Official {
  return {
    id: `ca:prov:${provinceCode}:${slug(provincial.district)}:${slug(provincial.name)}`,
    name: provincial.name,
    role: provincial.role,
    scope: "district",
    party: provincial.party,
    partyLogoUrl: logoFor(provincial.party),
    constituency: provincial.district,
    photoUrl: provincial.photoUrl,
    sourceUrl: provincial.sourceUrl,
    source: provincial.source,
    updatedAt: provincial.updatedAt,
  };
}

export function buildResult(
  postal: PostalResponse,
  provincial: ProvincialOfficial | null,
): ResolveData {
  const province = PROVINCES[postal.province];
  const city = titleCase(postal.city);
  const postcode = `${postal.code.slice(0, 3)} ${postal.code.slice(3)}`;
  const federalRep = (postal.representatives_centroid ?? []).find(
    (rep) =>
      rep.representative_set_name === "House of Commons" ||
      rep.elected_office === "MP",
  );
  const federal = federalRep ? federalFromRep(federalRep) : null;
  const municipalWard = municipalWardFrom(postal);

  const levels: Level[] = [
    {
      id: "national",
      label: "House of Commons",
      blurb: "Your member of Parliament. Canada elects one MP per riding.",
    },
    {
      id: "provincial",
      label: province?.legislature ?? "Provincial legislature",
      blurb: "Your member of the provincial or territorial legislature.",
    },
    {
      id: "government",
      label: "Government",
      blurb: "The King, the Governor General and the Prime Minister.",
    },
  ];

  const groups = buildGroups(levels, {
    national: federal ? [federal] : [],
    provincial: provincial ? [provincialOfficial(provincial, postal.province)] : [],
    government: governmentOfficials(),
  });

  const districts: ResolveData["geography"]["districts"] = [];
  if (municipalWard) {
    districts.push({ label: "Municipal ward", value: municipalWard });
  }
  if (provincial) {
    districts.push({ label: "Provincial district", value: provincial.district });
  }
  if (federal) {
    districts.push({ label: "Federal riding", value: federal.constituency ?? "" });
  }
  if (province) {
    districts.push({ label: "Province", value: province.name });
  }

  const sources = ["Represent Civic Information API (Open North)"];
  if (provincial?.source.includes("Quebec")) {
    sources.push("Wikipedia — 44th Quebec Legislature; Élections Québec 2026 map");
  }
  sources.push("Wikidata");

  return {
    geography: {
      postcode,
      locality: city,
      areas: [
        { label: "Postal code", value: postcode },
        { label: "City", value: city },
      ],
      districts,
    },
    groups,
    meta: {
      generatedAt: TODAY,
      sources,
      notes: [
        "Postal codes are matched by centroid; a postal code can cross districts.",
        "Municipal officials are not included; the city and ward are shown for context.",
        "Provincial data uses Represent's current boundary sets; Quebec uses the 2026 127-seat map and the 44th Legislature.",
        "If a provincial representative cannot be resolved, the provincial panel is omitted.",
        "Nunavut's territorial assembly is not covered by Represent; no postal-code autocomplete list is available.",
      ],
    },
  };
}

export async function resolvePostalCode(postcode: string): Promise<ResolveData | null> {
  try {
    const code = postcode.replace(/\s+/g, "").toUpperCase();
    const postal = await getPostal(code);
    if (!postal) return null;

    const province = PROVINCES[postal.province];
    const [lng, lat] = postal.centroid.coordinates;

    let federalRep = (postal.representatives_centroid ?? []).find(
      (rep) =>
        rep.representative_set_name === "House of Commons" ||
        rep.elected_office === "MP",
    );
    if (!federalRep) {
      const boundary = await getBoundary("federal-electoral-districts", lat, lng);
      if (boundary?.name) {
        const reps = await getReps("house-of-commons");
        federalRep = matchRep(reps, boundary.name) ?? undefined;
      }
    }

    let provincial: ProvincialOfficial | null = null;
    if (province?.quebec) {
      const mna = quebecMnaForPoint(lng, lat);
      if (mna) provincial = provincialFromQuebec(mna);
    } else if (province?.boundarySet && province.repsSet) {
      const boundary = await getBoundary(province.boundarySet, lat, lng);
      if (boundary?.name) {
        const reps = await getReps(province.repsSet);
        const rep = matchRep(reps, boundary.name);
        if (rep) provincial = provincialFromRep(rep, province);
      }
    }

    const withFederal =
      federalRep && !(postal.representatives_centroid ?? []).some(
        (rep) =>
          rep.name === federalRep?.name &&
          rep.district_name === federalRep?.district_name,
      )
        ? { ...postal, representatives_centroid: [federalRep, ...(postal.representatives_centroid ?? [])] }
        : postal;

    return buildResult(withFederal, provincial);
  } catch {
    // A live-source failure returns nothing rather than a partial result.
    return null;
  }
}
