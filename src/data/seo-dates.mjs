/**
 * Permanent Git-tracked SEO lastmod Date Registry (KST YYYY-MM-DD)
 * - Never uses runtime build date or Vercel file mtime.
 * - Simple redeploys or layout tweaks will never alter existing lastmod values.
 * - Update PAGE_LASTMOD_OVERRIDES only when an existing page's core content/media materially changes.
 */

export const INITIAL_BASELINE_DATE = '2026-12-24';

export const PAGE_LASTMOD_OVERRIDES = {
  // Example: 'service-window-caulking.html': '2026-12-28',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(val) {
  return typeof val === 'string' && ISO_DATE_RE.test(val);
}

/**
 * Deterministically resolves YYYY-MM-DD lastmod for any page.
 */
export function resolvePageLastmod({ pagePath, publishedAt = null, modifiedAt = null }) {
  const override = PAGE_LASTMOD_OVERRIDES[pagePath];
  if (isValidIsoDate(override)) return override;
  if (isValidIsoDate(modifiedAt)) return modifiedAt;
  if (isValidIsoDate(publishedAt)) return publishedAt;
  return INITIAL_BASELINE_DATE;
}

/**
 * Returns the latest YYYY-MM-DD date from a list of ISO dates (fallback: INITIAL_BASELINE_DATE).
 */
export function maxIsoDate(dates) {
  let latest = null;
  for (const d of dates) {
    if (!isValidIsoDate(d)) continue;
    if (!latest || d > latest) latest = d;
  }
  return latest || INITIAL_BASELINE_DATE;
}
