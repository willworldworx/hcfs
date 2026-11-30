import type { AuditedAccount, TerritorySlot } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface CountyGeoDefinition {
  name: string;
  fips: string;
  keyCities: string;
  center: LatLngPoint;
  labelPosition: LatLngPoint;
  bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  };
  polygon: LatLngPoint[];
}

export type BusinessTypeKey =
  | 'roofing'
  | 'hvac'
  | 'electrical'
  | 'plumbing'
  | 'paving'
  | 'janitorial'
  | 'fireSecurity'
  | 'industrial';

export interface BusinessTypeStyle {
  key: BusinessTypeKey;
  label: string;
  shortLabel: string;
  glyph: string;
  pinColor: string;
  borderColor: string;
  glyphColor: string;
  tradeName?: string;
}

export const CENTRAL_INDIANA_CENTER: LatLngPoint = {
  lat: 39.7797,
  lng: -86.1581,
};

export const CENTRAL_INDIANA_BOUNDS = {
  north: 40.23,
  south: 39.32,
  east: -85.56,
  west: -86.71,
};

/**
 * Official US Census FIPS cartographic boundary rings for the 7 Central Indiana
 * territory counties (Marion, Hamilton, Hendricks, Johnson, Boone, Hancock, Morgan).
 */
export const CENTRAL_INDIANA_COUNTIES: Record<string, CountyGeoDefinition> = {
  Marion: {
    name: 'Marion',
    fips: '18097',
    keyCities: 'Indianapolis, Speedway, Beech Grove, Lawrence',
    center: { lat: 39.77966, lng: -86.13209 },
    labelPosition: { lat: 39.782, lng: -86.132 },
    bounds: { north: 39.92714, south: 39.63218, east: -85.93759, west: -86.32658 },
    polygon: [
      { lat: 39.92714, lng: -85.93759 },
      { lat: 39.9232, lng: -85.93808 },
      { lat: 39.88718, lng: -85.93808 },
      { lat: 39.72642, lng: -85.9517 },
      { lat: 39.69714, lng: -85.95172 },
      { lat: 39.63835, lng: -85.95208 },
      { lat: 39.63722, lng: -86.0447 },
      { lat: 39.63374, lng: -86.24292 },
      { lat: 39.63365, lng: -86.24989 },
      { lat: 39.63305, lng: -86.2685 },
      { lat: 39.63327, lng: -86.26924 },
      { lat: 39.63218, lng: -86.32634 },
      { lat: 39.6829, lng: -86.32658 },
      { lat: 39.92403, lng: -86.32629 },
      { lat: 39.92489, lng: -86.26331 },
      { lat: 39.92609, lng: -86.24109 },
      { lat: 39.92605, lng: -86.23974 },
      { lat: 39.9269, lng: -86.17224 },
      { lat: 39.92714, lng: -85.93759 },
    ],
  },
  Hamilton: {
    name: 'Hamilton',
    fips: '18057',
    keyCities: 'Carmel, Fishers, Noblesville, Westfield, Cicero',
    center: { lat: 40.0725, lng: -86.05232 },
    labelPosition: { lat: 40.155, lng: -86.052 },
    bounds: { north: 40.21894, south: 39.92605, east: -85.8619, west: -86.24274 },
    polygon: [
      { lat: 39.9269, lng: -86.17224 },
      { lat: 39.92605, lng: -86.23974 },
      { lat: 40.18078, lng: -86.24237 },
      { lat: 40.21583, lng: -86.24274 },
      { lat: 40.21894, lng: -85.8619 },
      { lat: 39.94362, lng: -85.86249 },
      { lat: 39.92894, lng: -85.8624 },
      { lat: 39.92714, lng: -85.93759 },
      { lat: 39.9269, lng: -86.17224 },
    ],
  },
  Hendricks: {
    name: 'Hendricks',
    fips: '18063',
    keyCities: 'Brownsburg, Avon, Plainfield, Danville',
    center: { lat: 39.7624, lng: -86.51071 },
    labelPosition: { lat: 39.86, lng: -86.515 },
    bounds: { north: 39.92403, south: 39.60077, east: -86.32629, west: -86.69513 },
    polygon: [
      { lat: 39.6829, lng: -86.32658 },
      { lat: 39.63218, lng: -86.32634 },
      { lat: 39.60077, lng: -86.4656 },
      { lat: 39.60139, lng: -86.65665 },
      { lat: 39.63044, lng: -86.68741 },
      { lat: 39.86485, lng: -86.69513 },
      { lat: 39.92277, lng: -86.69507 },
      { lat: 39.92403, lng: -86.32629 },
      { lat: 39.6829, lng: -86.32658 },
    ],
  },
  Johnson: {
    name: 'Johnson',
    fips: '18081',
    keyCities: 'Greenwood, Franklin, Whiteland, Edinburgh',
    center: { lat: 39.49001, lng: -86.10124 },
    labelPosition: { lat: 39.42, lng: -86.101 },
    bounds: { north: 39.63835, south: 39.34167, east: -85.9508, west: -86.25168 },
    polygon: [
      { lat: 39.60915, lng: -85.95252 },
      { lat: 39.49522, lng: -85.9508 },
      { lat: 39.43605, lng: -85.95122 },
      { lat: 39.43592, lng: -85.95255 },
      { lat: 39.38352, lng: -85.95322 },
      { lat: 39.34737, lng: -85.952 },
      { lat: 39.34445, lng: -86.08153 },
      { lat: 39.34419, lng: -86.0856 },
      { lat: 39.34167, lng: -86.25168 },
      { lat: 39.43059, lng: -86.25131 },
      { lat: 39.63365, lng: -86.24989 },
      { lat: 39.63374, lng: -86.24292 },
      { lat: 39.63722, lng: -86.0447 },
      { lat: 39.63835, lng: -85.95208 },
      { lat: 39.60915, lng: -85.95252 },
    ],
  },
  Boone: {
    name: 'Boone',
    fips: '18011',
    keyCities: 'Zionsville, Lebanon, Whitestown',
    center: { lat: 40.05177, lng: -86.46777 },
    labelPosition: { lat: 40.115, lng: -86.48 },
    bounds: { north: 40.18078, south: 39.92277, east: -86.23974, west: -86.6958 },
    polygon: [
      { lat: 40.18078, lng: -86.24237 },
      { lat: 39.92605, lng: -86.23974 },
      { lat: 39.92609, lng: -86.24109 },
      { lat: 39.92489, lng: -86.26331 },
      { lat: 39.92403, lng: -86.32629 },
      { lat: 39.92277, lng: -86.69507 },
      { lat: 40.17866, lng: -86.6958 },
      { lat: 40.17719, lng: -86.39885 },
      { lat: 40.18078, lng: -86.24237 },
    ],
  },
  Hancock: {
    name: 'Hancock',
    fips: '18059',
    keyCities: 'Greenfield, McCordsville, Fortville, New Palestine',
    center: { lat: 39.82145, lng: -85.76395 },
    labelPosition: { lat: 39.885, lng: -85.76 },
    bounds: { north: 39.94576, south: 39.69714, east: -85.57619, west: -85.95172 },
    polygon: [
      { lat: 39.88718, lng: -85.93808 },
      { lat: 39.9232, lng: -85.93808 },
      { lat: 39.92714, lng: -85.93759 },
      { lat: 39.92894, lng: -85.8624 },
      { lat: 39.94362, lng: -85.86249 },
      { lat: 39.94576, lng: -85.57619 },
      { lat: 39.78652, lng: -85.59692 },
      { lat: 39.78618, lng: -85.63349 },
      { lat: 39.69846, lng: -85.63323 },
      { lat: 39.69714, lng: -85.95172 },
      { lat: 39.72642, lng: -85.9517 },
      { lat: 39.88718, lng: -85.93808 },
    ],
  },
  Morgan: {
    name: 'Morgan',
    fips: '18109',
    keyCities: 'Mooresville, Martinsville, Monrovia',
    center: { lat: 39.48667, lng: -86.4678 },
    labelPosition: { lat: 39.415, lng: -86.47 },
    bounds: { north: 39.63365, south: 39.33968, east: -86.24989, west: -86.68571 },
    polygon: [
      { lat: 39.63365, lng: -86.24989 },
      { lat: 39.43059, lng: -86.25131 },
      { lat: 39.34167, lng: -86.25168 },
      { lat: 39.33975, lng: -86.38139 },
      { lat: 39.33968, lng: -86.57428 },
      { lat: 39.34076, lng: -86.63084 },
      { lat: 39.34695, lng: -86.63082 },
      { lat: 39.47021, lng: -86.63221 },
      { lat: 39.47006, lng: -86.68571 },
      { lat: 39.60139, lng: -86.65665 },
      { lat: 39.60077, lng: -86.4656 },
      { lat: 39.63218, lng: -86.32634 },
      { lat: 39.63327, lng: -86.26924 },
      { lat: 39.63305, lng: -86.2685 },
      { lat: 39.63365, lng: -86.24989 },
    ],
  },
};

export const COUNTY_LIST = Object.values(CENTRAL_INDIANA_COUNTIES);

/**
 * Distinct high-contrast color pin palette — one dedicated pin color & glyph
 * for every commercial business type across Central Indiana.
 */
export const BUSINESS_TYPE_LIST: BusinessTypeStyle[] = [
  {
    key: 'roofing',
    label: 'Roofing & Exteriors',
    shortLabel: 'Roofing',
    glyph: 'RF',
    pinColor: '#DC2626',
    borderColor: '#991B1B',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial Roofing',
  },
  {
    key: 'hvac',
    label: 'HVAC, Mechanical & Kitchen',
    shortLabel: 'HVAC / Mech',
    glyph: 'HV',
    pinColor: '#2563EB',
    borderColor: '#1E40AF',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial HVAC & Mechanical',
  },
  {
    key: 'electrical',
    label: 'Electrical & Generators',
    shortLabel: 'Electrical',
    glyph: 'EL',
    pinColor: '#D97706',
    borderColor: '#92400E',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial Electrical',
  },
  {
    key: 'plumbing',
    label: 'Plumbing & Grease Traps',
    shortLabel: 'Plumbing',
    glyph: 'PL',
    pinColor: '#0D9488',
    borderColor: '#115E59',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial Plumbing & Grease Traps',
  },
  {
    key: 'paving',
    label: 'Paving, Concrete & Coatings',
    shortLabel: 'Paving / Paint',
    glyph: 'PV',
    pinColor: '#475569',
    borderColor: '#1E293B',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial Paving & Concrete',
  },
  {
    key: 'janitorial',
    label: 'Janitorial, Restoration & Grounds',
    shortLabel: 'Janitorial',
    glyph: 'JR',
    pinColor: '#059669',
    borderColor: '#065F46',
    glyphColor: '#FFFFFF',
    tradeName: 'Commercial Janitorial & Restoration',
  },
  {
    key: 'fireSecurity',
    label: 'Fire Protection, Security & IT',
    shortLabel: 'Fire / Sec / IT',
    glyph: 'FS',
    pinColor: '#7C3AED',
    borderColor: '#5B21B6',
    glyphColor: '#FFFFFF',
  },
  {
    key: 'industrial',
    label: 'Metal Fab, Automation, Docks & Waste',
    shortLabel: 'Industrial / Fab',
    glyph: 'IN',
    pinColor: '#DB2777',
    borderColor: '#9D174D',
    glyphColor: '#FFFFFF',
  },
];

export const BUSINESS_TYPE_BY_KEY: Record<BusinessTypeKey, BusinessTypeStyle> =
  BUSINESS_TYPE_LIST.reduce(
    (acc, item) => {
      acc[item.key] = item;
      return acc;
    },
    {} as Record<BusinessTypeKey, BusinessTypeStyle>
  );

export function classifyBusinessType(verticalOrTrade: string): BusinessTypeKey {
  const v = verticalOrTrade.toLowerCase();
  if (v.includes('roof')) return 'roofing';
  if (
    v.includes('hvac') ||
    v.includes('mechanical') ||
    v.includes('refrigeration') ||
    v.includes('kitchen') ||
    v.includes('hood')
  ) {
    return 'hvac';
  }
  if (v.includes('electric') || v.includes('generator')) return 'electrical';
  if (v.includes('plumb') || v.includes('grease')) return 'plumbing';
  if (
    v.includes('paving') ||
    v.includes('concrete') ||
    v.includes('floor') ||
    v.includes('paint') ||
    v.includes('coat')
  ) {
    return 'paving';
  }
  if (
    v.includes('janitorial') ||
    v.includes('restoration') ||
    v.includes('cleaning') ||
    v.includes('wash') ||
    v.includes('snow') ||
    v.includes('grounds') ||
    v.includes('wildlife')
  ) {
    return 'janitorial';
  }
  if (v.includes('fire') || v.includes('security') || v.includes('managed it') || v.includes('msp')) {
    return 'fireSecurity';
  }
  return 'industrial';
}

export function getTerritoryTradeTypeKey(trade: string): BusinessTypeKey {
  return classifyBusinessType(trade);
}

/**
 * Ray-casting check ensuring every placed pin remains strictly inside its
 * official county polygon boundary.
 */
function isPointInPolygon(point: LatLngPoint, polygon: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Relative sub-region anchor offsets within each county (expressed as normalized
 * offsets from the county center within [-0.35, 0.35] of the county span) based on
 * the account's existing location text so northern/southern/eastern/western areas
 * inside a county are spread geographically without fabricating exact street coordinates.
 */
function getCountySectorOffset(location: string, county: CountyGeoDefinition): LatLngPoint {
  const loc = location.toLowerCase();
  const latSpan = county.bounds.north - county.bounds.south;
  const lngSpan = county.bounds.east - county.bounds.west;

  let dLat = 0;
  let dLng = 0;

  if (county.name === 'Hamilton') {
    if (loc.includes('carmel')) {
      dLat = -0.22;
      dLng = -0.22;
    } else if (loc.includes('westfield')) {
      dLat = -0.04;
      dLng = -0.22;
    } else if (loc.includes('fishers')) {
      dLat = -0.22;
      dLng = 0.14;
    } else if (loc.includes('noblesville')) {
      dLat = -0.02;
      dLng = 0.08;
    } else if (loc.includes('cicero')) {
      dLat = 0.24;
      dLng = 0.05;
    }
  } else if (county.name === 'Marion') {
    if (loc.includes('north indy')) {
      dLat = 0.28;
      dLng = 0.0;
    } else if (loc.includes('southside')) {
      dLat = -0.28;
      dLng = 0.04;
    } else if (loc.includes('speedway')) {
      dLat = 0.04;
      dLng = -0.26;
    }
  } else if (county.name === 'Hendricks') {
    if (loc.includes('brownsburg')) {
      dLat = 0.22;
      dLng = 0.22;
    } else if (loc.includes('avon')) {
      dLat = 0.02;
      dLng = 0.24;
    } else if (loc.includes('danville')) {
      dLat = 0.0;
      dLng = -0.02;
    }
  } else if (county.name === 'Johnson') {
    if (loc.includes('greenwood')) {
      dLat = 0.28;
      dLng = -0.04;
    } else if (loc.includes('edinburgh')) {
      dLat = -0.32;
      dLng = 0.24;
    }
  } else if (county.name === 'Boone') {
    if (loc.includes('zionsville')) {
      dLat = -0.26;
      dLng = 0.34;
    }
  } else if (county.name === 'Morgan') {
    if (loc.includes('mooresville')) {
      dLat = 0.28;
      dLng = 0.22;
    } else if (loc.includes('martinsville')) {
      dLat = -0.18;
      dLng = 0.06;
    }
  }

  return {
    lat: county.center.lat + dLat * latSpan,
    lng: county.center.lng + dLng * lngSpan,
  };
}

export interface MappedBusinessPin {
  account: AuditedAccount;
  businessType: BusinessTypeStyle;
  position: LatLngPoint;
}

export interface MappedSlotPin {
  slot: TerritorySlot;
  businessType: BusinessTypeStyle;
  position: LatLngPoint;
}

/**
 * Deterministically distributes Central Indiana accounts inside their official
 * county polygon boundaries using golden-angle spacing so every pin is visible
 * and clickable without overlapping.
 */
export function buildMappedBusinessPins(
  accounts: AuditedAccount[],
  verifiedPositions: Record<string, LatLngPoint>
): MappedBusinessPin[] {
  const byCounty: Record<string, AuditedAccount[]> = {};
  for (const acc of accounts) {
    if (!CENTRAL_INDIANA_COUNTIES[acc.county] || acc.trackKey === 'X') continue;
    if (!byCounty[acc.county]) byCounty[acc.county] = [];
    byCounty[acc.county].push(acc);
  }

  const results: MappedBusinessPin[] = [];
  const GOLDEN_ANGLE = 2.399963229728653;

  for (const [countyName, countyAccounts] of Object.entries(byCounty)) {
    const county = CENTRAL_INDIANA_COUNTIES[countyName];
    if (!county) continue;
    const latRadiusMax = (county.bounds.north - county.bounds.south) * 0.36;
    const lngRadiusMax = (county.bounds.east - county.bounds.west) * 0.36;

    countyAccounts.forEach((account, index) => {
      const typeKey = classifyBusinessType(account.vertical);
      const businessType = BUSINESS_TYPE_BY_KEY[typeKey];

      if (verifiedPositions[account.crmId]) {
        results.push({
          account,
          businessType,
          position: verifiedPositions[account.crmId],
        });
        return;
      }

      const sectorAnchor = getCountySectorOffset(account.location, county);
      const total = countyAccounts.length;
      const spreadScale = total > 15 ? 0.92 : total > 5 ? 0.65 : 0.45;
      const frac = Math.sqrt((index + 0.6) / (total + 0.6));
      const angle = index * GOLDEN_ANGLE;

      let candidate: LatLngPoint = {
        lat: sectorAnchor.lat + Math.sin(angle) * latRadiusMax * spreadScale * frac * 0.72,
        lng: sectorAnchor.lng + Math.cos(angle) * lngRadiusMax * spreadScale * frac * 0.72,
      };

      // Pull toward county center if any point nudges outside polygon boundary
      if (!isPointInPolygon(candidate, county.polygon)) {
        candidate = {
          lat: county.center.lat + Math.sin(angle) * latRadiusMax * 0.65 * frac,
          lng: county.center.lng + Math.cos(angle) * lngRadiusMax * 0.65 * frac,
        };
      }
      if (!isPointInPolygon(candidate, county.polygon)) {
        candidate = { ...county.center };
      }

      results.push({
        account,
        businessType,
        position: candidate,
      });
    });
  }

  return results;
}

/**
 * Places the 6 commercial trade territory slots inside each county polygon
 * in a crisp hexagonal ring around the county center.
 */
export function buildMappedSlotPins(slots: TerritorySlot[]): MappedSlotPin[] {
  const byCounty: Record<string, TerritorySlot[]> = {};
  for (const slot of slots) {
    if (!CENTRAL_INDIANA_COUNTIES[slot.county]) continue;
    if (!byCounty[slot.county]) byCounty[slot.county] = [];
    byCounty[slot.county].push(slot);
  }

  const results: MappedSlotPin[] = [];

  for (const [countyName, countySlots] of Object.entries(byCounty)) {
    const county = CENTRAL_INDIANA_COUNTIES[countyName];
    if (!county) continue;
    const latRing = (county.bounds.north - county.bounds.south) * 0.19;
    const lngRing = (county.bounds.east - county.bounds.west) * 0.21;

    countySlots.forEach((slot, idx) => {
      const angle = (idx / Math.max(1, countySlots.length)) * Math.PI * 2 - Math.PI / 2;
      let pos: LatLngPoint = {
        lat: county.center.lat + Math.sin(angle) * latRing,
        lng: county.center.lng + Math.cos(angle) * lngRing,
      };
      if (!isPointInPolygon(pos, county.polygon)) {
        pos = { ...county.center };
      }

      const typeKey = getTerritoryTradeTypeKey(slot.trade);
      results.push({
        slot,
        businessType: BUSINESS_TYPE_BY_KEY[typeKey],
        position: pos,
      });
    });
  }

  return results;
}
