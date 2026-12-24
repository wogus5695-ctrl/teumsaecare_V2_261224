import { BEFORE_AFTER_CASES } from '../data/media.mjs';
import { escapeHtml } from '../lib/routes.mjs';

const INITIAL_CASE_ID_BY_SERVICE = {
  'window-caulking': 'CASE_05',
  'rooftop-waterproofing': 'CASE_04',
  'roof-waterproofing': 'CASE_02',
  'exterior-painting': 'CASE_01',
  'exterior-wall-waterproofing': 'CASE_05',
  'building-waterproofing': 'CASE_05',
};

/**
 * Shared 9-Case Before & After Interactive Comparison Component
 * - Used identically on Main Homepage and all Service/Regional pages.
 * - Pre-selects a matching service case when available without relabeling original work titles.
 * - Reuses central image paths with lazy loading; unselected full-size images are not preloaded.
 */
export function renderBeforeAfterSection({
  asset,
  serviceSlug = null,
  heading = '틈새케어 실제 시공 전후 비교',
  subText = '창틀코킹부터 옥상방수, 지붕방수, 외벽도색까지 실제 작업 전후의 모습을 직접 비교해 보세요.',
}) {
  const targetId = serviceSlug ? INITIAL_CASE_ID_BY_SERVICE[serviceSlug] : null;
  const initialIdx = Math.max(
    0,
    targetId ? BEFORE_AFTER_CASES.findIndex((c) => c.id === targetId) : 0
  );
  const initialCase = BEFORE_AFTER_CASES[initialIdx];

  const caseButtonsHtml = BEFORE_AFTER_CASES.map(
    (c, idx) => `
      <button
        type="button"
        class="ba-case-btn${idx === initialIdx ? ' is-active' : ''}"
        data-ba-select="${idx}"
        data-work-title="${escapeHtml(c.workTitle)}"
        data-before-src="${asset(c.beforePath)}"
        data-after-src="${asset(c.afterPath)}"
        data-before-alt="${escapeHtml(c.beforeAlt)}"
        data-after-alt="${escapeHtml(c.afterAlt)}"
        aria-pressed="${idx === initialIdx ? 'true' : 'false'}"
      >
        <span class="ba-thumb-wrap">
          <img
            src="${asset(c.afterPath)}"
            alt="${escapeHtml(c.workTitle)} 시공 후 미리보기"
            width="160"
            height="120"
            loading="lazy"
            decoding="async"
          >
        </span>
        <span class="ba-case-meta">
          <strong>${escapeHtml(c.workTitle)}</strong>
        </span>
      </button>`
  ).join('');

  return `
    <section id="before-after" class="section section-white">
      <div class="container">
        <div class="section-head">
          <h2>${escapeHtml(heading)}</h2>
          <p class="section-sub">${escapeHtml(subText)}</p>
        </div>

        <div class="ba-showcase">
          <div class="ba-stage-col">
            <div class="ba-stage-header">
              <strong id="ba-current-title">${escapeHtml(initialCase.workTitle)}</strong>
              <span class="ba-drag-hint">좌우로 움직여 비교</span>
            </div>
            <div class="ba-viewer" data-ba-viewer style="--ba-pos: 50%;">
              <img
                id="ba-img-after"
                class="ba-img ba-img-after"
                src="${asset(initialCase.afterPath)}"
                alt="${escapeHtml(initialCase.afterAlt)}"
                width="${initialCase.width}"
                height="${initialCase.height}"
                loading="lazy"
                decoding="async"
              >
              <div class="ba-before-layer">
                <img
                  id="ba-img-before"
                  class="ba-img ba-img-before"
                  src="${asset(initialCase.beforePath)}"
                  alt="${escapeHtml(initialCase.beforeAlt)}"
                  width="${initialCase.width}"
                  height="${initialCase.height}"
                  loading="lazy"
                  decoding="async"
                >
              </div>
              <span class="ba-badge ba-badge-before">시공 전</span>
              <span class="ba-badge ba-badge-after">시공 후</span>
              <div class="ba-divider" aria-hidden="true">
                <span class="ba-handle">↔</span>
              </div>
              <input
                type="range"
                class="ba-range"
                min="0"
                max="100"
                value="50"
                aria-label="시공 전후 비교 슬라이더"
              >
            </div>
          </div>

          <div class="ba-selector-col">
            <p class="ba-selector-title">작업별 시공 사례 (${BEFORE_AFTER_CASES.length}건)</p>
            <div class="ba-case-list" role="group" aria-label="시공 전후 사례 목록">
              ${caseButtonsHtml}
            </div>
          </div>
        </div>
      </div>
    </section>`;
}
