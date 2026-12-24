import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEFORE_AFTER_CASES } from './media.mjs';
import { SERVICES } from './services.mjs';
import {
  PORTFOLIO_LIST_CONTENT_LASTMOD,
  assertValidIsoDate,
  getKstToday,
  isFutureIsoDate,
  maxIsoDate,
} from './seo-dates.mjs';

const DATA_DIR = dirname(fileURLToPath(import.meta.url));
const PORTFOLIO_DIR = join(DATA_DIR, 'portfolio');

const MEDIA_BY_CASE_ID = new Map(BEFORE_AFTER_CASES.map((c) => [c.id, c]));
const SERVICE_BY_CODE = new Map(SERVICES.map((s) => [s.code, s]));

const loadedCases = [];
const seenSlugs = new Set();

if (existsSync(PORTFOLIO_DIR)) {
  for (const file of readdirSync(PORTFOLIO_DIR).sort()) {
    if (!file.endsWith('.json')) continue;
    const raw = JSON.parse(readFileSync(join(PORTFOLIO_DIR, file), 'utf8'));
    if (!raw.caseId || !raw.serviceId || !raw.slug || !raw.title) {
      throw new Error(`[PORTFOLIO ERROR] Missing required fields in ${file}`);
    }
    if (seenSlugs.has(raw.slug)) {
      throw new Error(`[PORTFOLIO ERROR] Duplicate portfolio slug: ${raw.slug}`);
    }
    seenSlugs.add(raw.slug);

    assertValidIsoDate(raw.publishedAt, `${file}:publishedAt`);
    if (raw.modifiedAt) {
      assertValidIsoDate(raw.modifiedAt, `${file}:modifiedAt`);
    }

    const media = MEDIA_BY_CASE_ID.get(raw.caseId);
    if (!media) {
      throw new Error(`[PORTFOLIO ERROR] Unknown caseId ${raw.caseId} in ${file}`);
    }
    const service = SERVICE_BY_CODE.get(raw.serviceId);
    if (!service) {
      throw new Error(`[PORTFOLIO ERROR] Unknown serviceId ${raw.serviceId} in ${file}`);
    }

    loadedCases.push({
      ...raw,
      modifiedAt: raw.modifiedAt || raw.publishedAt,
      beforeLabel: raw.beforeLabel || '시공 전',
      afterLabel: raw.afterLabel || '시공 후',
      displayOrder: Number(raw.displayOrder ?? 999),
      media,
      service,
    });
  }
}

/**
 * Pure filter & sorter for published, non-future portfolio cases.
 * Latest publishedAt first; displayOrder ascending on ties.
 */
export function selectPublishedPortfolioCases(cases, { referenceDate = getKstToday() } = {}) {
  return cases
    .filter(
      (c) =>
        c.status === 'PUBLISHED' &&
        !isFutureIsoDate(c.publishedAt, referenceDate)
    )
    .sort((a, b) => {
      if (a.publishedAt !== b.publishedAt) {
        return a.publishedAt < b.publishedAt ? 1 : -1;
      }
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.slug.localeCompare(b.slug);
    });
}

export function computePortfolioListLastmod(
  cases,
  { listStructuralLastmod = PORTFOLIO_LIST_CONTENT_LASTMOD } = {}
) {
  return maxIsoDate([
    listStructuralLastmod,
    ...cases.map((c) => c.modifiedAt || c.publishedAt),
  ]);
}

export const ALL_PORTFOLIO_CASES = loadedCases;
export const PUBLISHED_PORTFOLIO_CASES = selectPublishedPortfolioCases(loadedCases);

export const PORTFOLIO_BY_CASE_ID = new Map(
  PUBLISHED_PORTFOLIO_CASES.map((c) => [c.caseId, c])
);

export const PORTFOLIO_LIST_LASTMOD = computePortfolioListLastmod(PUBLISHED_PORTFOLIO_CASES);
