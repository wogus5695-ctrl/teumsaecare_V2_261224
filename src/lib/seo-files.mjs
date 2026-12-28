import {
  INITIAL_BASELINE_DATE,
  SITEMAP_STRUCTURAL_LASTMOD,
  assertValidIsoDate,
  resolveSitemapLastmod,
} from '../data/seo-dates.mjs';

/**
 * XML Sitemap & robots.txt Generator (Production vs Staging separated)
 * - Root /sitemap.xml emits a single flat <urlset> containing all indexable HTML URLs directly.
 * - Preserves all 8 existing sub-sitemaps (sitemap-pages.xml, 6 service sitemaps, sitemap-portfolio.xml)
 *   for backward compatibility with already-submitted Search Advisor paths.
 * - Outputs <loc>, <lastmod>, <changefreq>, <priority> on every <url> using one shared serializer.
 * - Maps /portfolio/index.html -> {siteOrigin}/portfolio/ cleanly.
 */

const MAX_FLAT_SITEMAP_URLS = 50000;
const MAX_FLAT_SITEMAP_BYTES = 10 * 1024 * 1024; // 10MB uncompressed Naver limit

const SITEMAP_FILENAME_BY_SERVICE = {
  S01: 'sitemap-window-caulking.xml',
  S02: 'sitemap-rooftop.xml',
  S03: 'sitemap-exterior-wall.xml',
  S04: 'sitemap-building.xml',
  S05: 'sitemap-roof.xml',
  S06: 'sitemap-exterior-painting.xml',
};

function xmlEscape(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildAbsoluteUrl(siteOrigin, pagePath) {
  const origin = siteOrigin.replace(/\/+$/, '');
  const clean = String(pagePath || '').replace(/^\/+/, '');
  if (clean === 'index.html' || clean === '') {
    return `${origin}/`;
  }
  if (clean.endsWith('/index.html')) {
    return `${origin}/${clean.slice(0, -'index.html'.length)}`;
  }
  return `${origin}/${clean}`;
}

export function buildRobotsTxt(buildEnv) {
  if (!buildEnv.isProductionIndexingEnabled || !buildEnv.siteOrigin) {
    return `User-agent: *\nDisallow: /\n`;
  }
  return `User-agent: *\nAllow: /\nSitemap: ${buildEnv.siteOrigin}/sitemap.xml\n`;
}

/**
 * Determines changefreq & priority strictly from pageType and administrative regionType
 * (never guessed from URL string length).
 */
export function resolveSitemapMeta({ pageType, regionType = null }) {
  if (pageType === 'HOME') {
    return { changefreq: 'weekly', priority: '1.0' };
  }
  if (pageType === 'SERVICE_REP' || pageType === 'PORTFOLIO_LIST') {
    return { changefreq: 'weekly', priority: '0.9' };
  }
  if (pageType === 'PRIVACY') {
    return { changefreq: 'yearly', priority: '0.3' };
  }
  if (pageType === 'PORTFOLIO_DETAIL') {
    return { changefreq: 'monthly', priority: '0.8' };
  }
  if (pageType === 'REGIONAL') {
    if (regionType === 'LOCAL') {
      return { changefreq: 'monthly', priority: '0.7' };
    }
    // DISTRICT, CITY, COUNTY, GENERAL_DISTRICT (시·군·구)
    return { changefreq: 'monthly', priority: '0.8' };
  }
  return { changefreq: 'monthly', priority: '0.7' };
}

function renderUrlsetXml(items) {
  const urlNodes = items
    .map(
      (i) =>
        `  <url>\n` +
        `    <loc>${xmlEscape(i.loc)}</loc>\n` +
        `    <lastmod>${xmlEscape(i.lastmod)}</lastmod>\n` +
        `    <changefreq>${xmlEscape(i.changefreq)}</changefreq>\n` +
        `    <priority>${xmlEscape(i.priority)}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urlNodes}\n` +
    `</urlset>\n`
  );
}

/**
 * Generates sitemap XML files in memory as Map<filename, xmlString>.
 * - Root sitemap.xml is a flat <urlset> containing all unique indexable HTML URLs.
 * - Existing 8 sub-sitemaps are preserved with identical URL metadata.
 * Returns empty Map if siteOrigin is not provided.
 */
export function generateSitemaps({
  siteOrigin,
  indexableEntries,
  structuralLastmods = SITEMAP_STRUCTURAL_LASTMOD,
  referenceDate = null,
}) {
  const files = new Map();
  if (!siteOrigin) {
    return {
      files,
      totalUniqueLocs: 0,
      rootUrlCount: 0,
      rootSitemapBytes: 0,
      breakdown: {},
      sitemapLastmods: {},
    };
  }

  const seenLocs = new Set();
  const buckets = new Map(); // filename -> Array<{ loc, lastmod, changefreq, priority, _orderRank }>
  buckets.set('sitemap-pages.xml', []);

  const PAGE_TYPE_ORDER = { HOME: 0, SERVICE_REP: 1, PRIVACY: 2 };

  for (const entry of indexableEntries) {
    const loc = buildAbsoluteUrl(siteOrigin, entry.pagePath);
    if (seenLocs.has(loc)) {
      throw new Error(`[SITEMAP ERROR] Duplicate loc: ${loc}`);
    }
    seenLocs.add(loc);

    const { changefreq, priority } = resolveSitemapMeta(entry);
    const lastmod = assertValidIsoDate(entry.lastmod || INITIAL_BASELINE_DATE, `sitemap:${entry.pagePath}`);
    const item = {
      loc,
      lastmod,
      changefreq,
      priority,
      _orderRank: PAGE_TYPE_ORDER[entry.pageType] ?? 10,
    };

    let bucketName;
    if (entry.pageType === 'HOME' || entry.pageType === 'SERVICE_REP' || entry.pageType === 'PRIVACY') {
      bucketName = 'sitemap-pages.xml';
    } else if (entry.pageType === 'PORTFOLIO_LIST' || entry.pageType === 'PORTFOLIO_DETAIL') {
      bucketName = 'sitemap-portfolio.xml';
    } else {
      bucketName = SITEMAP_FILENAME_BY_SERVICE[entry.serviceId];
      if (!bucketName) {
        throw new Error(`[SITEMAP ERROR] Unmapped serviceId: ${entry.serviceId}`);
      }
    }

    if (!buckets.has(bucketName)) buckets.set(bucketName, []);
    buckets.get(bucketName).push(item);
  }

  // Deterministic ordering inside sitemap-pages.xml: HOME -> SERVICE_REP (6) -> PRIVACY (1)
  const pagesBucket = buckets.get('sitemap-pages.xml');
  if (pagesBucket && pagesBucket.length > 1) {
    pagesBucket.sort((a, b) => a._orderRank - b._orderRank);
  }

  const subSitemapEntries = [];
  const breakdown = {};
  const sitemapLastmods = {};
  const flatItems = [];

  // Deterministic ordering: sitemap-pages.xml, S01..S06, sitemap-portfolio.xml
  const orderedNames = [
    'sitemap-pages.xml',
    'sitemap-window-caulking.xml',
    'sitemap-rooftop.xml',
    'sitemap-exterior-wall.xml',
    'sitemap-building.xml',
    'sitemap-roof.xml',
    'sitemap-exterior-painting.xml',
    'sitemap-portfolio.xml',
  ];
  for (const k of buckets.keys()) {
    if (!orderedNames.includes(k)) orderedNames.push(k);
  }

  for (const filename of orderedNames) {
    const items = buckets.get(filename);
    if (!items || items.length === 0) continue;

    const bucketLastmod = resolveSitemapLastmod({
      filename,
      urlLastmods: items.map((i) => i.lastmod),
      structuralLastmods,
      referenceDate,
    });
    subSitemapEntries.push({ filename, lastmod: bucketLastmod });
    breakdown[filename] = items.length;
    sitemapLastmods[filename] = bucketLastmod;

    files.set(filename, renderUrlsetXml(items));
    for (const item of items) {
      flatItems.push(item);
    }
  }

  if (flatItems.length >= MAX_FLAT_SITEMAP_URLS) {
    throw new Error(
      `[SITEMAP LIMIT ERROR] Flat sitemap URL count (${flatItems.length}) reached/exceeded ${MAX_FLAT_SITEMAP_URLS}`
    );
  }

  const rootXml = renderUrlsetXml(flatItems);
  const rootSitemapBytes = Buffer.byteLength(rootXml, 'utf8');
  if (rootSitemapBytes >= MAX_FLAT_SITEMAP_BYTES) {
    throw new Error(
      `[SITEMAP LIMIT ERROR] Flat sitemap uncompressed size (${rootSitemapBytes} bytes) reached/exceeded ${MAX_FLAT_SITEMAP_BYTES} bytes`
    );
  }

  files.set('sitemap.xml', rootXml);

  return {
    files,
    totalUniqueLocs: seenLocs.size,
    rootUrlCount: flatItems.length,
    rootSitemapBytes,
    breakdown,
    sitemapLastmods,
  };
}
