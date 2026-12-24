import { selectPublishedPortfolioCases } from '../data/portfolio.mjs';
import {
  INITIAL_BASELINE_DATE,
  RSS_FEED_STRUCTURAL_LASTMOD,
  assertValidIsoDate,
  getKstToday,
  isoDateToRfc822Kst,
  maxIsoDate,
} from '../data/seo-dates.mjs';
import { escapeHtml } from './routes.mjs';

/**
 * Portfolio-only RSS 2.0 Generator (zero external dependencies)
 * - Includes ONLY PUBLISHED, non-future portfolio detail pages (up to 20 latest).
 * - Excludes main page, service rep pages, regional pages, portfolio list page, and DRAFT/future items.
 * - Preserves original pubDate when an existing case is edited; updates lastBuildDate on actual changes.
 * - Renders clean static HTML inside <content:encoded> with absolute HTTPS image URLs (no JS/CSS/header/footer).
 */

function xmlEscape(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function cdataWrap(html) {
  return `<![CDATA[${String(html).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
}

function buildContentHtml({ item, origin, detailUrl }) {
  const beforeUrl = `${origin}/assets/${item.media.beforePath}`;
  const afterUrl = `${origin}/assets/${item.media.afterPath}`;

  const introHtml = (item.introParagraphs || [])
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n');

  const imagesHtml = [
    `<p><strong>${escapeHtml(item.beforeLabel)}</strong></p>`,
    `<p><img src="${escapeHtml(beforeUrl)}" alt="${escapeHtml(item.media.beforeAlt)}" /></p>`,
    `<p><strong>${escapeHtml(item.afterLabel)}</strong></p>`,
    `<p><img src="${escapeHtml(afterUrl)}" alt="${escapeHtml(item.media.afterAlt)}" /></p>`,
  ].join('\n');

  const sectionsHtml = (item.sections || [])
    .map((sec) => {
      const paras = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
      return `<h2>${escapeHtml(sec.heading)}</h2>\n${paras}`;
    })
    .join('\n');

  const footerLinkHtml = `<p><a href="${escapeHtml(detailUrl)}">시공사례 상세 페이지에서 전후 사진 비교하기</a></p>`;

  return [introHtml, imagesHtml, sectionsHtml, footerLinkHtml].filter(Boolean).join('\n');
}

export function generatePortfolioRss({
  siteOrigin,
  cases,
  structuralLastmod = RSS_FEED_STRUCTURAL_LASTMOD,
  referenceDate = getKstToday(),
  maxItems = 20,
}) {
  if (!siteOrigin || !/^https:\/\//i.test(siteOrigin)) {
    throw new Error(`[RSS ERROR] Official HTTPS siteOrigin is required, got: ${String(siteOrigin)}`);
  }
  const origin = siteOrigin.replace(/\/+$/, '');
  assertValidIsoDate(referenceDate, 'RSS referenceDate');

  const published = selectPublishedPortfolioCases(cases || [], { referenceDate });
  const selected = published.slice(0, maxItems);

  const seenLinks = new Set();
  const seenGuids = new Set();
  const itemMetaList = [];

  const itemXmlList = selected.map((item) => {
    assertValidIsoDate(item.publishedAt, `RSS item ${item.slug}:publishedAt`);
    const effectiveMod = item.modifiedAt || item.publishedAt;
    assertValidIsoDate(effectiveMod, `RSS item ${item.slug}:modifiedAt`);

    const detailUrl = `${origin}/portfolio/${item.slug}.html`;
    if (seenLinks.has(detailUrl) || seenGuids.has(detailUrl)) {
      throw new Error(`[RSS ERROR] Duplicate link/guid: ${detailUrl}`);
    }
    seenLinks.add(detailUrl);
    seenGuids.add(detailUrl);

    const pubDateRfc822 = isoDateToRfc822Kst(item.publishedAt);
    const contentHtml = buildContentHtml({ item, origin, detailUrl });

    itemMetaList.push({
      caseId: item.caseId,
      slug: item.slug,
      title: item.title,
      link: detailUrl,
      category: item.category,
      publishedAt: item.publishedAt,
      modifiedAt: effectiveMod,
      pubDate: pubDateRfc822,
    });

    return (
      `    <item>\n` +
      `      <title>${xmlEscape(item.title)}</title>\n` +
      `      <link>${xmlEscape(detailUrl)}</link>\n` +
      `      <guid isPermaLink="true">${xmlEscape(detailUrl)}</guid>\n` +
      `      <description>${xmlEscape(item.summary)}</description>\n` +
      `      <content:encoded>${cdataWrap(contentHtml)}</content:encoded>\n` +
      `      <category>${xmlEscape(item.category)}</category>\n` +
      `      <pubDate>${xmlEscape(pubDateRfc822)}</pubDate>\n` +
      `    </item>`
    );
  });

  const lastBuildDateIso = maxIsoDate(
    [structuralLastmod, ...itemMetaList.map((i) => i.modifiedAt)],
    INITIAL_BASELINE_DATE
  );
  const lastBuildDateRfc822 = isoDateToRfc822Kst(lastBuildDateIso);

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">\n` +
    `  <channel>\n` +
    `    <title>틈새케어 시공사례</title>\n` +
    `    <link>${xmlEscape(`${origin}/portfolio/`)}</link>\n` +
    `    <description>창틀코킹, 옥상방수, 외벽방수, 건물방수, 지붕방수, 외벽도색 등 틈새케어의 실제 시공사례와 작업 기록을 소개합니다.</description>\n` +
    `    <language>ko-KR</language>\n` +
    `    <atom:link href="${xmlEscape(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />\n` +
    `    <lastBuildDate>${xmlEscape(lastBuildDateRfc822)}</lastBuildDate>\n` +
    (itemXmlList.length > 0 ? `${itemXmlList.join('\n')}\n` : '') +
    `  </channel>\n` +
    `</rss>\n`;

  return {
    xml,
    itemCount: itemMetaList.length,
    lastBuildDateIso,
    lastBuildDateRfc822,
    items: itemMetaList,
  };
}
