import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCLUDED_REGION_IDS } from '../config/site.mjs';

const DATA_DIR = dirname(fileURLToPath(import.meta.url));
const REGIONS_DIR = join(DATA_DIR, 'regions');

function loadRegionJson(file) {
  return JSON.parse(readFileSync(join(REGIONS_DIR, file), 'utf8'));
}

export const REGION_META = loadRegionJson('meta.json');

// Raw preserved administrative datasets (kept intact for future reactivation)
export const RAW_SEOUL_REGIONS = loadRegionJson('seoul.json');
export const RAW_INCHEON_REGIONS = loadRegionJson('incheon.json');
export const RAW_GYEONGGI_REGIONS = loadRegionJson('gyeonggi.json');

export const RAW_ALL_REGIONS = [
  ...RAW_SEOUL_REGIONS,
  ...RAW_INCHEON_REGIONS,
  ...RAW_GYEONGGI_REGIONS,
];

// Expand excluded parent regionIds to include all descendant regions
const excludedSet = new Set(EXCLUDED_REGION_IDS);
let added = true;
while (added) {
  added = false;
  for (const r of RAW_ALL_REGIONS) {
    if (r.parentId && excludedSet.has(r.parentId) && !excludedSet.has(r.regionId)) {
      excludedSet.add(r.regionId);
      added = true;
    }
  }
}

export const EXCLUDED_REGION_SET = excludedSet;
export const EXCLUDED_REGIONS = RAW_ALL_REGIONS.filter((r) => excludedSet.has(r.regionId));

function filterActive(list) {
  return list
    .filter((r) => !excludedSet.has(r.regionId))
    .map((r) => ({
      ...r,
      nearbyRegionIds: (r.nearbyRegionIds || []).filter((id) => !excludedSet.has(id)),
    }));
}

// Active service regions
export const SEOUL_REGIONS = filterActive(RAW_SEOUL_REGIONS);
export const INCHEON_REGIONS = filterActive(RAW_INCHEON_REGIONS);
export const GYEONGGI_REGIONS = filterActive(RAW_GYEONGGI_REGIONS);

export const ALL_REGIONS = [
  ...SEOUL_REGIONS,
  ...INCHEON_REGIONS,
  ...GYEONGGI_REGIONS,
];

export const REGION_BY_ID = new Map(ALL_REGIONS.map((r) => [r.regionId, r]));

// Group active children by parentId (for O(1) lookup during streaming build)
export const CHILDREN_BY_PARENT = new Map();
for (const r of ALL_REGIONS) {
  if (!r.parentId) continue;
  let list = CHILDREN_BY_PARENT.get(r.parentId);
  if (!list) {
    list = [];
    CHILDREN_BY_PARENT.set(r.parentId, list);
  }
  list.push(r);
}

// Active Level-2 regions (시·군·구 & 일반구) grouped by metro
export const METRO_SIGUGUN_GROUPS = [
  {
    metroKey: 'seoul',
    metroName: '서울',
    regions: SEOUL_REGIONS.filter((r) => r.regionType !== 'LOCAL'),
  },
  {
    metroKey: 'incheon',
    metroName: '인천',
    regions: INCHEON_REGIONS.filter((r) => r.regionType !== 'LOCAL'),
  },
  {
    metroKey: 'gyeonggi',
    metroName: '경기',
    regions: GYEONGGI_REGIONS.filter((r) => r.regionType !== 'LOCAL'),
  },
];

export const ACTIVE_REGION_COUNTS = {
  seoul: {
    districts: SEOUL_REGIONS.filter((r) => r.regionType !== 'LOCAL').length,
    locals: SEOUL_REGIONS.filter((r) => r.regionType === 'LOCAL').length,
    total: SEOUL_REGIONS.length,
  },
  incheon: {
    districts: INCHEON_REGIONS.filter((r) => r.regionType !== 'LOCAL').length,
    locals: INCHEON_REGIONS.filter((r) => r.regionType === 'LOCAL').length,
    total: INCHEON_REGIONS.length,
  },
  gyeonggi: {
    citiesAndCounties: GYEONGGI_REGIONS.filter((r) => r.regionType === 'CITY' || r.regionType === 'COUNTY').length,
    generalDistricts: GYEONGGI_REGIONS.filter((r) => r.regionType === 'GENERAL_DISTRICT').length,
    locals: GYEONGGI_REGIONS.filter((r) => r.regionType === 'LOCAL').length,
    total: GYEONGGI_REGIONS.length,
  },
  excludedTotal: EXCLUDED_REGIONS.length,
  activeTotal: ALL_REGIONS.length,
};
