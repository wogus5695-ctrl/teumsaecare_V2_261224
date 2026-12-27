import { dirname, relative } from 'node:path';
import { SITE_CONFIG } from '../config/site.mjs';

export function homePath() {
  return 'index.html';
}

export function privacyPath() {
  return 'privacy.html';
}

export function servicePath(serviceSlug) {
  return `service-${serviceSlug}.html`;
}

export function portfolioListPath() {
  return 'portfolio/index.html';
}

export function portfolioDetailPath(slug) {
  return `portfolio/${slug}.html`;
}

export function guServicePath(sigugunSlug, serviceSlug) {
  return `areas/${sigugunSlug}/${serviceSlug}.html`;
}

export function dongServicePath(sigugunSlug, serviceSlug, localSlug) {
  return `areas/${sigugunSlug}/${serviceSlug}/${localSlug}.html`;
}

/**
 * Resolves static HTML file path for any region record + serviceSlug.
 * - L2 (DISTRICT / CITY / COUNTY / GENERAL_DISTRICT) -> areas/<region.slug>/<serviceSlug>.html
 * - L3 (LOCAL) -> areas/<parent.slug>/<serviceSlug>/<region.slug>.html
 */
export function regionServicePath(region, serviceSlug, regionById) {
  if (region.regionType === 'LOCAL') {
    const parent = regionById.get(region.parentId);
    if (!parent) {
      throw new Error(`[ROUTE ERROR] Missing parent ${region.parentId} for local ${region.regionId}`);
    }
    return dongServicePath(parent.slug, serviceSlug, region.slug);
  }
  return guServicePath(region.slug, serviceSlug);
}

export function createPathHelpers(currentFilePath) {
  const fromDir = dirname(currentFilePath);
  const url = (targetPath) => {
    const rel = relative(fromDir, targetPath).replaceAll('\\', '/');
    return rel || './';
  };
  const asset = (assetPath) => url(`assets/${assetPath}`);
  return { url, asset };
}

export function resolveCanonicalUrl(pagePath) {
  if (!SITE_CONFIG.siteOrigin) return null;
  const origin = SITE_CONFIG.siteOrigin.replace(/\/+$/, '');
  if (pagePath === 'index.html') return `${origin}/`;
  return `${origin}/${pagePath.replace(/^\/+/, '')}`;
}

export function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
