import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVE_REGIONAL_CONTENT_SERVICES } from '../config/site.mjs';

const DATA_DIR = dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = join(DATA_DIR, 'content');
const REGIONAL_CONTENT_DIR = join(CONTENT_DIR, 'regional');

function loadJson(filename) {
  return JSON.parse(readFileSync(join(CONTENT_DIR, filename), 'utf8'));
}

const SERVICE_CONTENT_JSON = loadJson('V3_SERVICE_CONTENT.json');
export const REGIONAL_CONTENT = loadJson('V3_REGIONAL_CONTENT.json');
export const REGIONAL_OVERRIDES = loadJson('V3_REGIONAL_OVERRIDES.json');
export const SEO_METADATA = loadJson('V3_SEO_METADATA.json');

/**
 * Load all approved per-region service JSON files from src/data/content/regional/
 * - Automatically supports S01~S06 drop-in JSON files without code changes.
 * - Matches strictly by `${regionId}::${serviceId}` (never by array order or URL).
 */
export const REGIONAL_APPROVED_MAP = new Map();
export const REGIONAL_IMPORT_STATS = { files: [], totalLoaded: 0, byService: {} };

if (existsSync(REGIONAL_CONTENT_DIR)) {
  const allowedServiceIds = new Set(ACTIVE_REGIONAL_CONTENT_SERVICES);
  const validServiceIds = new Set(['S01', 'S02', 'S03', 'S04', 'S05', 'S06']);
  for (const file of readdirSync(REGIONAL_CONTENT_DIR).sort()) {
    if (!file.endsWith('.json')) continue;
    const records = JSON.parse(readFileSync(join(REGIONAL_CONTENT_DIR, file), 'utf8'));
    if (!Array.isArray(records) || records.length === 0) continue;
    const sampleServiceId = records[0]?.serviceId;
    if (!allowedServiceIds.has(sampleServiceId)) {
      // Explicitly skip services not enabled in ACTIVE_REGIONAL_CONTENT_SERVICES (e.g. S04~S06)
      continue;
    }
    let fileCount = 0;
    for (const rec of records) {
      if (!rec.regionId || !validServiceIds.has(rec.serviceId) || !allowedServiceIds.has(rec.serviceId)) {
        throw new Error(`[REGIONAL CONTENT ERROR] ${file}: invalid/disallowed regionId/serviceId (${rec.regionId}/${rec.serviceId})`);
      }
      if (!rec.introHeading || !Array.isArray(rec.introParagraphs) || rec.introParagraphs.length === 0) {
        throw new Error(`[REGIONAL CONTENT ERROR] ${file}: missing intro content for ${rec.regionId}::${rec.serviceId}`);
      }
      const key = `${rec.regionId}::${rec.serviceId}`;
      if (REGIONAL_APPROVED_MAP.has(key)) {
        throw new Error(`[REGIONAL CONTENT ERROR] Duplicate key ${key} in ${file}`);
      }
      REGIONAL_APPROVED_MAP.set(key, rec);
      REGIONAL_IMPORT_STATS.byService[rec.serviceId] = (REGIONAL_IMPORT_STATS.byService[rec.serviceId] || 0) + 1;
      fileCount++;
    }
    REGIONAL_IMPORT_STATS.files.push({ file, count: fileCount });
    REGIONAL_IMPORT_STATS.totalLoaded += fileCount;
  }
}

export const HERO_KEYWORDS_BY_SERVICE = {
  S01: ['창틀누수', '창틀실리콘', '샷시코킹', '빗물누수'],
  S02: ['옥상누수', '옥상우레탄방수', '옥상방수공사', '옥상물고임'],
  S03: ['외벽누수', '외벽균열', '발수코팅', '도막방수'],
  S04: ['건물누수', '빌라방수', '상가방수', '빗물누수'],
  S05: ['지붕누수', '판넬지붕방수', '싱글지붕방수', '시트방수'],
  S06: ['외벽페인트', '건물도색', '공장도색', '외벽도장'],
};

export const CONSULT_CARD_CHECKLIST = {
  S01: ['현장 주소와 층수', '문제가 발생한 창문 전체 사진', '물이 새거나 실리콘이 손상된 부분'],
  S02: ['현장의 정확한 주소', '옥상 전체가 보이는 사진', '바닥이나 방수층이 손상된 부분'],
  S03: ['현장의 정확한 주소', '건물 외벽 전체 사진', '실내 누수 또는 외벽 손상 부위'],
  S04: ['현장의 정확한 주소', '건물 전체가 보이는 사진', '빗물이 새는 위치와 피해 사진'],
  S05: ['현장의 정확한 주소', '지붕 형태를 확인할 수 있는 사진', '누수 또는 손상이 발생한 부분'],
  S06: ['현장의 정확한 주소', '건물 외벽 전체 사진', '도장이 벗겨지거나 손상된 부분'],
};

export const COMMON_CONTENT = SERVICE_CONTENT_JSON.common;
export const HOME_CONTENT = SERVICE_CONTENT_JSON.home;

/**
 * Technical & Media Registry per Service (preserved non-copy fields)
 * - S01 창틀코킹 -> CT01 (010-3951-6831)
 * - S02~S06 방수·외벽도색 -> CT02 (010-4667-5568)
 * - Each service preserves cardImage, beforeAfterCaseIds, and 4 verified field images (index 0..3).
 */
const SERVICE_TECH_REGISTRY = [
  {
    code: 'S01',
    slug: 'window-caulking',
    subjectParticle: '이',
    contactProfileId: 'CT01',
    cardImage: {
      path: 'card-window-caulking.jpg',
      width: 1200,
      height: 900,
      alt: '외부 창틀 실리콘 보수 및 창틀코킹 작업 현장',
    },
    ogImage: {
      path: 'hero-window-caulking.jpg',
      width: 1600,
      height: 1200,
      alt: '창틀코킹 및 창틀누수 보수 작업 현장',
    },
    beforeAfterCaseIds: ['CASE_05', 'CASE_07'],
    detailImages: [
      {
        path: 'field/window-caulking/window-caulking-field-02.webp',
        width: 1400,
        height: 1400,
        alt: '외부 창틀 실리콘이 노후되어 갈라지고 들뜬 상태',
      },
      {
        path: 'field/window-caulking/window-caulking-field-01.webp',
        width: 1400,
        height: 1401,
        alt: '외부 로프 작업으로 창틀 접합부와 기존 실리콘 상태를 점검하는 모습',
      },
      {
        path: 'hero-window-caulking.jpg',
        width: 1600,
        height: 1200,
        alt: '창틀코킹 및 창틀누수 보수 작업 현장',
      },
      {
        path: 'field/window-caulking/window-caulking-field-03.webp',
        width: 1400,
        height: 1867,
        alt: '창틀과 외벽 콘크리트 접합부 틈새 및 보수 대상 부위',
      },
    ],
  },
  {
    code: 'S02',
    slug: 'rooftop-waterproofing',
    subjectParticle: '가',
    contactProfileId: 'CT02',
    cardImage: {
      path: 'card-rooftop-waterproofing.jpg',
      width: 1200,
      height: 1201,
      alt: '옥상 바닥과 난간벽 방수층 시공 마감 모습',
    },
    ogImage: {
      path: 'hero-rooftop-waterproofing.jpg',
      width: 1600,
      height: 1200,
      alt: '옥상방수 및 옥상 빗물누수 보수 작업 현장',
    },
    beforeAfterCaseIds: ['CASE_04', 'CASE_09'],
    detailImages: [
      {
        path: 'hero-rooftop-waterproofing.jpg',
        width: 1600,
        height: 1200,
        alt: '옥상방수 및 옥상 빗물누수 보수 작업 현장',
      },
      {
        path: 'field/rooftop-waterproofing/rooftop-waterproofing-field-02.webp',
        width: 1400,
        height: 1050,
        alt: '옥상 바닥과 배수구 주변 고압 세척 및 바탕 정리 작업',
      },
      {
        path: 'field/rooftop-waterproofing/rooftop-waterproofing-field-03.webp',
        width: 1400,
        height: 1050,
        alt: '옥상 바닥과 난간벽 접합부 방수 시공 완료 모습',
      },
      {
        path: 'field/rooftop-waterproofing/rooftop-waterproofing-field-01.webp',
        width: 1400,
        height: 1050,
        alt: '옥상 바닥 방수층 시공 마감 상태',
      },
    ],
  },
  {
    code: 'S03',
    slug: 'exterior-wall-waterproofing',
    subjectParticle: '가',
    contactProfileId: 'CT02',
    cardImage: {
      path: 'card-exterior-wall-waterproofing.jpg',
      width: 1200,
      height: 900,
      alt: '건물 외벽 균열 보수 및 외벽방수 시공 현장',
    },
    ogImage: {
      path: 'hero-exterior-wall-waterproofing.jpg',
      width: 1600,
      height: 1200,
      alt: '외벽방수 및 외벽누수 보수 작업 현장',
    },
    beforeAfterCaseIds: [],
    detailImages: [
      {
        path: 'hero-exterior-wall-waterproofing.jpg',
        width: 1600,
        height: 1200,
        alt: '외벽방수 및 외벽누수 보수 작업 현장',
      },
      {
        path: 'field/exterior-wall-waterproofing/exterior-wall-waterproofing-field-02.webp',
        width: 1400,
        height: 1050,
        alt: '외벽 접합부와 틈새 손상 부위를 근접 확인하는 모습',
      },
      {
        path: 'field/exterior-wall-waterproofing/exterior-wall-waterproofing-field-01.webp',
        width: 1400,
        height: 1050,
        alt: '건물 외부에서 외벽 균열 및 마감 상태를 점검하는 모습',
      },
      {
        path: 'field/exterior-wall-waterproofing/exterior-wall-waterproofing-field-03.webp',
        width: 1400,
        height: 1050,
        alt: '외벽 접합부 방수 보수 작업이 마감된 외벽 면',
      },
    ],
  },
  {
    code: 'S04',
    slug: 'building-waterproofing',
    subjectParticle: '가',
    contactProfileId: 'CT02',
    cardImage: {
      path: 'card-building-waterproofing.jpg',
      width: 1200,
      height: 900,
      alt: '빌라 및 상가 건물 외부 종합 방수 시공 모습',
    },
    ogImage: {
      path: 'hero-building-waterproofing.jpg',
      width: 1400,
      height: 1050,
      alt: '건물방수 및 복합 빗물누수 보수 작업 현장',
    },
    beforeAfterCaseIds: [],
    detailImages: [
      {
        path: 'hero-building-waterproofing.jpg',
        width: 1400,
        height: 1050,
        alt: '건물방수 및 복합 빗물누수 보수 작업 현장',
      },
      {
        path: 'field/building-waterproofing/building-waterproofing-field-01.webp',
        width: 1400,
        height: 1050,
        alt: '상가 건물 외부 로프 접근을 통한 창호 및 외벽 접합부 점검 모습',
      },
      {
        path: 'field/building-waterproofing/building-waterproofing-field-02.webp',
        width: 1050,
        height: 1400,
        alt: '다층 건물 외벽과 창호 주변 누수 가능 부위 점검 모습',
      },
      {
        path: 'field/building-waterproofing/building-waterproofing-field-03.webp',
        width: 1400,
        height: 1050,
        alt: '고소작업 장비를 활용한 건물 외부 종합 방수 보수 작업',
      },
    ],
  },
  {
    code: 'S05',
    slug: 'roof-waterproofing',
    subjectParticle: '가',
    contactProfileId: 'CT02',
    cardImage: {
      path: 'card-roof-waterproofing.jpg',
      width: 1200,
      height: 900,
      alt: '주택 및 상가 지붕 접합부 방수 보수 시공 현장',
    },
    ogImage: {
      path: 'hero-roof-waterproofing.jpg',
      width: 1600,
      height: 1200,
      alt: '지붕방수 및 지붕누수 보수 작업 현장',
    },
    beforeAfterCaseIds: ['CASE_02', 'CASE_06'],
    detailImages: [
      {
        path: 'field/roof-waterproofing/roof-waterproofing-field-03.webp',
        width: 1400,
        height: 1050,
        alt: '넓은 공장 금속 지붕 방수 보수 작업 준비 모습',
      },
      {
        path: 'hero-roof-waterproofing.jpg',
        width: 1600,
        height: 1200,
        alt: '지붕방수 및 지붕누수 보수 작업 현장',
      },
      {
        path: 'field/roof-waterproofing/roof-waterproofing-field-01.webp',
        width: 1400,
        height: 1050,
        alt: '지붕 표면에 방수 시트를 시공하는 작업 모습',
      },
      {
        path: 'field/roof-waterproofing/roof-waterproofing-field-02.webp',
        width: 1400,
        height: 1050,
        alt: '경사 지붕 이음부와 마감 표면 방수 보수 작업',
      },
    ],
  },
  {
    code: 'S06',
    slug: 'exterior-painting',
    subjectParticle: '이',
    contactProfileId: 'CT02',
    cardImage: {
      path: 'card-exterior-painting.jpg',
      width: 1200,
      height: 1600,
      alt: '노후 건물 외벽 바탕 정리 및 외벽도색 작업 모습',
    },
    ogImage: {
      path: 'hero-exterior-painting.jpg',
      width: 1600,
      height: 1200,
      alt: '노후 건물 외벽도색 및 외벽 도장 작업 현장',
    },
    beforeAfterCaseIds: ['CASE_01', 'CASE_08'],
    detailImages: [
      {
        path: 'hero-exterior-painting.jpg',
        width: 1600,
        height: 1200,
        alt: '노후 건물 외벽도색 및 외벽 도장 작업 현장',
      },
      {
        path: 'field/exterior-painting/exterior-painting-field-02.webp',
        width: 1400,
        height: 1050,
        alt: '노후 외벽 바탕면 정리 및 도색 준비 작업 모습',
      },
      {
        path: 'field/exterior-painting/exterior-painting-field-03.webp',
        width: 1400,
        height: 1050,
        alt: '건물 외벽 도색 마감이 진행 중인 현장 모습',
      },
      {
        path: 'field/exterior-painting/exterior-painting-field-01.webp',
        width: 1400,
        height: 1050,
        alt: '로프 작업으로 건물 외벽 도장 시공을 진행하는 모습',
      },
    ],
  },
];

/**
 * Merge approved JSON content into SERVICE_TECH_REGISTRY by matching code & slug.
 * Preserves all non-copy technical/media fields and merges details[0..3] text with existing images by index.
 */
export const SERVICES = SERVICE_TECH_REGISTRY.map((tech) => {
  const approved = SERVICE_CONTENT_JSON.services?.[tech.code];
  if (!approved) {
    throw new Error(`[CONTENT ERROR] Missing service content for ${tech.code}`);
  }
  if (approved.slug !== tech.slug) {
    throw new Error(`[CONTENT ERROR] Slug mismatch for ${tech.code}: expected ${tech.slug}, got ${approved.slug}`);
  }
  if (!Array.isArray(approved.details) || approved.details.length !== tech.detailImages.length) {
    throw new Error(`[CONTENT ERROR] ${tech.code} details length mismatch (${approved.details?.length} vs ${tech.detailImages.length})`);
  }

  return {
    ...tech,
    name: approved.name,
    heroKeywords: HERO_KEYWORDS_BY_SERVICE[tech.code] || [],
    titleTag: approved.titleTag,
    shortDesc: approved.shortDesc,
    mobileDesc: approved.mobileDesc,
    heroSubtitle: approved.heroSubtitle,
    metaSummary: approved.metaSummary,
    introHeading: approved.introHeading,
    introParagraphs: approved.introParagraphs,
    prepItems: approved.prepItems,
    details: approved.details.map((d, idx) => ({
      title: d.title,
      desc: d.desc,
      bullets: d.bullets,
      image: tech.detailImages[idx],
    })),
    strengths: approved.strengths,
    targets: approved.targets,
    pricingFactors: approved.pricingFactors,
    processSteps: approved.processSteps,
    faqs: approved.faqs,
    ctaTitle: approved.ctaTitle,
    ctaDesc: approved.ctaDesc,
  };
});

export function getServiceBySlug(slug) {
  return SERVICES.find((s) => s.slug === slug) ?? null;
}
