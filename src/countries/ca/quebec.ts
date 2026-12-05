import mapData from "./data/quebec-ridings.json";
import mnaData from "./data/quebec-mnas.json";

interface MnaRecord {
  code: string;
  district: string;
  name: string;
  party: string;
  sourceUrl: string;
}

interface MnaFile {
  generatedAt: string;
  mnas: MnaRecord[];
  vacancies: string[];
}

type Ring = number[][];
type Polygon = Ring[];
type MultiPolygon = Polygon[];

interface GeoFeature {
  properties: {
    CO_CEP: number;
    NM_CEP: string;
  };
  geometry:
    | { type: "Polygon"; coordinates: Polygon }
    | { type: "MultiPolygon"; coordinates: MultiPolygon };
}

interface MapFile {
  features: GeoFeature[];
}

const MNAS = (mnaData as unknown as MnaFile).mnas;
const MNA_BY_CODE = new Map(MNAS.map((mna) => [mna.code, mna]));
const MNA_GENERATED_AT = (mnaData as unknown as MnaFile).generatedAt;

function normalizeDistrict(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const MNA_BY_DISTRICT = new Map(
  MNAS.map((mna) => [normalizeDistrict(mna.district), mna]),
);

function bboxOf(geometry: GeoFeature["geometry"]): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return [minX, minY, maxX, maxY];
}

function pointInRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygon(x: number, y: number, polygon: Polygon): boolean {
  if (!polygon.length || !pointInRing(x, y, polygon[0])) return false;
  for (let i = 1; i < polygon.length; i += 1) {
    if (pointInRing(x, y, polygon[i])) return false;
  }
  return true;
}

const FEATURES = (mapData as unknown as MapFile).features.map((feature) => ({
  properties: feature.properties,
  geometry: feature.geometry,
  bbox: bboxOf(feature.geometry),
}));

export interface QuebecMna {
  code: string;
  district: string;
  name: string;
  party: string;
  sourceUrl: string;
  updatedAt: string;
}

export function quebecMnaForPoint(lng: number, lat: number): QuebecMna | null {
  for (const feature of FEATURES) {
    const [minX, minY, maxX, maxY] = feature.bbox;
    if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue;

    const inside =
      feature.geometry.type === "Polygon"
        ? pointInPolygon(lng, lat, feature.geometry.coordinates)
        : feature.geometry.coordinates.some((polygon) =>
            pointInPolygon(lng, lat, polygon),
          );
    if (!inside) continue;

    const code = String(feature.properties.CO_CEP);
    const mna = MNA_BY_CODE.get(code);
    if (mna) {
      return { ...mna, updatedAt: MNA_GENERATED_AT };
    }
    // The riding exists but the seat is vacant or unmatched: return nothing.
    return null;
  }
  return null;
}

export function quebecMnaForDistrict(district: string): QuebecMna | null {
  const mna = MNA_BY_DISTRICT.get(normalizeDistrict(district));
  return mna ? { ...mna, updatedAt: MNA_GENERATED_AT } : null;
}
