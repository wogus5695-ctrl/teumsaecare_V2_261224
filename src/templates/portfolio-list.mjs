import { CONTACT_PROFILES, resolveRobotsMeta } from '../config/site.mjs';
import { PUBLISHED_PORTFOLIO_CASES } from '../data/portfolio.mjs';
import {
  createPathHelpers,
  homePath,
  portfolioListPath,
  portfolioDetailPath,
  escapeHtml,
} from '../lib/routes.mjs';
import { buildAbsoluteUrl } from '../lib/seo-files.mjs';
import { buildItemListJsonLd, buildBreadcrumbJsonLd } from '../lib/structured-data.mjs';
import { renderLayout } from './layout.mjs';

export function renderPortfolioListPage({ buildEnv }) {
  const pagePath = portfolioListPath();
  const contact = CONTACT_PROFILES.CT01;
  const robotsMeta = resolveRobotsMeta({ pageType: 'PORTFOLIO_LIST' }, buildEnv);
  const { url, asset } = createPathHelpers(pagePath);

  // Build category counts ONLY for categories with count > 0, preserving service display order
  const categoryOrder = ['창틀코킹', '옥상방수', '외벽방수', '건물방수', '지붕방수', '외벽도색'];
  const countMap = new Map();
  for (const item of PUBLISHED_PORTFOLIO_CASES) {
    countMap.set(item.category, (countMap.get(item.category) || 0) + 1);
  }
  const activeCategories = [
    ...categoryOrder.filter((cat) => (countMap.get(cat) || 0) > 0),
    ...[...countMap.keys()].filter((cat) => !categoryOrder.includes(cat)),
  ];

  const filterButtonsHtml = [
    `<button type="button" class="portfolio-filter-btn is-active" data-portfolio-filter="ALL" aria-pressed="true">전체 <span class="filter-count">${PUBLISHED_PORTFOLIO_CASES.length}</span></button>`,
    ...activeCategories.map(
      (cat) =>
        `<button type="button" class="portfolio-filter-btn" data-portfolio-filter="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(cat)} <span class="filter-count">${countMap.get(cat)}</span></button>`
    ),
  ].join('');

  const cardsHtml = PUBLISHED_PORTFOLIO_CASES.map((item) => {
    const detailHref = url(portfolioDetailPath(item.slug));
    return `
      <a class="portfolio-card" href="${escapeHtml(detailHref)}" data-portfolio-category="${escapeHtml(item.category)}">
        <div class="portfolio-split-media">
          <div class="portfolio-split-half is-before">
            <img
              src="${asset(item.media.beforePath)}"
              alt="${escapeHtml(item.media.beforeAlt)}"
              width="${item.media.width}"
              height="${item.media.height}"
              loading="lazy"
              decoding="async"
            >
            <span class="ba-badge ba-badge-before">${escapeHtml(item.beforeLabel)}</span>
          </div>
          <div class="portfolio-split-half is-after">
            <img
              src="${asset(item.media.afterPath)}"
              alt="${escapeHtml(item.media.afterAlt)}"
              width="${item.media.width}"
              height="${item.media.height}"
              loading="lazy"
              decoding="async"
            >
            <span class="ba-badge ba-badge-after">${escapeHtml(item.afterLabel)}</span>
          </div>
          <span class="portfolio-split-divider" aria-hidden="true"></span>
        </div>
        <div class="portfolio-card-body">
          <div class="portfolio-card-meta">
            <span class="portfolio-cat-badge">${escapeHtml(item.category)}</span>
            <time class="portfolio-date" datetime="${escapeHtml(item.publishedAt)}">${escapeHtml(item.publishedAt)}</time>
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p class="portfolio-card-summary">${escapeHtml(item.summary)}</p>
          <span class="portfolio-card-link">시공사례 자세히 보기 <span aria-hidden="true">→</span></span>
        </div>
      </a>`;
  }).join('');

  const bodyContent = `
    <!-- SECTION 01: PORTFOLIO LIST HERO -->
    <section class="sub-hero portfolio-hero">
      <div class="container sub-hero-inner">
        <h1>틈새케어 <em>시공사례</em></h1>
        <p class="portfolio-hero-sub">말보다 사진으로 확인해 보세요.</p>
        <p class="sub-hero-desc">창틀코킹부터 옥상·지붕방수, 외벽도색까지.<br class="br-pc"> 실제 현장이 어떻게 달라졌는지 직접 비교해 보세요.</p>
        <div class="sub-hero-cta">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화로 상담하기</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡 사진 견적</a>
        </div>
      </div>
    </section>

    <!-- SECTION 02: PORTFOLIO FILTER & CARDS -->
    <section class="section section-white portfolio-list-section">
      <div class="container">
        <div class="section-head">
          <h2>시공 전과 후, 직접 비교해 보세요</h2>
          <p class="section-sub">궁금한 작업을 선택하고 시공 전후 사진과 작업 내용을 확인해 보세요.</p>
        </div>

        <div class="portfolio-filters" role="group" aria-label="시공 분야별 필터">
          ${filterButtonsHtml}
        </div>

        <div class="portfolio-grid" id="portfolio-grid">
          ${cardsHtml}
        </div>
      </div>
    </section>

    <!-- SECTION 03: FINAL CTA -->
    <section class="final-cta">
      <div class="container final-cta-inner">
        <h2>우리 건물도 비슷한 상태인가요?</h2>
        <p>정확한 주소와 현장 사진을 보내주시면 필요한 시공과 대략적인 비용을 안내해 드립니다.</p>
        <div class="final-cta-actions">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화 상담하기 (${contact.phone})</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡으로 사진 보내기</a>
        </div>
      </div>
    </section>
  `;

  const leadCase = PUBLISHED_PORTFOLIO_CASES[0] || null;
  const ogImage = leadCase
    ? {
        path: leadCase.media.afterPath,
        width: leadCase.media.width,
        height: leadCase.media.height,
        alt: leadCase.media.afterAlt,
      }
    : null;

  const siteOrigin = buildEnv?.siteOrigin || null;
  const jsonLdBlocks = [];
  if (siteOrigin && buildEnv?.isProductionIndexingEnabled) {
    jsonLdBlocks.push(
      buildBreadcrumbJsonLd({
        siteOrigin,
        trail: [
          { name: '홈', pagePath: homePath() },
          { name: '시공사례', pagePath },
        ],
      })
    );
    if (PUBLISHED_PORTFOLIO_CASES.length >= 2) {
      jsonLdBlocks.push(
        buildItemListJsonLd({
          siteOrigin,
          items: PUBLISHED_PORTFOLIO_CASES.map((c) => ({
            name: c.title,
            image: `${siteOrigin}/assets/${c.media.afterPath}`,
            url: buildAbsoluteUrl(siteOrigin, portfolioDetailPath(c.slug)),
          })),
        })
      );
    }
  }

  return renderLayout({
    pagePath,
    title: '시공사례 | 창틀코킹·방수·외벽도색 시공 전후 | 틈새케어',
    description:
      '창틀코킹, 옥상방수, 지붕방수, 외벽도색 등 틈새케어의 실제 시공사례를 전후 사진과 함께 확인해 보세요.',
    contact,
    robotsMeta,
    buildEnv,
    ogImage,
    jsonLdBlocks,
    isHome: false,
    hasLocalBeforeAfter: false,
    hasLocalFaq: false,
    bodyContent,
  });
}
