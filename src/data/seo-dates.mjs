/**
 * Permanent Git-tracked SEO lastmod Date Registry (KST Asia/Seoul, YYYY-MM-DD)
 *
 * [운영 원칙]
 * - 빌드 시각(new Date()), Vercel 배포 시각, 파일 mtime에 절대 의존하지 않는다.
 * - 단순 GitHub Push, Vercel Redeploy, CSS/레이아웃/반응형/줄바꿈/오탈자 교정,
 *   JS/이미지 최적화, Footer 디자인 변경, RSS/사이트맵 기능 추가만으로는 기존 lastmod를 변경하지 않는다.
 * - 신규 페이지 최초 공개, 핵심 본문 원고 변경, 실제 시공사례 추가/보강, 현장 사진 추가,
 *   시공 방식/핵심 안내 변경 등 실질적 콘텐츠 변경 시에만 해당 대상의 날짜를 갱신한다.
 * - 임의 과거 날짜 생성, 미래 날짜 선등록, 전체 페이지 일괄 날짜 갱신을 금지한다.
 */

export const INITIAL_BASELINE_DATE = '2026-12-24';

/**
 * 개인정보 처리방침(/privacy.html) 최초 공개일 (KST YYYY-MM-DD, Git 영구 관리)
 */
export const PRIVACY_PUBLISHED_DATE = '2026-12-27';

/**
 * 개별 URL의 실제 콘텐츠 수정일 기록 (key: dist 기준 상대 경로, value: YYYY-MM-DD)
 * 예: 'service-window-caulking.html': '2026-12-28'
 */
export const PAGE_LASTMOD_OVERRIDES = {};

/**
 * 특정 서비스의 공통 콘텐츠가 실질적으로 변경된 경우의 변경일 기록
 * 해당 서비스의 대표 페이지 및 지역 페이지에 공통 반영된다.
 * 예: S01: '2026-12-30'
 */
export const SERVICE_CONTENT_LASTMOD = {};

/**
 * 시공사례 목록 페이지(/portfolio/) 자체의 콘텐츠/구성 변경일 기록
 * (시공사례 삭제·비공개 전환 또는 목록 소개 변경 시 갱신)
 */
export const PORTFOLIO_LIST_CONTENT_LASTMOD = INITIAL_BASELINE_DATE;

/**
 * 하위 사이트맵 파일별 구조적 변경일 기록
 * (URL 삭제, 비공개 전환, URL 변경, 메타데이터 구조 변경 시 갱신)
 */
export const SITEMAP_STRUCTURAL_LASTMOD = {
  'sitemap-pages.xml': INITIAL_BASELINE_DATE,
  'sitemap-window-caulking.xml': INITIAL_BASELINE_DATE,
  'sitemap-rooftop.xml': INITIAL_BASELINE_DATE,
  'sitemap-exterior-wall.xml': INITIAL_BASELINE_DATE,
  'sitemap-building.xml': INITIAL_BASELINE_DATE,
  'sitemap-roof.xml': INITIAL_BASELINE_DATE,
  'sitemap-exterior-painting.xml': INITIAL_BASELINE_DATE,
  'sitemap-portfolio.xml': INITIAL_BASELINE_DATE,
};

/**
 * 시공사례 RSS 피드(rss.xml) 자체의 구조적 변경일 기록
 * (항목 삭제·비공개 전환 시 lastBuildDate가 과거로 되돌아가지 않도록 관리)
 */
export const RSS_FEED_STRUCTURAL_LASTMOD = INITIAL_BASELINE_DATE;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const RFC822_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RFC822_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Returns true only for real calendar YYYY-MM-DD strings.
 */
export function isValidIsoDate(val) {
  if (typeof val !== 'string') return false;
  const m = ISO_DATE_RE.exec(val);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Throws if a provided non-empty date string is malformed.
 */
export function assertValidIsoDate(val, label = 'date') {
  if (!isValidIsoDate(val)) {
    throw new Error(`[SEO DATE ERROR] Invalid ISO date for ${label}: ${String(val)}`);
  }
  return val;
}

/**
 * Current calendar date in KST (Asia/Seoul) — used ONLY for future-date validation,
 * never used as a fallback or auto-stamped lastmod value.
 */
export function getKstToday(now = new Date()) {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const dt = new Date(kstMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isFutureIsoDate(isoDate, referenceDate = getKstToday()) {
  assertValidIsoDate(isoDate, 'isoDate');
  assertValidIsoDate(referenceDate, 'referenceDate');
  return isoDate > referenceDate;
}

/**
 * Returns the latest valid YYYY-MM-DD date from a list of ISO dates.
 */
export function maxIsoDate(dates, fallback = INITIAL_BASELINE_DATE) {
  let latest = null;
  for (const d of dates) {
    if (d === null || d === undefined || d === '') continue;
    assertValidIsoDate(d, 'maxIsoDate item');
    if (!latest || d > latest) latest = d;
  }
  return latest || fallback;
}

/**
 * Deterministically resolves YYYY-MM-DD lastmod for any page.
 * Strictly requires an options object with non-empty `pagePath` (prevents positional-arg bugs).
 * Selects the latest valid date among page override, service common change date,
 * publishedAt, and modifiedAt so older overrides never roll a newer change backwards.
 */
export function resolvePageLastmod(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw new TypeError(
      '[SEO DATE ERROR] resolvePageLastmod requires an options object: { pagePath, serviceId?, publishedAt?, modifiedAt? }'
    );
  }

  const {
    pagePath,
    serviceId = null,
    publishedAt = null,
    modifiedAt = null,
    pageOverrides = PAGE_LASTMOD_OVERRIDES,
    serviceLastmods = SERVICE_CONTENT_LASTMOD,
    referenceDate = null,
  } = params;

  if (typeof pagePath !== 'string' || !pagePath.trim()) {
    throw new TypeError('[SEO DATE ERROR] resolvePageLastmod requires a non-empty string pagePath');
  }

  const candidates = [];
  const addCandidate = (val, label) => {
    if (val === null || val === undefined || val === '') return;
    assertValidIsoDate(val, `${label} (${pagePath})`);
    if (referenceDate && isFutureIsoDate(val, referenceDate)) {
      throw new Error(
        `[SEO DATE ERROR] Future date ${val} is not allowed for ${label} (${pagePath}) relative to ${referenceDate}`
      );
    }
    candidates.push(val);
  };

  if (pageOverrides && pageOverrides[pagePath] !== undefined) {
    addCandidate(pageOverrides[pagePath], 'pageOverride');
  }
  if (serviceId && serviceLastmods && serviceLastmods[serviceId] !== undefined) {
    addCandidate(serviceLastmods[serviceId], `serviceLastmod:${serviceId}`);
  }
  addCandidate(publishedAt, 'publishedAt');
  addCandidate(modifiedAt, 'modifiedAt');

  if (candidates.length === 0) {
    return INITIAL_BASELINE_DATE;
  }
  return maxIsoDate(candidates);
}

/**
 * Resolves the effective lastmod for a sub-sitemap XML file by taking the latest of:
 * - All included URLs' effective lastmod values
 * - The sitemap's recorded structural modification date (covers URL deletions / status flips)
 */
export function resolveSitemapLastmod({
  filename,
  urlLastmods = [],
  structuralLastmods = SITEMAP_STRUCTURAL_LASTMOD,
  referenceDate = null,
}) {
  if (typeof filename !== 'string' || !filename.trim()) {
    throw new TypeError('[SEO DATE ERROR] resolveSitemapLastmod requires a filename');
  }
  const structural = structuralLastmods?.[filename] || null;
  const all = [...urlLastmods];
  if (structural) all.push(structural);
  const latest = maxIsoDate(all, INITIAL_BASELINE_DATE);
  if (referenceDate && isFutureIsoDate(latest, referenceDate)) {
    throw new Error(
      `[SEO DATE ERROR] Future sitemap lastmod ${latest} for ${filename} relative to ${referenceDate}`
    );
  }
  return latest;
}

/**
 * Deterministically converts a KST YYYY-MM-DD date into RFC 822 format (+0900) for RSS 2.0.
 * Uses consistent 09:00:00 +0900 when only a calendar date is tracked (never invents random times).
 */
export function isoDateToRfc822Kst(isoDate) {
  assertValidIsoDate(isoDate, 'RSS date');
  const [, ys, ms, ds] = ISO_DATE_RE.exec(isoDate);
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const dow = RFC822_DAYS[utc.getUTCDay()];
  const mon = RFC822_MONTHS[m - 1];
  const dd = String(d).padStart(2, '0');
  return `${dow}, ${dd} ${mon} ${y} 09:00:00 +0900`;
}
