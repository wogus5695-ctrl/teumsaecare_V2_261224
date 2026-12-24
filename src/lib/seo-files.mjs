/**
 * XML Sitemap & robots.txt Generator (Production vs Staging separated)
 * - Staging (!isProductionIndexingEnabled): no fake sitemap files, Disallow-all robots.txt.
 * - Production (isProductionIndexingEnabled): sitemapindex + sub-sitemaps + Allow robots.txt.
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
  if (pagePath === 'index.html' || pagePath === '' || pagePath === '/') {
    return `${origin}/`;
  }
  return `${origin}/${pagePath.replace(/^\/+/, '')}`;
}

export function buildRobotsTxt(buildEnv) {
  if (!buildEnv.isProductionIndexingEnabled || !buildEnv.siteOrigin) {
    return `User-agent: *\nDisallow: /\n`;
  }
  return `User-agent: *\nAllow: /\nSitemap: ${buildEnv.siteOrigin}/sitemap.xml\n`;
}

/**
 * Generates sitemap XML files in memory as Map<filename, xmlString>.
 * Returns empty Map if siteOrigin is not provided.
 */
export function generateSitemaps({ siteOrigin, indexableEntries }) {
  const files = new Map();
  if (!siteOrigin) return { files, totalUniqueLocs: 0, breakdown: {} };

  const seenLocs = new Set();
  const buckets = new Map(); // filename -> string[]
  buckets.set('sitemap-pages.xml', []);

  for (const entry of indexableEntries) {
    const loc = buildAbsoluteUrl(siteOrigin, entry.pagePath);
    if (seenLocs.has(loc)) {
      throw new Error(`[SITEMAP ERROR] Duplicate loc: ${loc}`);
    }
    seenLocs.add(loc);

    if (entry.pageType === 'HOME' || entry.pageType === 'SERVICE_REP') {
      buckets.get('sitemap-pages.xml').push(loc);
    } else {
      const subFile = SITEMAP_FILENAME_BY_SERVICE[entry.serviceId];
      if (!subFile) {
        throw new Error(`[SITEMAP ERROR] Unmapped serviceId: ${entry.serviceId}`);
      }
      if (!buckets.has(subFile)) buckets.set(subFile, []);
      buckets.get(subFile).push(loc);
    }
  }

  const subSitemapNames = [];
  const breakdown = {};
  for (const [filename, locs] of buckets) {
    if (locs.length === 0) continue;
    subSitemapNames.push(filename);
    breakdown[filename] = locs.length;
    const urlNodes = locs.map((loc) => `  <url><loc>${xmlEscape(loc)}</loc></url>`).join('\n');
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `${urlNodes}\n` +
      `</urlset>\n`;
    files.set(filename, xml);
  }

  const indexNodes = subSitemapNames
    .map((name) => `  <sitemap><loc>${xmlEscape(`${siteOrigin}/${name}`)}</loc></sitemap>`)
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
  };
}
