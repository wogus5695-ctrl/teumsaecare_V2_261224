import { CONTACT_PROFILES, resolveRobotsMeta } from '../config/site.mjs';
import { HERO_MAIN_IMAGE } from '../data/media.mjs';
import { PRIVACY_POLICY } from '../data/privacy.mjs';
import { homePath, privacyPath, escapeHtml } from '../lib/routes.mjs';
import { buildBreadcrumbJsonLd } from '../lib/structured-data.mjs';
import { renderLayout } from './layout.mjs';

function renderBlock(block) {
  if (block.type === 'h3') {
    return `<h3>${escapeHtml(block.text)}</h3>`;
  }
  if (block.type === 'ul') {
    return `<ul class="privacy-list">${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
  }
  if (block.type === 'effective') {
    return `<p class="privacy-effective-date"><strong>${escapeHtml(block.text)}</strong></p>`;
  }
  return `<p>${escapeHtml(block.text)}</p>`;
}

export function renderPrivacyPage({ buildEnv }) {
  const pagePath = privacyPath();
  const contact = CONTACT_PROFILES.CT01;
  const robotsMeta = resolveRobotsMeta({ pageType: 'PRIVACY' }, buildEnv);

  const siteOrigin = buildEnv?.siteOrigin || null;
  const jsonLdBlocks = [];
  if (siteOrigin && buildEnv?.isProductionIndexingEnabled) {
    jsonLdBlocks.push(
      buildBreadcrumbJsonLd({
        siteOrigin,
        trail: [
          { name: '홈', pagePath: homePath() },
          { name: '개인정보 처리방침', pagePath },
        ],
      })
    );
  }

  const introHtml = PRIVACY_POLICY.introParagraphs
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n          ');

  const articlesHtml = PRIVACY_POLICY.articles
    .map(
      (art) => `
        <section class="privacy-article">
          <h2>${escapeHtml(art.heading)}</h2>
          ${art.blocks.map(renderBlock).join('\n          ')}
        </section>`
    )
    .join('');

  const bodyContent = `
    <article class="privacy-page">
      <div class="container privacy-container">
        <header class="privacy-header">
          <h1>${escapeHtml(PRIVACY_POLICY.h1)}</h1>
          <p class="privacy-meta">시행일: <time datetime="${escapeHtml(PRIVACY_POLICY.effectiveDateIso)}">${escapeHtml(PRIVACY_POLICY.effectiveDateDisplay)}</time></p>
          <div class="privacy-intro">
            ${introHtml}
          </div>
        </header>

        <div class="privacy-body">
          ${articlesHtml}
        </div>
      </div>
    </article>
  `;

  return renderLayout({
    pagePath,
    title: PRIVACY_POLICY.title,
    description: PRIVACY_POLICY.description,
    contact,
    robotsMeta,
    buildEnv,
    ogImage: HERO_MAIN_IMAGE,
    jsonLdBlocks,
    isHome: false,
    hasLocalBeforeAfter: false,
    hasLocalFaq: false,
    bodyContent,
  });
}
