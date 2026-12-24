import { resolveContactProfile, isIndexablePage, resolveRobotsMeta } from '../config/site.mjs';
import {
  SERVICES,
  COMMON_CONTENT,
  REGIONAL_CONTENT,
  REGIONAL_OVERRIDES,
  REGIONAL_APPROVED_MAP,
  CONSULT_CARD_CHECKLIST,
  SEO_METADATA,
} from '../data/services.mjs';
import {
  REGION_BY_ID,
  CHILDREN_BY_PARENT,
  METRO_SIGUGUN_GROUPS,
} from '../data/areas.mjs';
import {
  createPathHelpers,
  servicePath,
  regionServicePath,
  escapeHtml,
} from '../lib/routes.mjs';
import { substituteTokens } from '../lib/text.mjs';
import {
  resolveRegionalKeywords,
  upgradeRegionalIntroHeading,
  resolveRegionalSectionHeadings,
} from '../lib/regional-keywords.mjs';
import { buildAbsoluteUrl } from '../lib/seo-files.mjs';
import {
  buildItemListJsonLd,
  buildBreadcrumbJsonLd,
  buildServiceBreadcrumbTrail,
} from '../lib/structured-data.mjs';
import { renderLayout } from './layout.mjs';
import { renderBeforeAfterSection } from './before-after.mjs';

const APPROVED_SAMPLE_REGION_IDS = new Set([
  'seoul-dobong',
  'seoul-dobong-banghakdong',
]);

/**
 * Formats approved H1 text with brand mint <em> and nowrap span so brand name never splits awkwardly.
 */
function formatHeroH1(rawH1) {
  let html = escapeHtml(rawH1);
  html = html.replace('전문업체 틈새케어', '<span class="brand-nowrap">전문업체 <em>틈새케어</em></span>');
  return html;
}

/**
 * Resolves intro copy with strict priority (exact verbatim output, zero rewriting):
 * 1. Regional imported JSON in src/data/content/regional/ matched by `${regionId}::${serviceId}`
 *    (DRAFT, APPROVED_SAMPLE, APPROVED_REPLACEMENT, REVIEW_LOCAL, HOLD_COVERAGE, HOLD_ADDRESS)
 * 2. Custom override in V3_REGIONAL_OVERRIDES.json
 * 3. Approved regional-tier template in V3_REGIONAL_CONTENT.json (district / local)
 * 4. Approved service representative intro
 */
function resolveIntroContent({ service, region, tokens }) {
  if (!region) {
    return {
      introHeading: service.introHeading,
      introParagraphs: service.introParagraphs,
      contentStatus: 'APPROVED_SERVICE',
    };
  }

  const key = `${region.regionId}::${service.code}`;
  const imported = REGIONAL_APPROVED_MAP.get(key);
  if (imported) {
    return {
      introHeading: imported.introHeading,
      introParagraphs: imported.introParagraphs,
      contentStatus: imported.contentStatus || 'DRAFT',
      hasRegionalContent: true,
    };
  }

  const custom = REGIONAL_OVERRIDES?.[key];
  if (
    custom &&
    typeof custom.introHeading === 'string' &&
    custom.introHeading.trim() &&
    Array.isArray(custom.introParagraphs) &&
    custom.introParagraphs.length > 0 &&
    custom.introParagraphs.every((p) => typeof p === 'string' && p.trim())
  ) {
    return {
      introHeading: substituteTokens(custom.introHeading, tokens),
      introParagraphs: custom.introParagraphs.map((p) => substituteTokens(p, tokens)),
      contentStatus: 'APPROVED_CUSTOM',
      hasRegionalContent: true,
    };
  }

  const tierKey = region.regionType === 'LOCAL' ? 'local' : 'district';
  const tierData = REGIONAL_CONTENT[service.code]?.[tierKey];
  if (tierData) {
    return {
      introHeading: substituteTokens(tierData.introHeading, tokens),
      introParagraphs: tierData.introParagraphs.map((p) => substituteTokens(p, tokens)),
      contentStatus: APPROVED_SAMPLE_REGION_IDS.has(region.regionId)
        ? 'APPROVED_SAMPLE'
        : 'FALLBACK',
      hasRegionalContent: false,
    };
  }

  return {
    introHeading: service.introHeading,
    introParagraphs: service.introParagraphs,
    contentStatus: 'FALLBACK',
    hasRegionalContent: false,
  };
}

/**
 * Renders Service Representative, 시·군·구 (including 일반구), or 읍·면·동 static HTML page.
 * Returns { pagePath, html, indexableInProd, meta } so build.mjs can stream to dist/.
 */
export function renderServicePage({ service, region = null, buildEnv }) {
  const isRegional = Boolean(region);
  const isLocal = region?.regionType === 'LOCAL';
  const pagePath = isRegional
    ? regionServicePath(region, service.slug, REGION_BY_ID)
    : servicePath(service.slug);

  const fullPlace = isRegional ? region.fullName : '';
  const shortPlace = isRegional ? region.shortName : '';
  const keyword = isRegional ? `${region.keywordName} ${service.name}` : service.name;
  const tokens = {
    region: shortPlace,
    fullRegion: fullPlace,
    service: service.name,
    keyword,
  };

  const contact = resolveContactProfile(service.contactProfileId);
  const { url, asset } = createPathHelpers(pagePath);

  // SEO Metadata strictly from V3_SEO_METADATA.json
  const seoEntry = isRegional
    ? SEO_METADATA[service.code]?.area
    : SEO_METADATA[service.code]?.service;
  if (!seoEntry) {
    throw new Error(`[SEO ERROR] Missing SEO metadata for ${service.code}`);
  }

  const pageTitle = substituteTokens(seoEntry.title, tokens);
  const pageDescription = substituteTokens(seoEntry.description, tokens);
  const rawH1 = substituteTokens(seoEntry.h1, tokens);

  // SECTION 02: HERO (H1 -> Related Keywords -> Subtitle -> CTAs; top badge removed)
  const heroH1Html = formatHeroH1(rawH1);
  const kws = service.heroKeywords || [];
  const heroKeywordsHtml =
    kws.length === 4
      ? `<p class="sub-hero-keywords"><span class="kw-group"><span>${escapeHtml(kws[0])}</span><span class="kw-dot" aria-hidden="true">·</span><span>${escapeHtml(kws[1])}</span></span><span class="kw-dot kw-dot-mid" aria-hidden="true">·</span><span class="kw-group"><span>${escapeHtml(kws[2])}</span><span class="kw-dot" aria-hidden="true">·</span><span>${escapeHtml(kws[3])}</span></span></p>`
      : kws.length > 0
        ? `<p class="sub-hero-keywords">${kws.map((k) => `<span>${escapeHtml(k)}</span>`).join('<span class="kw-dot" aria-hidden="true">·</span>')}</p>`
        : '';

  // SECTION 03: INTRO
  const { introHeading: rawIntroHeading, introParagraphs, contentStatus, hasRegionalContent } =
    resolveIntroContent({
      service,
      region,
      tokens,
    });

  // STEP 12: Regional keyword heading upgrade (applied ONLY to regional pages; service rep untouched)
  const regionalKeywords = isRegional ? resolveRegionalKeywords({ region, service }) : null;
  const introUpgrade = isRegional
    ? upgradeRegionalIntroHeading({
        rawHeading: rawIntroHeading,
        region,
        service,
        keywords: regionalKeywords,
      })
    : { heading: rawIntroHeading, status: 'SERVICE_REP' };
  const introHeading = introUpgrade.heading;
  const regionalSectionHeadings = isRegional
    ? resolveRegionalSectionHeadings({ serviceCode: service.code, keywords: regionalKeywords })
    : null;
  const policyInput = {
    pageType: isRegional ? 'REGIONAL' : 'SERVICE_REP',
    serviceId: service.code,
    regionId: isRegional ? region.regionId : null,
    contentStatus,
    hasRegionalContent: Boolean(hasRegionalContent),
  };
  const indexableInProd = isIndexablePage(policyInput);
  const robotsMeta = resolveRobotsMeta(policyInput, buildEnv);
  const consultChecklist = CONSULT_CARD_CHECKLIST[service.code] || service.prepItems;

  // SECTIONS 04~07: 4 Alternating Service Detail Sections
  const detailsHtml = service.details
    .map((item, idx) => {
      const isReversed = idx % 2 === 1;
      const bgClass = idx % 2 === 0 ? 'section-white' : 'section-muted';
      return `
        <section class="section ${bgClass} sub-detail-section">
          <div class="container">
            <div class="sub-detail-grid${isReversed ? ' is-reversed' : ''}">
              <div class="sub-detail-media">
                <img
                  src="${asset(item.image.path)}"
                  alt="${escapeHtml(item.image.alt)}"
                  width="${item.image.width}"
                  height="${item.image.height}"
                  loading="lazy"
                  decoding="async"
                >
              </div>
              <div class="sub-detail-body">
                <h2>${escapeHtml(item.title)}</h2>
                <p class="sub-detail-desc">${escapeHtml(item.desc)}</p>
                <ul class="about-checklist sub-detail-bullets">
                  ${item.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        </section>`;
    })
    .join('');

  // SECTION 08: Unified 9-Case Before & After Comparison on ALL subpages
  const beforeAfterHtml = renderBeforeAfterSection({
    url,
    asset,
    serviceSlug: service.slug,
    heading: '틈새케어 실제 시공 전후 비교',
    subText: '창틀코킹부터 옥상방수, 지붕방수, 외벽도색까지 실제 작업 전후의 모습을 직접 비교해 보세요.',
  });

  // SECTION 09: STRENGTH
  const strengthHeading = regionalSectionHeadings
    ? regionalSectionHeadings.strengthHeading
    : COMMON_CONTENT.strengthHeading;
  const strengthHtml = service.strengths
    .map(
      (st) => `
      <article class="strength-card">
        <span class="strength-num">${escapeHtml(st.num)}</span>
        <h3>${escapeHtml(st.title)}</h3>
        <p>${escapeHtml(st.desc)}</p>
      </article>`
    )
    .join('');

  // SECTION 10: TARGET
  const targetHeading = regionalSectionHeadings
    ? regionalSectionHeadings.targetHeading
    : substituteTokens(COMMON_CONTENT.targetHeading, tokens);
  const targetsHtml = service.targets
    .map(
      (t) => `
      <li class="target-card">
        <span class="target-check" aria-hidden="true">✓</span>
        <span>${escapeHtml(t)}</span>
      </li>`
    )
    .join('');

  // SECTION 11: PRICING
  const pricingHeading = regionalSectionHeadings
    ? regionalSectionHeadings.pricingHeading
    : substituteTokens(COMMON_CONTENT.pricingHeading, tokens);
  const pricingHtml = service.pricingFactors
    .map(
      (f, idx) => `
      <li class="pricing-card">
        <span class="pricing-num">0${idx + 1}</span>
        <strong>${escapeHtml(f)}</strong>
      </li>`
    )
    .join('');

  // SECTION 12: PROCESS
  const processHeading = regionalSectionHeadings
    ? regionalSectionHeadings.processHeading
    : `${service.name} 진행 과정`;
  const processHtml = service.processSteps
    .map(
      (step) => `
      <li class="process-item">
        <div class="process-marker">
          <span class="process-circle">${escapeHtml(step.num)}</span>
        </div>
        <div class="process-content">
          <h3>${escapeHtml(step.title)}</h3>
          <p>${escapeHtml(step.desc)}</p>
        </div>
      </li>`
    )
    .join('');

  // SECTION 13: FAQ
  const faqHeading = regionalSectionHeadings
    ? regionalSectionHeadings.faqHeading
    : substituteTokens(COMMON_CONTENT.faqHeading, tokens);
  const faqHtml = service.faqs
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

  // SECTIONS 14~16: HIERARCHICAL INTERNAL LINKS (No orphan pages, zero fabricated neighbors)
  // Shared single source of truth for BOTH related service image cards AND ItemList JSON-LD
  const siteOrigin = buildEnv?.siteOrigin || null;
  const relatedServicesData = SERVICES.filter((s) => s.slug !== service.slug).map((s) => {
    const targetPath = isRegional
      ? regionServicePath(region, s.slug, REGION_BY_ID)
      : servicePath(s.slug);
    return {
      name: s.name,
      relHref: url(targetPath),
      targetPath,
      ariaLabel: isRegional ? `${fullPlace} ${s.name}` : `틈새케어 ${s.name}`,
      image: s.ogImage,
      absUrl: siteOrigin ? buildAbsoluteUrl(siteOrigin, targetPath) : null,
      absImage: siteOrigin ? `${siteOrigin}/assets/${s.ogImage.path}` : null,
    };
  });

  const renderRelatedServiceCardsHtml = () =>
    `<div class="related-service-grid">
      ${relatedServicesData
        .map(
          (item) => `
          <a class="related-service-card" href="${item.relHref}" aria-label="${escapeHtml(item.ariaLabel)}">
            <div class="related-service-thumb">
              <img
                src="${asset(item.image.path)}"
                alt="${escapeHtml(item.image.alt)}"
                width="${item.image.width}"
                height="${item.image.height}"
                loading="lazy"
                decoding="async"
              >
            </div>
            <span class="related-service-name">${escapeHtml(item.name)}</span>
          </a>`
        )
        .join('')}
    </div>`;

  let linksSectionHtml = '';

  if (!isRegional) {
    // SERVICE REPRESENTATIVE PAGE: Cleanplanners-style Seoul / Incheon / Gyeonggi directory
    const metroRowsHtml = METRO_SIGUGUN_GROUPS.map((grp) => {
      const links = grp.regions
        .map(
          (r) =>
            `<a class="metro-pill-link" href="${url(regionServicePath(r, service.slug, REGION_BY_ID))}">${escapeHtml(r.shortName)} ${escapeHtml(service.name)}</a>`
        )
        .join('');
      return `
        <div id="coverage-${grp.metroKey}" class="metro-row">
          <div class="metro-label">
            <strong>${escapeHtml(grp.metroName)}</strong>
            <span>${grp.regions.length}개 지역</span>
          </div>
          <div class="metro-links">${links}</div>
        </div>`;
    }).join('');

    linksSectionHtml = `
      <section id="coverage" class="section section-white">
        <div class="container">
          <div class="section-head">
            <h2>지역별 ${escapeHtml(service.name)}</h2>
            <p class="section-sub">시공을 원하시는 지역을 선택해 자세한 안내를 확인해 보세요.</p>
          </div>
          <div class="metro-coverage-list">
            ${metroRowsHtml}
          </div>
          <div class="coverage-group coverage-more-box related-services-box">
            <h3>틈새케어의 다른 시공 서비스</h3>
            ${renderRelatedServiceCardsHtml()}
          </div>
        </div>
      </section>`;
  } else {
    // REGIONAL PAGE (시·군·구 or 일반구 or 읍·면·동)
    const groups = [];

    if (!isLocal) {
      // ① Child regions (일반구 for parent city, or 읍·면·동 for 구/시/군)
      const children = CHILDREN_BY_PARENT.get(region.regionId) || [];
      if (children.length > 0) {
        groups.push(`
          <div class="coverage-group">
            <h3>${escapeHtml(shortPlace)} ${escapeHtml(service.name)} 시공 지역 <span class="coverage-count">(${children.length})</span></h3>
            <div class="coverage-links">
              ${children
                .map(
                  (c) =>
                    `<a class="coverage-link" href="${url(regionServicePath(c, service.slug, REGION_BY_ID))}">${escapeHtml(c.shortName)} ${escapeHtml(service.name)}</a>`
                )
                .join('')}
            </div>
          </div>`);
      }

      // ② Same-region other 5 services (Image Cards)
      groups.push(`
        <div class="coverage-group related-services-box">
          <h3>${escapeHtml(shortPlace)}의 다른 시공 서비스</h3>
          ${renderRelatedServiceCardsHtml()}
        </div>`);

      // ③ Verified geometric neighbor 시·군·구 (only if verified neighbors exist)
      const nearbyTargets = (region.nearbyRegionIds || [])
        .map((id) => REGION_BY_ID.get(id))
        .filter((r) => r && r.regionId !== region.regionId);
      if (nearbyTargets.length > 0) {
        groups.push(`
          <div class="coverage-group">
            <h3>인근 지역 ${escapeHtml(service.name)}</h3>
            <div class="coverage-links">
              ${nearbyTargets
                .map(
                  (n) =>
                    `<a class="coverage-link" href="${url(regionServicePath(n, service.slug, REGION_BY_ID))}">${escapeHtml(n.fullName)} ${escapeHtml(service.name)}</a>`
                )
                .join('')}
            </div>
          </div>`);
      }

      // ④ Parent city (if general district) + Service Representative
      const upperLinks = [];
      if (region.parentId && REGION_BY_ID.has(region.parentId)) {
        const parentCity = REGION_BY_ID.get(region.parentId);
        upperLinks.push(
          `<a class="coverage-link" href="${url(regionServicePath(parentCity, service.slug, REGION_BY_ID))}">${escapeHtml(parentCity.fullName)} ${escapeHtml(service.name)}</a>`
        );
      }
      upperLinks.push(
        `<a class="coverage-link" href="${url(servicePath(service.slug))}">전체 ${escapeHtml(service.name)} 안내</a>`
      );
      groups.push(`
        <div class="coverage-group">
          <h3>상위 지역 및 전체 안내</h3>
          <div class="coverage-links">${upperLinks.join('')}</div>
        </div>`);
    } else {
      // LOCAL (읍·면·동) PAGE
      const parent = REGION_BY_ID.get(region.parentId);

      // ① Parent 시·군·구 + Service Representative
      const upperLinks = [];
      if (parent) {
        upperLinks.push(
          `<a class="coverage-link" href="${url(regionServicePath(parent, service.slug, REGION_BY_ID))}">${escapeHtml(parent.fullName)} ${escapeHtml(service.name)}</a>`
        );
        if (parent.parentId && REGION_BY_ID.has(parent.parentId)) {
          const grandParent = REGION_BY_ID.get(parent.parentId);
          upperLinks.push(
            `<a class="coverage-link" href="${url(regionServicePath(grandParent, service.slug, REGION_BY_ID))}">${escapeHtml(grandParent.fullName)} ${escapeHtml(service.name)}</a>`
          );
        }
      }
      upperLinks.push(
        `<a class="coverage-link" href="${url(servicePath(service.slug))}">전체 ${escapeHtml(service.name)} 안내</a>`
      );
      groups.push(`
        <div class="coverage-group">
          <h3>상위 지역 ${escapeHtml(service.name)} 안내</h3>
          <div class="coverage-links">${upperLinks.join('')}</div>
        </div>`);

      // ② Same-local other 5 services (Image Cards)
      groups.push(`
        <div class="coverage-group related-services-box">
          <h3>${escapeHtml(shortPlace)}의 다른 시공 서비스</h3>
          ${renderRelatedServiceCardsHtml()}
        </div>`);

      // ③ Verified geometric neighbors OR honest same-parent siblings
      const nearbyTargets = (region.nearbyRegionIds || [])
        .map((id) => REGION_BY_ID.get(id))
        .filter((r) => r && r.regionId !== region.regionId);
      if (nearbyTargets.length > 0) {
        groups.push(`
          <div class="coverage-group">
            <h3>인근 지역 ${escapeHtml(service.name)}</h3>
            <div class="coverage-links">
              ${nearbyTargets
                .map(
                  (n) =>
                    `<a class="coverage-link" href="${url(regionServicePath(n, service.slug, REGION_BY_ID))}">${escapeHtml(n.shortName)} ${escapeHtml(service.name)}</a>`
                )
                .join('')}
            </div>
          </div>`);
      } else if (parent) {
        const siblings = (CHILDREN_BY_PARENT.get(parent.regionId) || [])
          .filter((s) => s.regionId !== region.regionId)
          .slice(0, 6);
        if (siblings.length > 0) {
          const parentUnit = parent.regionType === 'COUNTY' ? '군' : parent.regionType === 'CITY' ? '시' : '구';
          groups.push(`
            <div class="coverage-group">
              <h3>같은 ${parentUnit}의 다른 시공 지역</h3>
              <div class="coverage-links">
                ${siblings
                  .map(
                    (s) =>
                      `<a class="coverage-link" href="${url(regionServicePath(s, service.slug, REGION_BY_ID))}">${escapeHtml(s.shortName)} ${escapeHtml(service.name)}</a>`
                  )
                  .join('')}
              </div>
            </div>`);
        }
      }
    }

    linksSectionHtml = `
      <section id="coverage" class="section section-white">
        <div class="container">
          <div class="coverage-wrap">
            ${groups.join('')}
          </div>
        </div>
      </section>`;
  }

  const bodyContent = `
    <!-- SECTION 02: SUBPAGE HERO -->
    <section class="sub-hero">
      <div class="container sub-hero-inner">
        <h1>${heroH1Html}</h1>
        ${heroKeywordsHtml}
        <p class="sub-hero-desc">${escapeHtml(service.heroSubtitle)}</p>
        <div class="sub-hero-cta">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">${escapeHtml(COMMON_CONTENT.phoneLabel)}</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(COMMON_CONTENT.kakaoLabel)}</a>
        </div>
      </div>
    </section>

    <!-- SECTION 03: INTRO (65% Left / 35% Right Consultation Card) -->
    <section class="section section-muted sub-intro-section">
      <div class="container">
        <div class="sub-intro-grid">
          <div class="sub-intro-body">
            <h2>${escapeHtml(introHeading)}</h2>
            <div class="sub-intro-copy">
              ${introParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
            </div>
          </div>
          <aside class="consult-card" aria-label="사진으로 간편하게 견적 상담">
            <h3>사진으로 간편하게 견적 상담</h3>
            <p class="consult-card-note">현장 주소와 사진을 보내주시면<br class="br-pc"> 대략적인 시공 비용을 안내해 드립니다.</p>
            <ul class="consult-prep-list">
              ${consultChecklist.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
            </ul>
            <div class="consult-card-actions">
              <a class="btn btn-primary" href="${contact.phoneHref}">전화 상담 ${contact.phone}</a>
              <a class="btn btn-kakao" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡 사진 견적</a>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- SECTIONS 04~07: SERVICE DETAILS (4 Alternating Image/Text Sections) -->
    ${detailsHtml}

    <!-- SECTION 08: UNIFIED 9-CASE BEFORE & AFTER -->
    ${beforeAfterHtml}

    <!-- SECTION 09: STRENGTH -->
    <section class="section section-muted">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(strengthHeading)}</h2>
        </div>
        <div class="strength-grid">
          ${strengthHtml}
        </div>
      </div>
    </section>

    <!-- SECTION 10: TARGET -->
    <section class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(targetHeading)}</h2>
        </div>
        <ul class="target-grid">
          ${targetsHtml}
        </ul>
      </div>
    </section>

    <!-- SECTION 11: PRICING -->
    <section class="section section-muted">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(pricingHeading)}</h2>
          <p class="section-sub">${escapeHtml(COMMON_CONTENT.priceNote)}</p>
          <p class="section-safety-note">사진은 안전하게 촬영할 수 있는 범위에서만 보내주세요. 직접 확인하기 어려운 곳은 상담할 때 말씀해 주세요.</p>
        </div>
        <ol class="pricing-grid">
          ${pricingHtml}
        </ol>
      </div>
    </section>

    <!-- SECTION 12: PROCESS -->
    <section class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(processHeading)}</h2>
        </div>
        <ol class="process-timeline">
          ${processHtml}
        </ol>
      </div>
    </section>

    <!-- SECTION 13: FAQ -->
    <section id="faq" class="section section-tint">
      <div class="container">
        <div class="faq-container">
          <div class="section-head">
            <h2>${escapeHtml(faqHeading)}</h2>
          </div>
          <div class="faq-list">
            ${faqHtml}
          </div>
        </div>
      </div>
    </section>

    <!-- SECTIONS 14~16: HIERARCHICAL INTERNAL LINKS -->
    ${linksSectionHtml}

    <!-- SECTION 17: FINAL CTA (CSS decorative background-image) -->
    <section id="contact" class="final-cta">
      <div class="container final-cta-inner">
        ${isRegional ? `<p class="final-cta-kicker">${escapeHtml(keyword)}</p>` : ''}
        <h2>${escapeHtml(regionalSectionHeadings ? regionalSectionHeadings.ctaTitle : service.ctaTitle)}</h2>
        <p>${escapeHtml(service.ctaDesc)}</p>
        <div class="final-cta-actions">
          <a class="btn btn-primary btn-lg" href="${contact.phoneHref}">전화 상담하기 ${contact.phone}</a>
          <a class="btn btn-kakao btn-lg" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(COMMON_CONTENT.kakaoLabel)}</a>
        </div>
      </div>
    </section>
  `;

  const jsonLdBlocks = [];
  if (siteOrigin && buildEnv?.isProductionIndexingEnabled) {
    jsonLdBlocks.push(
      buildBreadcrumbJsonLd({
        siteOrigin,
        trail: buildServiceBreadcrumbTrail({ service, region, regionById: REGION_BY_ID }),
      })
    );
    // Omit carousel ItemList on HOLD / noindex pages
    if (indexableInProd) {
      jsonLdBlocks.push(
        buildItemListJsonLd({
          siteOrigin,
          items: relatedServicesData.map((item) => ({
            name: item.name,
            image: item.absImage,
            url: item.absUrl,
          })),
        })
      );
    }
  }

  const html = renderLayout({
    pagePath,
    title: pageTitle,
    description: pageDescription,
    contact,
    robotsMeta,
    buildEnv,
    ogImage: service.ogImage,
    jsonLdBlocks,
    isHome: false,
    hasLocalBeforeAfter: true,
    hasLocalFaq: true,
    bodyContent,
  });

  return {
    pagePath,
    html,
    indexableInProd,
    meta: {
      pageId: isRegional ? `${region.regionId}__${service.code}` : `service__${service.code}`,
      regionId: isRegional ? region.regionId : '',
      serviceId: service.code,
      serviceName: service.name,
      regionType: isRegional ? region.regionType : 'SERVICE_REP',
      fullRegionName: fullPlace || '전국 대표',
      targetKeyword: keyword,
      urlPath: `/${pagePath}`,
      title: pageTitle,
      h1: rawH1,
      description: pageDescription,
      introHeading,
      introUpgradeStatus: introUpgrade.status,
      introParagraphs,
      contentStatus,
    },
  };
}
