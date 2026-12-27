/**
 * Teumsaecare V3 Central Site, Indexing & Deployment Policy
 * - Single source of truth for brand tokens, contact profiles, business entities,
 *   regional exclusion, service indexing policy, and environment separation.
 */

export const SITE_CONFIG = {
  brandName: '틈새케어',
  brandNameEn: 'TEUMSAECARE',
  tagline: '창틀코킹 · 방수 · 외벽도색 전문',
  kakaoConsultUrl: 'https://pf.kakao.com/_xjbFxfX',
  naverSiteVerification: '0030e2960109bdd03808116126120ec18a32afe5',
  designTokens: {
    primary: '#0D9488',
    primaryDark: '#0F766E',
    secondary: '#10B981',
    lightBg: '#F0FDFA',
    surface: '#FFFFFF',
    mutedBg: '#F8FAFC',
    ink: '#0F172A',
    mutedInk: '#475569',
    border: '#E2E8F0',
  },
  businessEntities: {
    primary: {
      roleLabel: '시공·고객상담',
      businessName: '레인픽스',
      representativeName: '최형화',
      businessNumber: '877-09-03230',
      address: '서울 종로구 창의문로5길 7 2층 201호',
    },
    operator: {
      roleLabel: '웹사이트 운영',
      businessName: '올케어서비스',
      representativeName: '김재현',
      businessNumber: '405-15-02677',
      address: '경기도 파주시 동패동 12-2 201호',
    },
  },
  privacyOfficer: {
    name: '최형화',
    title: '대표',
    affiliation: '레인픽스',
    phone: '010-3951-6831',
  },
};

export const CONTACT_PROFILES = {
  CT01: {
    id: 'CT01',
    label: '대표 · 창틀코킹 상담',
    phone: '010-3951-6831',
    phoneHref: 'tel:01039516831',
    kakaoConsultUrl: SITE_CONFIG.kakaoConsultUrl,
  },
  CT02: {
    id: 'CT02',
    label: '방수 · 외벽도색 상담',
    phone: '010-4667-5568',
    phoneHref: 'tel:01046675568',
    kakaoConsultUrl: SITE_CONFIG.kakaoConsultUrl,
  },
};

export function resolveContactProfile(profileId = 'CT01') {
  return profileId === 'CT02' ? CONTACT_PROFILES.CT02 : CONTACT_PROFILES.CT01;
}

/**
 * Service Coverage Exclusion Policy
 * - Listing a parent regionId automatically excludes all descendant regions.
 */
export const EXCLUDED_REGION_IDS = [
  'incheon-ganghwa',
  'incheon-ongjin',
];

/**
 * Explicit allowlist of services whose regional JSON content files are loaded from
 * src/data/content/regional/. Prevents unapproved services (e.g. S04~S06) from activating.
 */
export const ACTIVE_REGIONAL_CONTENT_SERVICES = [
  'S01',
  'S02',
  'S03',
  'S04',
  'S05',
  'S06',
];

/**
 * Services whose regional pages are eligible for search engine indexing & XML sitemaps
 * when production indexing mode is active.
 */
export const INDEXABLE_REGIONAL_SERVICES = [
  'S01',
  'S02',
  'S03',
  'S04',
  'S05',
  'S06',
];

export const HOLD_REGION_IDS = new Set([
  'incheon-yeongjong-muuidong',
  'gyeonggi-hanam-dangjeongdong',
]);

export const INDEXABLE_CONTENT_STATUSES = new Set([
  'DRAFT',
  'APPROVED_SAMPLE',
  'APPROVED_REPLACEMENT',
  'REVIEW_LOCAL',
]);

const FORBIDDEN_ORIGIN_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  'teumsaecare.co.kr',
  'www.teumsaecare.co.kr',
]);

export function parseOfficialSiteOrigin(rawOrigin) {
  if (!rawOrigin || typeof rawOrigin !== 'string') return null;
  const trimmed = rawOrigin.trim().replace(/\/+$/, '');
  if (!trimmed.startsWith('https://')) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      FORBIDDEN_ORIGIN_HOSTS.has(host) ||
      host.endsWith('.vercel.app') ||
      host.includes('preview')
    ) {
      return null;
    }
    return `https://${host}`;
  } catch {
    return null;
  }
}

/**
 * Resolves staging vs production SEO build environment from process.env (or injected test env).
 * Production indexing activates ONLY when:
 *   1. ENABLE_INDEXING === 'true'
 *   2. SITE_ORIGIN is a valid official HTTPS domain (not localhost, vercel.app, or legacy V2 domain)
 *   3. VERCEL_ENV !== 'preview'
 */
export function resolveBuildEnv(env = process.env) {
  const siteOrigin = parseOfficialSiteOrigin(env.SITE_ORIGIN);
  const enableIndexingFlag = String(env.ENABLE_INDEXING || '').toLowerCase() === 'true';
  const isVercelPreview = String(env.VERCEL_ENV || '').toLowerCase() === 'preview';
  const isProductionIndexingEnabled = enableIndexingFlag && Boolean(siteOrigin) && !isVercelPreview;

  return {
    siteOrigin: isProductionIndexingEnabled ? siteOrigin : null,
    enableIndexingFlag,
    isVercelPreview,
    isProductionIndexingEnabled,
    naverSiteVerification: isProductionIndexingEnabled
      ? String(env.NAVER_SITE_VERIFICATION || '').trim() || null
      : null,
    googleSiteVerification: isProductionIndexingEnabled
      ? String(env.GOOGLE_SITE_VERIFICATION || '').trim() || null
      : null,
  };
}

/**
 * Central page-level indexability policy (for production indexing mode).
 */
export function isIndexablePage({
  pageType,
  serviceId = null,
  regionId = null,
  contentStatus = null,
  hasRegionalContent = false,
}) {
  if (
    pageType === 'HOME' ||
    pageType === 'SERVICE_REP' ||
    pageType === 'PORTFOLIO_LIST' ||
    pageType === 'PORTFOLIO_DETAIL' ||
    pageType === 'PRIVACY'
  ) {
    return true;
  }
  if (pageType === 'REGIONAL') {
    if (!serviceId || !INDEXABLE_REGIONAL_SERVICES.includes(serviceId)) return false;
    if (!regionId || HOLD_REGION_IDS.has(regionId)) return false;
    if (!hasRegionalContent) return false;
    if (!contentStatus || !INDEXABLE_CONTENT_STATUSES.has(contentStatus)) return false;
    return true;
  }
  return false;
}

/**
 * Resolves the single <meta name="robots"> directive for a page.
 * - Staging / Preview / Unconfirmed domain: 'noindex,nofollow' on all pages
 * - Production indexable page: 'index,follow'
 * - Production non-indexable page: 'noindex,follow'
 */
export function resolveRobotsMeta(pagePolicyInput, buildEnv) {
  if (!buildEnv.isProductionIndexingEnabled) {
    return 'noindex,nofollow';
  }
  return isIndexablePage(pagePolicyInput) ? 'index,follow' : 'noindex,follow';
}
