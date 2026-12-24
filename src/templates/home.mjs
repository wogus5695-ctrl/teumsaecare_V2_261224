import { CONTACT_PROFILES, resolveRobotsMeta } from '../config/site.mjs';
import { SERVICES, COMMON_CONTENT, HOME_CONTENT } from '../data/services.mjs';
import { REGION_META, METRO_SIGUGUN_GROUPS } from '../data/areas.mjs';
import { HERO_MAIN_IMAGE, ABOUT_FIELD_IMAGE } from '../data/media.mjs';
import { createPathHelpers, homePath, servicePath, guServicePath, escapeHtml } from '../lib/routes.mjs';
import { buildAbsoluteUrl } from '../lib/seo-files.mjs';
import { buildItemListJsonLd } from '../lib/structured-data.mjs';
import { renderLayout } from './layout.mjs';
import { renderBeforeAfterSection } from './before-after.mjs';

const PROCESS_STEPS = [
  { num: '01', title: '상담 접수', desc: '전화나 카카오톡으로 증상을 알려주세요.' },
  { num: '02', title: '현장 확인', desc: '누수 원인과 보수가 필요한 부분을 확인합니다.' },
  { num: '03', title: '견적 안내', desc: '작업 방법과 범위, 예상 비용을 설명합니다.' },
  { num: '04', title: '시공 진행', desc: '협의한 내용에 따라 시공합니다.' },
  { num: '05', title: '마무리 확인', desc: '작업 결과와 시공 전후 사진을 확인합니다.' },
];

const TRUST_ICONS = [
  `<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  `<path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  `<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  `<path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="13" r="4" stroke="currentColor" stroke-width="1.8"/>`,
];

export function renderHomePage({ buildEnv }) {
  const pagePath = homePath();
  const contact = CONTACT_PROFILES.CT01;
  const robotsMeta = resolveRobotsMeta({ pageType: 'HOME' }, buildEnv);
  const { url, asset } = createPathHelpers(pagePath);

  const trustHtml = HOME_CONTENT.trust
    .map(
      (label, idx) => `
      <li>
        <svg class="trust-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          ${TRUST_ICONS[idx] || TRUST_ICONS[0]}
        </svg>
        <strong>${escapeHtml(label)}</strong>
      </li>`
    )
    .join('');

  const serviceCardsHtml = SERVICES.map(
    (s) => `
      <a class="service-card" href="${url(servicePath(s.slug))}">
        <div class="service-card-media">
          <img
            src="${asset(s.cardImage.path)}"
            alt="${escapeHtml(s.cardImage.alt)}"
            width="${s.cardImage.width}"
            height="${s.cardImage.height}"
            loading="lazy"
            decoding="async"
          >
        </div>
        <div class="service-card-body">
          <h3>${escapeHtml(s.name)}</h3>
          <p class="service-desc-pc">${escapeHtml(s.shortDesc)}</p>
          <p class="service-desc-mobile">${escapeHtml(s.mobileDesc)}</p>
          <span class="service-card-link">${escapeHtml(s.name)} 자세히 보기 <span aria-hidden="true">→</span></span>
        </div>
      </a>`
  ).join('');

  const beforeAfterHtml = renderBeforeAfterSection({
    url,
    asset,
    serviceSlug: null,
    heading: '시공 전후 비교',
    subText: '사진 가운데 버튼을 좌우로 움직여 시공 전후를 비교해 보세요.',
  });

  const strengthsHtml = HOME_CONTENT.strengths
    .map(
      (st) => `
      <article class="strength-card">
        <span class="strength-num">${escapeHtml(st.num)}</span>
        <h3>${escapeHtml(st.title)}</h3>
        <p>${escapeHtml(st.desc)}</p>
      </article>`
    )
    .join('');

  const processHtml = PROCESS_STEPS.map(
    (step) => `
      <li class="process-item">
        <div class="process-marker">
          <span class="process-circle">${step.num}</span>
        </div>
        <div class="process-content">
          <h3>${escapeHtml(step.title)}</h3>
          <p>${escapeHtml(step.desc)}</p>
        </div>
      </li>`
  ).join('');

  const faqHtml = HOME_CONTENT.faqs
    .map(
      (item, idx) => `
      <details class="faq-item"${idx === 0 ? ' open' : ''}>
        <summary>
          <span class="faq-q-badge">Q${idx + 1}</span>
          <span class="faq-q-text">${escapeHtml(item.q)}</span>
          <span class="faq-toggle-icon" aria-hidden="true"></span>
        </summary>
        <div class="faq-answer">
          <p>${escapeHtml(item.a)}</p>
        </div>
      </details>`
    )
    .join('');

  // SECTION 10: Service Coverage (Seoul / Incheon / Gyeonggi cards with all 6 services per region)
  const renderRegionServiceRow = (r) => {
    const svcLinks = SERVICES.map(
      (s) =>
        `<a class="region-svc-btn" href="${url(guServicePath(r.slug, s.slug))}" aria-label="${escapeHtml(r.fullName)} ${escapeHtml(s.name)}">${escapeHtml(s.name)}</a>`
    ).join('');
    return `
      <div class="region-service-row">
        <strong class="region-row-name">${escapeHtml(r.shortName)}</strong>
        <div class="region-row-services">${svcLinks}</div>
      </div>`;
  };

  const metroSummaryHtml = METRO_SIGUGUN_GROUPS.map((grp) => {
    const repRegions = grp.regions.slice(0, 6);
    const firstRowHtml = repRegions.length > 0 ? renderRegionServiceRow(repRegions[0]) : '';
    const restRowsHtml = repRegions.slice(1).map(renderRegionServiceRow).join('');

    const countLabel =
      grp.metroKey === 'gyeonggi'
        ? `${REGION_META.counts.gyeonggi.citiesAndCounties}개 시·군 · ${REGION_META.counts.gyeonggi.generalDistricts}개 구`
        : `${grp.regions.length}개 구`;

    const allServicesInMetroLinks = SERVICES.map(
      (s) =>
        `<a class="metro-all-link" href="${url(servicePath(s.slug))}#coverage-${grp.metroKey}" aria-label="${escapeHtml(grp.metroName)} 전체 ${escapeHtml(s.name)}">${escapeHtml(s.name)}</a>`
    ).join('');

    return `
      <div class="coverage-group metro-card">
        <div class="coverage-group-head">
          <h3>${escapeHtml(grp.metroName)} <span class="coverage-count">(${countLabel})</span></h3>
          <details class="metro-all-details">
            <summary class="coverage-more-link">전체 보기 <span class="summary-chevron" aria-hidden="true">⌄</span></summary>
            <div class="metro-all-panel" role="group" aria-label="${escapeHtml(grp.metroName)} 서비스별 전체 지역">
              ${allServicesInMetroLinks}
            </div>
          </details>
        </div>
        <div class="region-service-table">
          ${firstRowHtml}
          ${
            restRowsHtml
              ? `<details class="metro-more-regions">
                  <summary class="metro-more-summary">다른 지역 보기 <span class="summary-chevron" aria-hidden="true">⌄</span></summary>
                  <div class="metro-more-rows">${restRowsHtml}</div>
                </details>`
              : ''
          }
        </div>
      </div>`;
  }).join('');

  const serviceCoverageHubLinks = SERVICES.map(
    (s) =>
      `<a class="coverage-link service-hub-btn" href="${url(servicePath(s.slug))}#coverage">${escapeHtml(s.name)}</a>`
  ).join('');

  const bodyContent = `
    <!-- SECTION 02: HERO -->
    <section class="home-hero">
      <div class="hero-media-wrap">
        <img
          class="hero-media"
          src="${asset(HERO_MAIN_IMAGE.path)}"
          alt="${escapeHtml(HERO_MAIN_IMAGE.alt)}"
          width="${HERO_MAIN_IMAGE.width}"
          height="${HERO_MAIN_IMAGE.height}"
          fetchpriority="high"
          decoding="async"
        >
        <div class="hero-overlay" aria-hidden="true"></div>
      </div>
      <div class="container hero-content">
        <p class="hero-kicker">창틀코킹 · 외벽방수 · 옥상방수 전문</p>
        <h1>비만 오면 반복되는 누수,<br><em>틈새케어</em>가 원인을 찾습니다</h1>
        <p class="hero-lead">${escapeHtml(HOME_CONTENT.heroLead)}</p>
        <div class="hero-cta-group">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화로 상담하기</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡 사진 상담</a>
        </div>
      </div>
    </section>

    <!-- SECTION 03: TRUST BAR -->
    <section class="trust-bar" aria-label="핵심 안내">
      <div class="container">
        <ul class="trust-list">
          ${trustHtml}
        </ul>
      </div>
    </section>

    <!-- SECTION 04: SERVICE CATEGORY -->
    <section id="services" class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>틈새케어 전문 시공 분야</h2>
          <p class="section-sub">물이 새는 위치와 건물 상태에 따라 필요한 시공을 확인해 보세요.</p>
        </div>
        <div class="service-grid">
          ${serviceCardsHtml}
        </div>
      </div>
    </section>

    <!-- SECTION 05: ABOUT -->
    <section id="about" class="section section-muted">
      <div class="container">
        <div class="about-grid">
          <div class="about-media">
            <img
              src="${asset(ABOUT_FIELD_IMAGE.path)}"
              alt="${escapeHtml(ABOUT_FIELD_IMAGE.alt)}"
              width="${ABOUT_FIELD_IMAGE.width}"
              height="${ABOUT_FIELD_IMAGE.height}"
              loading="lazy"
              decoding="async"
            >
          </div>
          <div class="about-body">
            <h2>물이 새는 곳과<br>물이 들어오는 곳은 다를 수 있습니다.</h2>
            <div class="about-copy">
              <p>창문 주변 벽지가 젖었다고 해서 항상 창틀 실리콘이 원인인 것은 아닙니다.</p>
              <p>위층 외벽의 균열이나 옥상에서 스며든 빗물이 벽을 타고 내려오는 경우도 있습니다.</p>
              <p>${escapeHtml(HOME_CONTENT.aboutLast)}</p>
            </div>
            <ul class="about-checklist">
              <li>노후된 창틀 실리콘과 접합부 점검</li>
              <li>외벽 균열 및 빗물 유입 경로 확인</li>
              <li>옥상과 지붕의 방수 상태 확인</li>
              <li>${escapeHtml(HOME_CONTENT.aboutCheck)}</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- SECTION 06: BEFORE & AFTER -->
    ${beforeAfterHtml}

    <!-- SECTION 07: STRENGTH -->
    <section id="strength" class="section section-muted">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(COMMON_CONTENT.strengthHeading)}</h2>
        </div>
        <div class="strength-grid">
          ${strengthsHtml}
        </div>
      </div>
    </section>

    <!-- SECTION 08: PROCESS -->
    <section id="process" class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>시공 진행 과정</h2>
        </div>
        <ol class="process-timeline">
          ${processHtml}
        </ol>
      </div>
    </section>

    <!-- SECTION 09: FAQ -->
    <section id="faq" class="section section-tint">
      <div class="container">
        <div class="faq-container">
          <div class="section-head">
            <h2>자주 묻는 질문</h2>
          </div>
          <div class="faq-list">
            ${faqHtml}
          </div>
        </div>
      </div>
    </section>

    <!-- SECTION 10: SERVICE COVERAGE -->
    <section id="coverage" class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>지역별 시공 서비스</h2>
          <p class="section-sub">서울·인천·경기 지역별 서비스 안내를 확인해 보세요.</p>
        </div>
        <div class="coverage-wrap">
          <div class="coverage-group">
            <h3>서비스별 전체 지역 찾기</h3>
            <div class="service-coverage-grid">${serviceCoverageHubLinks}</div>
          </div>
          ${metroSummaryHtml}
        </div>
      </div>
    </section>

    <!-- SECTION 11: FINAL CTA (Decorative bg via CSS background-image) -->
    <section id="contact" class="final-cta">
      <div class="container final-cta-inner">
        <h2>${escapeHtml(HOME_CONTENT.ctaTitle)}</h2>
        <p>${escapeHtml(HOME_CONTENT.ctaDesc)}</p>
        <div class="final-cta-actions">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화 상담하기</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡으로 사진 보내기</a>
        </div>
      </div>
    </section>
  `;

  const siteOrigin = buildEnv?.siteOrigin || null;
  const jsonLdBlocks = [];
  if (siteOrigin && buildEnv?.isProductionIndexingEnabled) {
    jsonLdBlocks.push(
      buildItemListJsonLd({
        siteOrigin,
        items: SERVICES.map((s) => ({
          name: s.name,
          image: `${siteOrigin}/assets/${s.cardImage.path}`,
          url: buildAbsoluteUrl(siteOrigin, servicePath(s.slug)),
        })),
      })
    );
  }

  return renderLayout({
    pagePath,
    title: '틈새케어 | 창틀코킹 · 방수 · 외벽도색 전문',
    description:
      '비만 오면 반복되는 누수, 틈새케어가 원인을 찾습니다. 창틀코킹, 옥상방수, 외벽방수, 건물방수, 지붕방수, 외벽도색 상담 안내.',
    contact,
    robotsMeta,
    buildEnv,
    ogImage: HERO_MAIN_IMAGE,
    jsonLdBlocks,
    isHome: true,
    hasLocalBeforeAfter: true,
    hasLocalFaq: true,
    preloadHeroImage: HERO_MAIN_IMAGE.path,
    bodyContent,
  });
}
