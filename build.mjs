import {
  mkdirSync,
  writeFileSync,
  copyFileSync,
  existsSync,
  readdirSync,
  statSync,
  unlinkSync,
  rmdirSync,
} from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveContactProfile, resolveBuildEnv } from './src/config/site.mjs';
import { SERVICES, REGIONAL_IMPORT_STATS } from './src/data/services.mjs';
import {
  ALL_REGIONS,
  REGION_BY_ID,
  ACTIVE_REGION_COUNTS,
  EXCLUDED_REGION_SET,
} from './src/data/areas.mjs';
import { PUBLISHED_PORTFOLIO_CASES, PORTFOLIO_LIST_LASTMOD } from './src/data/portfolio.mjs';
import { PRIVACY_PUBLISHED_DATE, resolvePageLastmod } from './src/data/seo-dates.mjs';
import {
  homePath,
  privacyPath,
  servicePath,
  regionServicePath,
  portfolioListPath,
  portfolioDetailPath,
} from './src/lib/routes.mjs';
import { buildRobotsTxt, generateSitemaps } from './src/lib/seo-files.mjs';
import { generatePortfolioRss } from './src/lib/rss.mjs';
import { renderHomePage } from './src/templates/home.mjs';
import { renderPrivacyPage } from './src/templates/privacy.mjs';
import { renderServicePage } from './src/templates/service-page.mjs';
import { renderPortfolioListPage } from './src/templates/portfolio-list.mjs';
import { renderPortfolioDetailPage } from './src/templates/portfolio-detail.mjs';

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const DIST_DIR = join(ROOT_DIR, 'dist');
process.chdir(ROOT_DIR);

const startTime = performance.now();
const buildEnv = resolveBuildEnv(process.env);

// 1. Pre-register all expected HTML routes & detect duplicate URLs
const validHtmlPaths = new Set();
const addExpectedPath = (p) => {
  const norm = p.replaceAll('\\', '/');
  if (validHtmlPaths.has(norm)) {
    throw new Error(`[DUPLICATE URL] ${norm}`);
  }
  validHtmlPaths.add(norm);
  return norm;
};

addExpectedPath(homePath());
addExpectedPath(privacyPath());
addExpectedPath(portfolioListPath());
for (const pf of PUBLISHED_PORTFOLIO_CASES) {
  addExpectedPath(portfolioDetailPath(pf.slug));
}
for (const service of SERVICES) {
  addExpectedPath(servicePath(service.slug));
  for (const region of ALL_REGIONS) {
    addExpectedPath(regionServicePath(region, service.slug, REGION_BY_ID));
  }
}

// 2. Copy explicitly approved public assets into dist/ (style.css + assets/**)
mkdirSync(DIST_DIR, { recursive: true });
const validPublicFiles = new Set();

function copyPublicFile(srcRel, dstRel = srcRel) {
  const srcFull = join(ROOT_DIR, srcRel);
  const dstFull = join(DIST_DIR, dstRel);
  mkdirSync(dirname(dstFull), { recursive: true });
  copyFileSync(srcFull, dstFull);
  const norm = dstRel.replaceAll('\\', '/');
  validPublicFiles.add(norm);
  return statSync(dstFull).size;
}

const validAssetPaths = new Set(['style.css']);
let assetTotalBytes = copyPublicFile('style.css');
let assetFileCount = 1;

function copyAssetsDir(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      copyAssetsDir(p);
    } else {
      const rel = relative(ROOT_DIR, p).replaceAll('\\', '/');
      validAssetPaths.add(rel);
      assetTotalBytes += copyPublicFile(rel);
      assetFileCount++;
    }
  }
}
copyAssetsDir(join(ROOT_DIR, 'assets'));

// Serve existing favicon.ico at root path (/favicon.ico) for search crawler compatibility
const rootFaviconSrc = 'assets/favicon.ico';
if (!existsSync(join(ROOT_DIR, rootFaviconSrc))) {
  throw new Error(`[FAVICON ERROR] Missing source favicon: ${rootFaviconSrc}`);
}
validAssetPaths.add('favicon.ico');
assetTotalBytes += copyPublicFile(rootFaviconSrc, 'favicon.ico');
assetFileCount++;

const BROKEN_PARTICLE_PATTERNS = [
  /옥상방수을/,
  /외벽방수을/,
  /건물방수을/,
  /지붕방수을/,
  /창틀코킹를/,
  /외벽도색를/,
  /방수을\b/,
  /창틀코킹는/,
  /외벽도색는/,
  /옥상방수은/,
  /외벽방수은/,
  /건물방수은/,
  /지붕방수은/,
];

const DUPLICATE_KEYWORD_PATTERNS = [
  /(창틀코킹|옥상방수|외벽방수|건물방수|지붕방수|외벽도색)\s+\1/,
  /(서울|인천|경기)\s+\1/,
  /([가-힣]{2,6}(?:시|군|구|동|읍|면|가))\s+\1(?=\s|$|,)/,
];

const FORBIDDEN_POLICY_PATTERNS = [
  /필요한 부분만 보수/,
  /무료 방문견적/,
  /당일 시공 보장/,
  /A\/S 보장/,
];

const createdDirs = new Set();
function ensureDistDir(relDir) {
  if (!relDir || relDir === '.' || createdDirs.has(relDir)) return;
  mkdirSync(join(DIST_DIR, relDir), { recursive: true });
  createdDirs.add(relDir);
}

const outgoingLinks = new Map();

let totalHtmlCount = 0;
let totalHtmlBytes = 0;
let totalBrokenLinks = 0;
let totalImageErrors = 0;
let totalH1Errors = 0;
let totalAltErrors = 0;
let totalTokenErrors = 0;
let totalParticleErrors = 0;
let totalPhoneErrors = 0;
let totalContaminationErrors = 0;
let totalStructuredDataErrors = 0;
let totalOgErrors = 0;
let totalDuplicateKeywordErrors = 0;
const introHeadingUpgradeStats = {
  UPGRADED: 0,
  ALREADY_CORE: 0,
  PRESERVED_EXCEPTION: 0,
};
const itemListCountsByType = {
  HOME: 0,
  SERVICE_REP: 0,
  REGIONAL_SIGUGUN: 0,
  REGIONAL_LOCAL: 0,
  PORTFOLIO_LIST: 0,
  PORTFOLIO_DETAIL: 0,
  SKIPPED_NOINDEX: 0,
};
let breadcrumbCount = 0;

function absUrlToDistHtmlPath(absUrl, origin) {
  if (!absUrl || !absUrl.startsWith(`${origin}/`)) return null;
  const rel = absUrl.slice(origin.length + 1);
  if (rel === '') return 'index.html';
  if (rel.endsWith('/')) return `${rel}index.html`;
  return rel;
}

function absAssetToDistPath(absUrl, origin) {
  if (!absUrl || !absUrl.startsWith(`${origin}/assets/`)) return null;
  return absUrl.slice(origin.length + 1);
}

function validateAndWrite({
  pagePath,
  html,
  expectedTel,
  region = null,
  isSubpage = false,
  pageType = 'HOME',
  indexableInProd = true,
}) {
  const dir = dirname(pagePath);
  ensureDistDir(dir);
  const outFull = join(DIST_DIR, pagePath);
  writeFileSync(outFull, html, 'utf8');
  validPublicFiles.add(pagePath);

  totalHtmlCount++;
  totalHtmlBytes += Buffer.byteLength(html, 'utf8');

  const h1Count = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1Count !== 1) {
    totalH1Errors++;
    throw new Error(`[H1 ERROR] ${pagePath}: found ${h1Count}`);
  }

  if (/<img(?![^>]*\balt="[^"]+")/i.test(html)) {
    totalAltErrors++;
    throw new Error(`[ALT ERROR] ${pagePath}: missing alt`);
  }

  const robotsMatches = html.match(/<meta name="robots" content="([^"]+)">/g) || [];
  if (robotsMatches.length !== 1) {
    throw new Error(`[ROBOTS ERROR] ${pagePath}: expected 1 robots meta, found ${robotsMatches.length}`);
  }
  if (!buildEnv.isProductionIndexingEnabled) {
    if (!html.includes('content="noindex,nofollow"')) {
      throw new Error(`[ROBOTS ERROR] ${pagePath}: staging mode must emit noindex,nofollow`);
    }
    if (html.includes('<link rel="canonical"')) {
      throw new Error(`[CANONICAL ERROR] ${pagePath}: staging mode must not emit canonical`);
    }
  } else {
    if (!html.includes(`<link rel="canonical" href="${buildEnv.siteOrigin}/`)) {
      throw new Error(`[CANONICAL ERROR] ${pagePath}: production mode missing official Self Canonical`);
    }
    if (!html.includes(`type="application/rss+xml"`)) {
      throw new Error(`[RSS LINK ERROR] ${pagePath}: production mode missing RSS autodiscovery link`);
    }

    // Validate OG image tags
    const ogImgMatch = html.match(/<meta property="og:image" content="([^"]+)">/);
    const ogAltMatch = html.match(/<meta property="og:image:alt" content="([^"]+)">/);
    const twImgMatch = html.match(/<meta name="twitter:image" content="([^"]+)">/);
    if (!ogImgMatch || !ogAltMatch || !twImgMatch) {
      totalOgErrors++;
      throw new Error(`[OG ERROR] ${pagePath}: missing og:image / og:image:alt / twitter:image`);
    }
    const ogAssetRel = absAssetToDistPath(ogImgMatch[1], buildEnv.siteOrigin);
    if (!ogAssetRel || !validAssetPaths.has(ogAssetRel)) {
      totalOgErrors++;
      throw new Error(`[OG ERROR] ${pagePath}: invalid og:image asset ${ogImgMatch[1]}`);
    }

    // Validate Naver site verification meta tag (1 on HOME, 0 on subpages)
    const naverMatches = html.match(/<meta name="naver-site-verification"[^>]*>/g) || [];
    if (pageType === 'HOME' && naverMatches.length !== 1) {
      throw new Error(`[NAVER VERIFY ERROR] HOME must have 1 naver-site-verification tag, found ${naverMatches.length}`);
    }
    if (pageType !== 'HOME' && naverMatches.length !== 0) {
      throw new Error(`[NAVER VERIFY ERROR] ${pagePath} must not emit naver-site-verification tag`);
    }

    // Validate JSON-LD structured data blocks
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g)];
    let itemListInPage = 0;
    let breadcrumbInPage = 0;
    const selfCanonical = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1] || '';

    for (const m of ldMatches) {
      let parsed;
      try {
        parsed = JSON.parse(m[1]);
      } catch (err) {
        totalStructuredDataErrors++;
        throw new Error(`[JSON-LD PARSE ERROR] ${pagePath}: ${err.message}`);
      }
      if (parsed['@type'] === 'ItemList') {
        itemListInPage++;
        if (!indexableInProd) {
          totalStructuredDataErrors++;
          throw new Error(`[JSON-LD ERROR] ${pagePath}: ItemList must not be emitted on noindex page`);
        }
        const els = parsed.itemListElement || [];
        const seenU = new Set();
        const seenI = new Set();
        els.forEach((el, idx) => {
          if (el.position !== idx + 1 || !el.name || !el.url || !el.image) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: invalid ItemList item at ${idx + 1}`);
          }
          if (el.url === selfCanonical) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: ItemList contains self URL`);
          }
          if (seenU.has(el.url) || seenI.has(el.image)) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: duplicate url/image in ItemList`);
          }
          seenU.add(el.url);
          seenI.add(el.image);
          const targetHtml = absUrlToDistHtmlPath(el.url, buildEnv.siteOrigin);
          const targetAsset = absAssetToDistPath(el.image, buildEnv.siteOrigin);
          if (!targetHtml || !validHtmlPaths.has(targetHtml)) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: ItemList url target missing (${el.url})`);
          }
          if (!targetAsset || !validAssetPaths.has(targetAsset)) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: ItemList image asset missing (${el.image})`);
          }
        });
      } else if (parsed['@type'] === 'BreadcrumbList') {
        breadcrumbInPage++;
        const els = parsed.itemListElement || [];
        els.forEach((el, idx) => {
          if (el.position !== idx + 1 || !el.name || !el.item) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: invalid BreadcrumbList item at ${idx + 1}`);
          }
          const targetHtml = absUrlToDistHtmlPath(el.item, buildEnv.siteOrigin);
          if (!targetHtml || !validHtmlPaths.has(targetHtml)) {
            totalStructuredDataErrors++;
            throw new Error(`[JSON-LD ERROR] ${pagePath}: BreadcrumbList target missing (${el.item})`);
          }
        });
      }
    }

    if (itemListInPage > 1 || breadcrumbInPage > 1) {
      totalStructuredDataErrors++;
      throw new Error(`[JSON-LD ERROR] ${pagePath}: duplicate ItemList/BreadcrumbList`);
    }
    if (itemListInPage === 1) {
      if (pageType === 'REGIONAL') {
        if (region?.regionType === 'LOCAL') itemListCountsByType.REGIONAL_LOCAL++;
        else itemListCountsByType.REGIONAL_SIGUGUN++;
      } else if (itemListCountsByType[pageType] !== undefined) {
        itemListCountsByType[pageType]++;
      }
    } else if (!indexableInProd) {
      itemListCountsByType.SKIPPED_NOINDEX++;
    }
    if (breadcrumbInPage === 1) breadcrumbCount++;
  }

  if (!html.includes(`href="${expectedTel}"`)) {
    totalPhoneErrors++;
    throw new Error(`[PHONE ERROR] ${pagePath}: missing ${expectedTel}`);
  }
  if (!html.includes('https://pf.kakao.com/_xjbFxfX')) {
    totalPhoneErrors++;
    throw new Error(`[KAKAO ERROR] ${pagePath}: missing Kakao URL`);
  }

  if (/\{(지역|전체지역|서비스|키워드)\}/.test(html)) {
    totalTokenErrors++;
    throw new Error(`[TOKEN ERROR] ${pagePath}: unsubstituted token`);
  }

  for (const pat of BROKEN_PARTICLE_PATTERNS) {
    if (pat.test(html)) {
      totalParticleErrors++;
      throw new Error(`[GRAMMAR ERROR] ${pagePath}: ${pat}`);
    }
  }

  for (const m of html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/g)) {
    const headingText = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    for (const pat of DUPLICATE_KEYWORD_PATTERNS) {
      if (pat.test(headingText)) {
        totalDuplicateKeywordErrors++;
        throw new Error(`[DUPLICATE KEYWORD ERROR] ${pagePath}: "${headingText}" matched ${pat}`);
      }
    }
  }

  for (const pat of FORBIDDEN_POLICY_PATTERNS) {
    if (pat.test(html)) {
      throw new Error(`[POLICY ERROR] ${pagePath}: ${pat}`);
    }
  }

  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  if (titleMatch && (titleMatch[1].match(/틈새케어/g)?.length ?? 0) > 1) {
    throw new Error(`[TITLE ERROR] ${pagePath}: duplicate brand in "${titleMatch[1]}"`);
  }

  if (isSubpage && !html.includes('data-ba-select="8"')) {
    throw new Error(`[BA ERROR] ${pagePath}: missing 9-case Before & After`);
  }

  if (region && region.code5 !== '11320') {
    const beforeCoverage = html.split('id="coverage"')[0] || html;
    if (beforeCoverage.includes('도봉구') || beforeCoverage.includes('방학동')) {
      totalContaminationErrors++;
      throw new Error(`[CONTAMINATION ERROR] ${pagePath}: unexpected 도봉구/방학동 in main body`);
    }
  }

  const targets = [];
  for (const [, attr, ref] of html.matchAll(/\b(href|src)="([^"]+)"/g)) {
    if (/^(tel:|https?:|mailto:|#)/.test(ref)) continue;
    const cleanRef = ref.split('#')[0].split('?')[0];
    if (!cleanRef) continue;
    const isDirRef = cleanRef === '.' || cleanRef === './' || cleanRef.endsWith('/');
    let resolved = normalize(join(dir, cleanRef)).replaceAll('\\', '/');
    if (isDirRef) {
      resolved = resolved === '.' ? 'index.html' : `${resolved.replace(/\/$/, '')}/index.html`;
    }
    if (attr === 'src') {
      if (!validAssetPaths.has(resolved)) {
        totalImageErrors++;
        throw new Error(`[IMAGE ERROR] ${pagePath} -> ${ref} (${resolved})`);
      }
    } else if (resolved.endsWith('.html')) {
      if (!validHtmlPaths.has(resolved)) {
        totalBrokenLinks++;
        throw new Error(`[BROKEN LINK] ${pagePath} -> ${ref} (${resolved})`);
      }
      targets.push(resolved);
    } else {
      if (!validAssetPaths.has(resolved)) {
        totalBrokenLinks++;
        throw new Error(`[BROKEN ASSET HREF] ${pagePath} -> ${ref} (${resolved})`);
      }
    }
  }
  outgoingLinks.set(pagePath, targets);
}

// 3. Stream-generate all pages into dist/ & track production indexability
const pageMasterRows = [];
const regionalContentInput = [];
const holdReviewRows = [];
const contentStatusCounts = {};
const statusByService = {};
const prodIndexableEntries = [];
let prodNonIndexableCount = 0;

// 3A. Main Homepage
validateAndWrite({
  pagePath: homePath(),
  html: renderHomePage({ buildEnv }),
  expectedTel: resolveContactProfile('CT01').phoneHref,
  isSubpage: false,
  pageType: 'HOME',
  indexableInProd: true,
});
prodIndexableEntries.push({
  pagePath: homePath(),
  pageType: 'HOME',
  serviceId: null,
  regionType: null,
  lastmod: resolvePageLastmod({ pagePath: homePath() }),
});

// 3A-1. Privacy Policy Page (/privacy.html)
validateAndWrite({
  pagePath: privacyPath(),
  html: renderPrivacyPage({ buildEnv }),
  expectedTel: resolveContactProfile('CT01').phoneHref,
  isSubpage: false,
  pageType: 'PRIVACY',
  indexableInProd: true,
});
prodIndexableEntries.push({
  pagePath: privacyPath(),
  pageType: 'PRIVACY',
  serviceId: null,
  regionType: null,
  lastmod: resolvePageLastmod({
    pagePath: privacyPath(),
    publishedAt: PRIVACY_PUBLISHED_DATE,
  }),
});

// 3A-2. Portfolio List & Published Detail Pages
const pfListPath = portfolioListPath();
validateAndWrite({
  pagePath: pfListPath,
  html: renderPortfolioListPage({ buildEnv }),
  expectedTel: resolveContactProfile('CT01').phoneHref,
  isSubpage: false,
  pageType: 'PORTFOLIO_LIST',
  indexableInProd: true,
});
prodIndexableEntries.push({
  pagePath: pfListPath,
  pageType: 'PORTFOLIO_LIST',
  serviceId: null,
  regionType: null,
  lastmod: resolvePageLastmod({
    pagePath: pfListPath,
    modifiedAt: PORTFOLIO_LIST_LASTMOD,
  }),
});

for (const item of PUBLISHED_PORTFOLIO_CASES) {
  const detailPath = portfolioDetailPath(item.slug);
  const expectedTel = resolveContactProfile(item.service.contactProfileId).phoneHref;
  validateAndWrite({
    pagePath: detailPath,
    html: renderPortfolioDetailPage({ item, buildEnv }),
    expectedTel,
    isSubpage: false,
    pageType: 'PORTFOLIO_DETAIL',
    indexableInProd: true,
  });
  prodIndexableEntries.push({
    pagePath: detailPath,
    pageType: 'PORTFOLIO_DETAIL',
    serviceId: item.serviceId,
    regionType: null,
    lastmod: resolvePageLastmod({
      pagePath: detailPath,
      publishedAt: item.publishedAt,
      modifiedAt: item.modifiedAt,
    }),
  });
}

// 3B. Service Representative + All Regional Pages
for (const service of SERVICES) {
  const expectedTel = resolveContactProfile(service.contactProfileId).phoneHref;

  const rep = renderServicePage({ service, region: null, buildEnv });
  validateAndWrite({
    pagePath: rep.pagePath,
    html: rep.html,
    expectedTel,
    isSubpage: true,
    pageType: 'SERVICE_REP',
    indexableInProd: true,
  });
  pageMasterRows.push(rep.meta);
  contentStatusCounts[rep.meta.contentStatus] = (contentStatusCounts[rep.meta.contentStatus] || 0) + 1;
  prodIndexableEntries.push({
    pagePath: rep.pagePath,
    pageType: 'SERVICE_REP',
    serviceId: service.code,
    regionType: null,
    lastmod: resolvePageLastmod({
      pagePath: rep.pagePath,
      serviceId: service.code,
    }),
  });

  for (const region of ALL_REGIONS) {
    const res = renderServicePage({ service, region, buildEnv });
    validateAndWrite({
      pagePath: res.pagePath,
      html: res.html,
      expectedTel,
      region,
      isSubpage: true,
      pageType: 'REGIONAL',
      indexableInProd: res.indexableInProd,
    });
    pageMasterRows.push(res.meta);
    if (res.meta.introUpgradeStatus && introHeadingUpgradeStats[res.meta.introUpgradeStatus] !== undefined) {
      introHeadingUpgradeStats[res.meta.introUpgradeStatus]++;
    }
    contentStatusCounts[res.meta.contentStatus] = (contentStatusCounts[res.meta.contentStatus] || 0) + 1;
    if (!statusByService[service.code]) statusByService[service.code] = {};
    statusByService[service.code][res.meta.contentStatus] =
      (statusByService[service.code][res.meta.contentStatus] || 0) + 1;
    if (/HOLD|REVIEW/.test(res.meta.contentStatus)) {
      holdReviewRows.push(res.meta);
    }
    if (res.indexableInProd) {
      prodIndexableEntries.push({
        pagePath: res.pagePath,
        pageType: 'REGIONAL',
        serviceId: service.code,
        regionType: region.regionType,
        lastmod: resolvePageLastmod({
          pagePath: res.pagePath,
          serviceId: service.code,
        }),
      });
    } else {
      prodNonIndexableCount++;
    }
    regionalContentInput.push({
      regionId: res.meta.regionId,
      serviceId: res.meta.serviceId,
      fullRegionName: res.meta.fullRegionName,
      targetKeyword: res.meta.targetKeyword,
      urlPath: res.meta.urlPath,
      introHeading: res.meta.introHeading,
      introParagraphs: res.meta.introParagraphs,
      contentStatus: res.meta.contentStatus,
    });
  }
}

// 4. Write robots.txt and (in production mode only) XML sitemaps into dist/
const robotsTxt = buildRobotsTxt(buildEnv);
writeFileSync(join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');
validPublicFiles.add('robots.txt');
let extraSeoBytes = Buffer.byteLength(robotsTxt, 'utf8');
let extraSeoFileCount = 1;

let publishedSitemaps = { totalUniqueLocs: 0, breakdown: {}, sitemapLastmods: {} };
let publishedRss = { generated: false, itemCount: 0, lastBuildDateIso: null, lastBuildDateRfc822: null };
if (buildEnv.isProductionIndexingEnabled && buildEnv.siteOrigin) {
  const sitemaps = generateSitemaps({
    siteOrigin: buildEnv.siteOrigin,
    indexableEntries: prodIndexableEntries,
  });
  for (const [filename, xml] of sitemaps.files) {
    if (xml.includes('/rss.xml</loc>') || xml.includes('/favicon.ico</loc>')) {
      throw new Error(`[SITEMAP ERROR] ${filename} contains forbidden non-HTML URL`);
    }
    if (filename === 'sitemap.xml') {
      if (!xml.includes('<urlset ') || xml.includes('<sitemapindex') || xml.includes('<sitemap>')) {
        throw new Error('[SITEMAP ERROR] Root sitemap.xml must be a flat <urlset> with no <sitemapindex>/<sitemap>');
      }
      if (sitemaps.rootUrlCount !== sitemaps.totalUniqueLocs) {
        throw new Error(
          `[SITEMAP ERROR] Root url count (${sitemaps.rootUrlCount}) != unique locs (${sitemaps.totalUniqueLocs})`
        );
      }
    }
    writeFileSync(join(DIST_DIR, filename), xml, 'utf8');
    validPublicFiles.add(filename);
    extraSeoBytes += Buffer.byteLength(xml, 'utf8');
    extraSeoFileCount++;
  }
  publishedSitemaps = {
    rootStructure: 'urlset',
    rootUrlCount: sitemaps.rootUrlCount,
    rootSitemapBytes: sitemaps.rootSitemapBytes,
    rootSitemapMB: Number((sitemaps.rootSitemapBytes / (1024 * 1024)).toFixed(2)),
    totalUniqueLocs: sitemaps.totalUniqueLocs,
    breakdown: sitemaps.breakdown,
    sitemapLastmods: sitemaps.sitemapLastmods,
  };

  const rss = generatePortfolioRss({
    siteOrigin: buildEnv.siteOrigin,
    cases: PUBLISHED_PORTFOLIO_CASES,
  });
  writeFileSync(join(DIST_DIR, 'rss.xml'), rss.xml, 'utf8');
  validPublicFiles.add('rss.xml');
  extraSeoBytes += Buffer.byteLength(rss.xml, 'utf8');
  extraSeoFileCount++;
  publishedRss = {
    generated: true,
    itemCount: rss.itemCount,
    lastBuildDateIso: rss.lastBuildDateIso,
    lastBuildDateRfc822: rss.lastBuildDateRfc822,
    titles: rss.items.map((i) => i.title),
  };
}

// In-memory production sitemap simulation (verifies exact counts without writing fake domain to dist/)
const prodSimulation = generateSitemaps({
  siteOrigin: 'https://example-prod-check.invalid',
  indexableEntries: prodIndexableEntries,
});

// 5. Prune any stale files inside dist/ not in validPublicFiles (never touches root sources)
let staleRemoved = 0;
function cleanStaleDist(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      cleanStaleDist(p);
      if (readdirSync(p).length === 0) {
        rmdirSync(p);
      }
    } else {
      const rel = relative(DIST_DIR, p).replaceAll('\\', '/');
      if (!validPublicFiles.has(rel)) {
        unlinkSync(p);
        staleRemoved++;
      }
    }
  }
}
cleanStaleDist(DIST_DIR);

// 6. BFS Reachability check from index.html -> zero orphan pages
const visited = new Set([homePath()]);
const queue = [homePath()];
for (let i = 0; i < queue.length; i++) {
  const cur = queue[i];
  for (const next of outgoingLinks.get(cur) || []) {
    if (!visited.has(next)) {
      visited.add(next);
      queue.push(next);
    }
  }
}
const orphanPages = [...validHtmlPaths].filter((p) => !visited.has(p));
if (orphanPages.length > 0) {
  throw new Error(`[ORPHAN ERROR] ${orphanPages.length} unreachable pages, sample: ${orphanPages.slice(0, 5).join(', ')}`);
}

// 7. Write local operator exports/ only outside Vercel CI
if (!process.env.VERCEL) {
  const EXPORTS_DIR = join(ROOT_DIR, 'exports');
  mkdirSync(EXPORTS_DIR, { recursive: true });
  const BOM = '\uFEFF';
  const csvEscape = (val) => {
    const s = String(val ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };

  const regionHeaders = [
    'regionId', 'officialCode', 'regionType', 'metroName', 'cityName', 'districtName',
    'localName', 'fullName', 'shortName', 'keywordName', 'slug', 'parentId',
    'nearbyRegionIds', 'coverageStatus', 'source', '기준일',
  ];
  const regionCsvLines = [
    regionHeaders.join(','),
    ...ALL_REGIONS.map((r) =>
      [
        r.regionId, r.officialCode, r.regionType, r.metroName, r.cityName, r.districtName,
        r.localName, r.fullName, r.shortName, r.keywordName, r.slug, r.parentId || '',
        (r.nearbyRegionIds || []).join('|'), r.coverageStatus, r.source, r.baseDate,
      ].map(csvEscape).join(',')
    ),
  ];
  writeFileSync(join(EXPORTS_DIR, 'V3_REGION_MASTER.csv'), BOM + regionCsvLines.join('\r\n'), 'utf8');

  const pageHeaders = [
    'pageId', 'regionId', 'serviceId', 'serviceName', 'regionType', 'fullRegionName',
    'targetKeyword', 'urlPath', 'title', 'h1', 'description', 'introHeading',
    'introParagraphs', 'contentStatus',
  ];
  const pageCsvLines = [
    pageHeaders.join(','),
    ...pageMasterRows.map((row) =>
      [
        row.pageId, row.regionId, row.serviceId, row.serviceName, row.regionType,
        row.fullRegionName, row.targetKeyword, row.urlPath, row.title, row.h1,
        row.description, row.introHeading, row.introParagraphs.join(' || '), row.contentStatus,
      ].map(csvEscape).join(',')
    ),
  ];
  writeFileSync(join(EXPORTS_DIR, 'V3_PAGE_MASTER.csv'), BOM + pageCsvLines.join('\r\n'), 'utf8');

  writeFileSync(
    join(EXPORTS_DIR, 'V3_REGIONAL_CONTENT_INPUT.json'),
    JSON.stringify(regionalContentInput, null, 2),
    'utf8'
  );

  const holdHeaders = ['serviceId', 'regionId', 'fullRegionName', 'contentStatus', 'urlPath', 'introHeading'];
  const holdCsvLines = [
    holdHeaders.join(','),
    ...holdReviewRows.map((row) =>
      [row.serviceId, row.regionId, row.fullRegionName, row.contentStatus, row.urlPath, row.introHeading]
        .map(csvEscape)
        .join(',')
    ),
  ];
  writeFileSync(join(EXPORTS_DIR, 'V3_HOLD_REVIEW_LIST.csv'), BOM + holdCsvLines.join('\r\n'), 'utf8');
}

const elapsedSec = Number(((performance.now() - startTime) / 1000).toFixed(2));
const totalDistBytes = totalHtmlBytes + assetTotalBytes + extraSeoBytes;
const totalDistFiles = totalHtmlCount + assetFileCount + extraSeoFileCount;

console.log(
  JSON.stringify(
    {
      status: 'SUCCESS',
      mode: buildEnv.isProductionIndexingEnabled ? 'PRODUCTION_INDEXING' : 'STAGING_NOINDEX',
      outputDir: 'dist',
      elapsedSeconds: elapsedSec,
      totalHtmlCount,
      expectedHtmlCount: validHtmlPaths.size,
      totalDistFiles,
      staleRemoved,
      orphanCount: orphanPages.length,
      errors: {
        brokenLinks: totalBrokenLinks,
        imageErrors: totalImageErrors,
        h1Errors: totalH1Errors,
        altErrors: totalAltErrors,
        tokenErrors: totalTokenErrors,
        particleErrors: totalParticleErrors,
        phoneErrors: totalPhoneErrors,
        contaminationErrors: totalContaminationErrors,
        structuredDataErrors: totalStructuredDataErrors,
        ogErrors: totalOgErrors,
        duplicateKeywordErrors: totalDuplicateKeywordErrors,
      },
      introHeadingUpgradeStats,
      structuredDataSummary: {
        itemListCountsByType,
        itemListTotal:
          itemListCountsByType.HOME +
          itemListCountsByType.SERVICE_REP +
          itemListCountsByType.REGIONAL_SIGUGUN +
          itemListCountsByType.REGIONAL_LOCAL +
          itemListCountsByType.PORTFOLIO_LIST,
        breadcrumbTotal: breadcrumbCount,
      },
      regionalImportStats: REGIONAL_IMPORT_STATS,
      contentStatusCounts,
      statusByService,
      holdReviewCount: holdReviewRows.length,
      productionIndexingForecast: {
        indexablePages: prodIndexableEntries.length,
        nonIndexablePages: prodNonIndexableCount,
        sitemapUniqueLocs: prodSimulation.totalUniqueLocs,
        sitemapFiles: prodSimulation.breakdown,
      },
      publishedSitemaps,
      publishedRss,
      sizes: {
        htmlMB: Number((totalHtmlBytes / (1024 * 1024)).toFixed(2)),
        assetsMB: Number((assetTotalBytes / (1024 * 1024)).toFixed(2)),
        totalDistMB: Number((totalDistBytes / (1024 * 1024)).toFixed(2)),
      },
      regionCounts: ACTIVE_REGION_COUNTS,
      excludedRegionCount: EXCLUDED_REGION_SET.size,
      portfolioPublishedCount: PUBLISHED_PORTFOLIO_CASES.length,
    },
    null,
    2
  )
);
