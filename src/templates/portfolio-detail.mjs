import { resolveContactProfile, resolveRobotsMeta } from '../config/site.mjs';
import { REGION_BY_ID } from '../data/areas.mjs';
import { PUBLISHED_PORTFOLIO_CASES } from '../data/portfolio.mjs';
import {
  createPathHelpers,
  homePath,
  portfolioListPath,
  portfolioDetailPath,
  servicePath,
  regionServicePath,
  escapeHtml,
} from '../lib/routes.mjs';
import { buildBreadcrumbJsonLd } from '../lib/structured-data.mjs';
import { renderLayout } from './layout.mjs';

export function renderPortfolioDetailPage({ item, buildEnv }) {
  const pagePath = portfolioDetailPath(item.slug);
  const contact = resolveContactProfile(item.service.contactProfileId);
  const robotsMeta = resolveRobotsMeta({ pageType: 'PORTFOLIO_DETAIL' }, buildEnv);
  const { url, asset } = createPathHelpers(pagePath);

  const listHref = url(portfolioListPath()).replace(/index\.html$/, '') || './';
  const serviceHref = url(servicePath(item.service.slug));

  const region = item.regionId ? REGION_BY_ID.get(item.regionId) || null : null;
  const regionHref = region ? url(regionServicePath(region, item.service.slug, REGION_BY_ID)) : null;

  const introHtml = (item.introParagraphs || [])
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');

  const sectionsHtml = (item.sections || [])
    .map(
      (sec) => `
      <section class="portfolio-body-section">
        <h2>${escapeHtml(sec.heading)}</h2>
        ${(sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      </section>`
    )
    .join('');

  const otherCases = PUBLISHED_PORTFOLIO_CASES.filter((c) => c.slug !== item.slug).slice(0, 2);
  const otherCasesHtml =
    otherCases.length > 0
      ? `
      <section class="portfolio-other-section" aria-labelledby="other-cases-heading">
        <div class="portfolio-other-head">
          <h2 id="other-cases-heading">다른 시공사례 보기</h2>
          <a class="portfolio-other-all" href="${escapeHtml(listHref)}">전체 보기 <span aria-hidden="true">→</span></a>
        </div>
        <div class="portfolio-other-grid">
          ${otherCases
            .map((c) => {
              const href = url(portfolioDetailPath(c.slug));
              return `
                <a class="portfolio-card portfolio-card-compact" href="${escapeHtml(href)}">
                  <div class="portfolio-split-media">
                    <div class="portfolio-split-half is-before">
                      <img
                        src="${asset(c.media.beforePath)}"
                        alt="${escapeHtml(c.media.beforeAlt)}"
                        width="${c.media.width}"
                        height="${c.media.height}"
                        loading="lazy"
                        decoding="async"
                      >
                      <span class="ba-badge ba-badge-before">${escapeHtml(c.beforeLabel)}</span>
                    </div>
                    <div class="portfolio-split-half is-after">
                      <img
                        src="${asset(c.media.afterPath)}"
                        alt="${escapeHtml(c.media.afterAlt)}"
                        width="${c.media.width}"
                        height="${c.media.height}"
                        loading="lazy"
                        decoding="async"
                      >
                      <span class="ba-badge ba-badge-after">${escapeHtml(c.afterLabel)}</span>
                    </div>
                    <span class="portfolio-split-divider" aria-hidden="true"></span>
                  </div>
                  <div class="portfolio-card-body">
                    <div class="portfolio-card-meta">
                      <span class="portfolio-cat-badge">${escapeHtml(c.category)}</span>
                      <time class="portfolio-date" datetime="${escapeHtml(c.publishedAt)}">${escapeHtml(c.publishedAt)}</time>
                    </div>
                    <h3>${escapeHtml(c.title)}</h3>
                    <span class="portfolio-card-link">시공사례 자세히 보기 <span aria-hidden="true">→</span></span>
                  </div>
                </a>`;
            })
            .join('')}
        </div>
      </section>`
      : '';

  const bodyContent = `
    <article class="portfolio-detail-page">
      <div class="container portfolio-article-container">
        <nav class="portfolio-breadcrumb" aria-label="시공사례 탐색">
          <a class="portfolio-back-link" href="${escapeHtml(listHref)}"><span aria-hidden="true">←</span> 시공사례 목록으로</a>
        </nav>

        <header class="portfolio-article-header">
          <div class="portfolio-article-meta">
            <span class="portfolio-cat-badge">${escapeHtml(item.category)}</span>
            <time class="portfolio-date" datetime="${escapeHtml(item.publishedAt)}">게시일 ${escapeHtml(item.publishedAt)}</time>
          </div>
          <h1>${escapeHtml(item.title)}</h1>
          <div class="portfolio-intro-copy">
            ${introHtml}
          </div>
        </header>

        <!-- SINGLE-CASE INTERACTIVE BEFORE & AFTER SLIDER -->
        <section class="portfolio-slider-block" aria-label="시공 전후 사진 비교">
          <div class="ba-stage-header">
            <strong>${escapeHtml(item.media.workTitle)} 전후 비교</strong>
            <span class="ba-drag-hint">가운데 버튼을 좌우로 움직여 비교해 보세요</span>
          </div>
          <div
            class="ba-viewer portfolio-detail-viewer"
            data-ba-viewer
            style="--ba-pos: 50%; aspect-ratio: ${item.media.width} / ${item.media.height};"
          >
            <img
              class="ba-img ba-img-after"
              src="${asset(item.media.afterPath)}"
              alt="${escapeHtml(item.media.afterAlt)}"
              width="${item.media.width}"
              height="${item.media.height}"
              decoding="async"
            >
            <div class="ba-before-layer">
              <img
                class="ba-img ba-img-before"
                src="${asset(item.media.beforePath)}"
                alt="${escapeHtml(item.media.beforeAlt)}"
                width="${item.media.width}"
                height="${item.media.height}"
                decoding="async"
              >
            </div>
            <span class="ba-badge ba-badge-before">${escapeHtml(item.beforeLabel)}</span>
            <span class="ba-badge ba-badge-after">${escapeHtml(item.afterLabel)}</span>
            <div class="ba-divider" aria-hidden="true">
              <span class="ba-handle">↔</span>
            </div>
            <input
              type="range"
              class="ba-range"
              min="0"
              max="100"
              value="50"
              aria-label="${escapeHtml(item.media.workTitle)} 시공 전후 비교 슬라이더"
            >
          </div>
        </section>

        <!-- ARTICLE BODY SECTIONS -->
        <div class="portfolio-article-body">
          ${sectionsHtml}
        </div>

        <!-- RELATED SERVICE -->
        <aside class="portfolio-related-service" aria-label="관련 서비스 안내">
          <div class="portfolio-related-text">
            <span class="portfolio-related-kicker">관련 서비스 안내</span>
            <h2>${escapeHtml(item.service.name)} 시공 안내</h2>
            <p>${escapeHtml(item.service.shortDesc)}</p>
          </div>
          <div class="portfolio-related-actions">
            <a class="btn btn-primary" href="${escapeHtml(serviceHref)}">${escapeHtml(item.service.name)} 자세히 보기 <span aria-hidden="true">→</span></a>
            ${
              regionHref
                ? `<a class="btn btn-outline" href="${escapeHtml(regionHref)}">${escapeHtml(region.fullName)} ${escapeHtml(item.service.name)} 보기</a>`
                : ''
            }
          </div>
        </aside>

        <!-- CONSULTATION CTA -->
        <section class="portfolio-detail-cta">
          <h2>${escapeHtml(item.ctaTitle)}</h2>
          <p>정확한 주소와 현장 사진을 보내주시면 필요한 시공과 대략적인 비용을 안내해 드립니다.</p>
          <div class="portfolio-detail-cta-actions">
            <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화 상담하기 (${contact.phone})</a>
            <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡 사진 상담</a>
          </div>
        </section>

        <!-- OTHER PORTFOLIO CASES -->
        ${otherCasesHtml}
      </div>
    </article>
  `;

  const siteOrigin = buildEnv?.siteOrigin || null;
  const jsonLdBlocks = [];
  if (siteOrigin && buildEnv?.isProductionIndexingEnabled) {
    jsonLdBlocks.push(
      buildBreadcrumbJsonLd({
        siteOrigin,
        trail: [
          { name: '홈', pagePath: homePath() },
          { name: '시공사례', pagePath: portfolioListPath() },
          { name: item.title, pagePath },
        ],
      })
    );
  }

  return renderLayout({
    pagePath,
    title: `${item.title} | 틈새케어`,
    description: item.summary,
    contact,
    robotsMeta,
    buildEnv,
    ogImage: {
      path: item.media.afterPath,
      width: item.media.width,
      height: item.media.height,
      alt: item.media.afterAlt,
    },
    jsonLdBlocks,
    isHome: false,
    hasLocalBeforeAfter: false,
    hasLocalFaq: false,
    bodyContent,
  });
}
