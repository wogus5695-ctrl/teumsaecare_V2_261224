import {
  INITIAL_BASELINE_DATE,
  SITEMAP_STRUCTURAL_LASTMOD,
  assertValidIsoDate,
  resolveSitemapLastmod,
} from '../data/seo-dates.mjs';

/**
 * XML Sitemap & robots.txt Generator (Production vs Staging separated)
 * - Outputs <loc>, <lastmod>, <changefreq>, <priority> on every <url> in sub-sitemaps.
 * - Outputs <loc> and <lastmod> (NO priority/changefreq) on every <sitemap> in sitemapindex.
 * - Maps /portfolio/index.html -> {siteOrigin}/portfolio/ cleanly.
 */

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

/**
 * Generates sitemap XML files in memory as Map<filename, xmlString>.
 * Returns empty Map if siteOrigin is not provided.
 */
export function generateSitemaps({
  siteOrigin,
  indexableEntries,
  structuralLastmods = SITEMAP_STRUCTURAL_LASTMOD,
  referenceDate = null,
}) {
  const files = new Map();
  if (!siteOrigin) return { files, totalUniqueLocs: 0, breakdown: {}, sitemapLastmods: {} };

  const seenLocs = new Set();
  const buckets = new Map(); // filename -> Array<{ loc, lastmod, changefreq, priority }>
  buckets.set('sitemap-pages.xml', []);

  for (const entry of indexableEntries) {
    const loc = buildAbsoluteUrl(siteOrigin, entry.pagePath);
    if (seenLocs.has(loc)) {
      throw new Error(`[SITEMAP ERROR] Duplicate loc: ${loc}`);
    }
    seenLocs.add(loc);

    const { changefreq, priority } = resolveSitemapMeta(entry);
    const lastmod = assertValidIsoDate(entry.lastmod || INITIAL_BASELINE_DATE, `sitemap:${entry.pagePath}`);
    const item = { loc, lastmod, changefreq, priority };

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

  const subSitemapEntries = [];
  const breakdown = {};
  const sitemapLastmods = {};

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

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `${urlNodes}\n` +
      `</urlset>\n`;
    files.set(filename, xml);
  }

  const indexNodes = subSitemapEntries
    .map(
      (s) =>
        `  <sitemap>\n` +
        `    <loc>${xmlEscape(`${siteOrigin}/${s.filename}`)}</loc>\n` +
        `    <lastmod>${xmlEscape(s.lastmod)}</lastmod>\n` +
        `  </sitemap>`
    )
    .join('\n');

  const rootXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${indexNodes}\n` +
    `</sitemapindex>\n`;
  files.set('sitemap.xml', rootXml);

  return {
    files,
    totalUniqueLocs: seenLocs.size,
    breakdown,
    sitemapLastmods,
  };
}
