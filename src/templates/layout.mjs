import { SITE_CONFIG, CONTACT_PROFILES } from '../config/site.mjs';
import { SERVICES } from '../data/services.mjs';
import { createPathHelpers, homePath, privacyPath, servicePath, portfolioListPath, escapeHtml } from '../lib/routes.mjs';
import { buildAbsoluteUrl } from '../lib/seo-files.mjs';
import { renderJsonLdScript } from '../lib/structured-data.mjs';
import { HERO_MAIN_IMAGE } from '../data/media.mjs';

/**
 * Shared HTML Document Layout (Header, Main, Footer, PC Floating CTA, Mobile Fixed Bottom CTA)
 * - Emits a single <meta name="robots"> directive driven by central buildEnv & indexing policy.
 * - Emits Self Canonical, OG, Twitter, and Search Verification tags ONLY when official SITE_ORIGIN is active.
 */
export function renderLayout({
  pagePath,
  title,
  description,
  contact,
  robotsMeta = 'noindex,nofollow',
  buildEnv = null,
  ogImage = null,
  ogImagePath = null,
  jsonLdBlocks = [],
  isHome = false,
  hasLocalBeforeAfter = isHome,
  hasLocalFaq = true,
  preloadHeroImage = null,
  bodyContent,
}) {
  const { url, asset } = createPathHelpers(pagePath);
  const homeUrl = url(homePath());
  const privacyHref = url(privacyPath());
  const portfolioHref = url(portfolioListPath()).replace(/index\.html$/, '');
  const siteOrigin = buildEnv?.siteOrigin || null;
  const canonical = siteOrigin ? buildAbsoluteUrl(siteOrigin, pagePath) : null;
  const rssHref = buildEnv?.isProductionIndexingEnabled && siteOrigin ? `${siteOrigin}/rss.xml` : null;
  const naverVerification = isHome
    ? buildEnv?.naverSiteVerification || SITE_CONFIG.naverSiteVerification
    : null;
  const resolvedOg =
    ogImage && ogImage.path
      ? ogImage
      : ogImagePath
        ? { path: ogImagePath, width: null, height: null, alt: title }
        : HERO_MAIN_IMAGE;
  const ogImageUrl = siteOrigin ? `${siteOrigin}/assets/${resolvedOg.path}` : null;
  const ogImageAlt = resolvedOg.alt || title;
  const jsonLdHtml =
    canonical && Array.isArray(jsonLdBlocks) && jsonLdBlocks.length > 0
      ? jsonLdBlocks.map((block) => renderJsonLdScript(block)).join('\n  ')
      : '';
  const aboutHref = isHome ? '#about' : `${homeUrl}#about`;
  const servicesHref = isHome ? '#services' : `${homeUrl}#services`;
  const casesHref = portfolioHref || './';
  const faqHref = hasLocalFaq ? '#faq' : `${homeUrl}#faq`;

  const serviceDropdownLinks = SERVICES.map(
    (s) =>
      `<li><a href="${url(servicePath(s.slug))}">${escapeHtml(s.name)}</a></li>`
  ).join('');

  const footerServiceLinks = SERVICES.map(
    (s) =>
      `<li><a href="${url(servicePath(s.slug))}">${escapeHtml(s.name)}</a></li>`
  ).join('');

  const { primary, operator } = SITE_CONFIG.businessEntities;

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="${escapeHtml(robotsMeta)}">
  ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : ''}
  ${rssHref ? `<link rel="alternate" type="application/rss+xml" title="틈새케어 시공사례" href="${escapeHtml(rssHref)}">` : ''}
  ${canonical ? `<meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(SITE_CONFIG.brandName)}">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}">
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}">${resolvedOg.width ? `\n  <meta property="og:image:width" content="${resolvedOg.width}">` : ''}${resolvedOg.height ? `\n  <meta property="og:image:height" content="${resolvedOg.height}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">` : ''}
  ${naverVerification ? `<meta name="naver-site-verification" content="${escapeHtml(naverVerification)}" />` : ''}
  ${buildEnv?.googleSiteVerification ? `<meta name="google-site-verification" content="${escapeHtml(buildEnv.googleSiteVerification)}">` : ''}
  ${jsonLdHtml}
  <link rel="icon" type="image/svg+xml" href="${asset('icon.svg')}">
  <link rel="icon" type="image/png" sizes="32x32" href="${asset('icon-32x32.png')}">
  <link rel="shortcut icon" href="${asset('favicon.ico')}">
  <link rel="apple-touch-icon" href="${asset('apple-touch-icon.png')}">
  ${preloadHeroImage ? `<link rel="preload" as="image" href="${asset(preloadHeroImage)}">` : ''}
  <link rel="stylesheet" href="${url('style.css')}">
</head>
<body id="top">
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand-logo" href="${homeUrl}" aria-label="${SITE_CONFIG.brandName} 홈으로 이동">
        <img src="${asset('icon.svg')}" alt="${SITE_CONFIG.brandName} 심볼" width="28" height="28">
        <span>${SITE_CONFIG.brandName}</span>
      </a>

      <nav class="desktop-nav" aria-label="주요 메뉴">
        <ul class="nav-list">
          <li><a href="${aboutHref}">회사소개</a></li>
          <li class="nav-dropdown">
            <a href="${servicesHref}" class="nav-dropdown-trigger" aria-haspopup="true" aria-expanded="false">
              시공 서비스
              <svg class="chevron-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </a>
            <ul class="dropdown-menu" aria-label="시공 서비스 목록">
              ${serviceDropdownLinks}
            </ul>
          </li>
          <li><a href="${casesHref}">시공사례</a></li>
          <li><a href="${faqHref}">자주 묻는 질문</a></li>
        </ul>
      </nav>

      <div class="header-actions">
        <a class="btn-header-phone" href="${contact.phoneHref}">
          <span class="btn-label-sub">전화 상담</span>
          <strong>${contact.phone}</strong>
        </a>
        <a class="btn-header-kakao" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">
          카카오톡 상담
        </a>
      </div>

      <div class="mobile-header-actions">
        <a class="btn-mobile-quick-call" href="${contact.phoneHref}" aria-label="전화 상담 ${contact.phone}">전화 상담</a>
        <button type="button" class="menu-toggle" aria-label="메뉴 열기" aria-expanded="false" aria-controls="mobile-drawer">
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>
    </div>

    <div id="mobile-drawer" class="mobile-drawer" hidden>
      <div class="mobile-drawer-inner">
        <ul class="mobile-nav-list">
          <li><a href="${aboutHref}" data-close-menu>회사소개</a></li>
          <li>
            <a href="${servicesHref}" data-close-menu>시공 서비스</a>
            <ul class="mobile-sub-list">
              ${serviceDropdownLinks}
            </ul>
          </li>
          <li><a href="${casesHref}" data-close-menu>시공사례</a></li>
          <li><a href="${faqHref}" data-close-menu>자주 묻는 질문</a></li>
        </ul>
        <div class="mobile-drawer-cta">
          <a class="btn btn-primary" href="${contact.phoneHref}">전화 상담 ${contact.phone}</a>
          <a class="btn btn-kakao" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">카카오톡 상담</a>
        </div>
      </div>
    </div>
  </header>

  <main>
    ${bodyContent}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <a class="footer-brand" href="${homeUrl}">
            <img src="${asset('icon.svg')}" alt="${SITE_CONFIG.brandName} 심볼" width="26" height="26">
            <span>${SITE_CONFIG.brandName}</span>
          </a>
          <p class="footer-desc">${SITE_CONFIG.tagline}</p>
          <div class="footer-contact-list">
            <p>
              <span>대표 상담</span>
              <a href="${CONTACT_PROFILES.CT01.phoneHref}">${CONTACT_PROFILES.CT01.phone}</a>
            </p>
            <p>
              <span>카카오톡 상담</span>
              <a href="${SITE_CONFIG.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">틈새케어 채널 바로가기</a>
            </p>
            <details class="footer-details">
              <summary>방수·외벽도색 상담번호 보기 <span class="footer-chevron" aria-hidden="true">⌄</span></summary>
              <div class="footer-details-body">
                <span>방수·외벽도색 상담</span>
                <a href="${CONTACT_PROFILES.CT02.phoneHref}">${CONTACT_PROFILES.CT02.phone}</a>
              </div>
            </details>
          </div>
        </div>

        <div class="footer-links-col">
          <p class="footer-col-title">시공 서비스</p>
          <ul>
            ${footerServiceLinks}
          </ul>
        </div>

        <div class="footer-links-col">
          <p class="footer-col-title">빠른 안내</p>
          <ul>
            <li><a href="${aboutHref}">회사소개</a></li>
            <li><a href="${casesHref}">시공 전후 사례</a></li>
            <li><a href="${faqHref}">자주 묻는 질문</a></li>
            <li><a href="${homeUrl}">메인 홈</a></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <div class="footer-business">
          <p>${primary.roleLabel}: ${primary.businessName} | 대표: ${primary.representativeName} | 사업자등록번호: ${primary.businessNumber}</p>
          <p class="footer-business-address">주소: ${primary.address}</p>
          <details class="footer-details footer-operator-details">
            <summary>웹사이트 운영 사업자 정보 보기 <span class="footer-chevron" aria-hidden="true">⌄</span></summary>
            <div class="footer-details-body">
              <p>${operator.roleLabel}: ${operator.businessName} | 대표: ${operator.representativeName} | 사업자등록번호: ${operator.businessNumber}</p>
              <p class="footer-business-address">주소: ${operator.address}</p>
            </div>
          </details>
        </div>
        <div class="footer-bottom-meta">
          <a href="${privacyHref}" class="footer-privacy-link">개인정보 처리방침</a>
          <p class="footer-copy">&copy; ${SITE_CONFIG.brandName}. All rights reserved.</p>
        </div>
      </div>
    </div>
  </footer>

  <!-- PC Right Floating Consultation UI (Compact Icon + Single-line Label) -->
  <aside class="pc-floating-cta" aria-label="빠른 상담 메뉴">
    <a class="floating-btn floating-phone" href="${contact.phoneHref}" aria-label="전화 상담 ${contact.phone}">
      <svg class="floating-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span class="floating-label">전화 상담</span>
    </a>
    <a class="floating-btn floating-kakao" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer" aria-label="카카오톡 사진 견적 상담">
      <svg class="floating-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.62 6.72-.2.74-.73 2.68-.84 3.1-.13.52.19.51.4.37.16-.11 2.6-1.77 3.65-2.49.7.1 1.43.16 2.17.16 5.52 0 10-3.58 10-8s-4.48-8-10-8z" fill="currentColor"/>
      </svg>
      <span class="floating-label">사진 견적</span>
    </a>
    <a class="floating-btn floating-top" href="#top" aria-label="맨 위로 이동">
      <svg class="floating-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 19V5m0 0l-6 6m6-6l6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span class="floating-label">TOP</span>
    </a>
  </aside>

  <!-- Mobile Fixed Bottom Consultation Bar -->
  <div class="mobile-bottom-cta" role="region" aria-label="모바일 빠른 상담">
    <a class="mobile-cta-phone" href="${contact.phoneHref}">
      <span>전화 상담</span>
      <strong>${contact.phone}</strong>
    </a>
    <a class="mobile-cta-kakao" href="${contact.kakaoConsultUrl}" target="_blank" rel="noopener noreferrer">
      <span>카카오톡 상담</span>
    </a>
  </div>

  <script src="${asset('main.js')}" defer></script>
</body>
</html>`;
}
