import { homePath, servicePath, regionServicePath } from './routes.mjs';
import { buildAbsoluteUrl } from './seo-files.mjs';

/**
 * Structured Data (JSON-LD) Generator for Naver Search Carousel & Breadcrumbs
 * - ItemList / ListItem: strictly follows Naver Search Advisor carousel guide.
 * - BreadcrumbList: reflects real existing URL hierarchy without fabricating intermediate URLs.
 * - Safe JSON-LD serialization escaping `<` as `\u003c`.
 */

function assertOfficialOrigin(siteOrigin) {
  if (!siteOrigin || !/^https:\/\//i.test(siteOrigin)) {
    throw new Error(`[JSON-LD ERROR] Official HTTPS siteOrigin required, got: ${String(siteOrigin)}`);
  }
  return siteOrigin.replace(/\/+$/, '');
}

export function renderJsonLdScript(schemaObj) {
  const safeJson = JSON.stringify(schemaObj, null, 2).replaceAll('<', '\\u003c');
  return `<script type="application/ld+json">\n${safeJson}\n</script>`;
}

/**
 * Builds an ItemList JSON-LD object for search carousels.
 * Validates unique absolute HTTPS urls & images, continuous 1..N positions, and non-empty names.
 */
export function buildItemListJsonLd({ siteOrigin, items }) {
  const origin = assertOfficialOrigin(siteOrigin);
  if (!Array.isArray(items) || items.length < 2) {
    throw new Error('[JSON-LD ERROR] ItemList requires at least 2 items');
  }

  const seenUrls = new Set();
  const seenImages = new Set();

  const itemListElement = items.map((entry, idx) => {
    const name = String(entry.name || '').trim();
    const url = entry.url;
    const image = entry.image;

    if (!name) {
      throw new Error(`[JSON-LD ERROR] ItemList item ${idx + 1} missing name`);
    }
    if (!url || !url.startsWith(`${origin}/`)) {
      throw new Error(`[JSON-LD ERROR] ItemList item ${idx + 1} invalid url: ${String(url)}`);
    }
    if (!image || !image.startsWith(`${origin}/`)) {
      throw new Error(`[JSON-LD ERROR] ItemList item ${idx + 1} invalid image: ${String(image)}`);
    }
    if (seenUrls.has(url)) {
      throw new Error(`[JSON-LD ERROR] Duplicate url in ItemList: ${url}`);
    }
    if (seenImages.has(image)) {
      throw new Error(`[JSON-LD ERROR] Duplicate image in ItemList: ${image}`);
    }
    seenUrls.add(url);
    seenImages.add(image);

    return {
      '@type': 'ListItem',
      position: idx + 1,
      name,
      image,
      url,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement,
  };
}

/**
 * Builds a BreadcrumbList JSON-LD object from a verified trail of `{ name, pagePath }`.
 */
export function buildBreadcrumbJsonLd({ siteOrigin, trail }) {
  const origin = assertOfficialOrigin(siteOrigin);
  if (!Array.isArray(trail) || trail.length < 2) {
    throw new Error('[JSON-LD ERROR] BreadcrumbList requires at least 2 trail items');
  }

  const seenUrls = new Set();
  const itemListElement = trail.map((step, idx) => {
    const name = String(step.name || '').trim();
    const itemUrl = buildAbsoluteUrl(origin, step.pagePath);
    if (!name) {
      throw new Error(`[JSON-LD ERROR] Breadcrumb step ${idx + 1} missing name`);
    }
    if (seenUrls.has(itemUrl)) {
      throw new Error(`[JSON-LD ERROR] Duplicate url in BreadcrumbList: ${itemUrl}`);
    }
    seenUrls.add(itemUrl);

    return {
      '@type': 'ListItem',
      position: idx + 1,
      name,
      item: itemUrl,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement,
  };
}

/**
 * Builds the exact real-URL breadcrumb trail for Service Representative and Regional pages.
 * Automatically handles 2-level (구/시/군 -> 동) and 3-level (경기도 시 -> 일반구 -> 동) hierarchies.
 */
export function buildServiceBreadcrumbTrail({ service, region = null, regionById = null }) {
  const trail = [
    { name: '홈', pagePath: homePath() },
    { name: service.name, pagePath: servicePath(service.slug) },
  ];

  if (!region) {
    return trail;
  }

  // Collect ancestor chain from top-most region down to current region
  const chain = [];
  let cursor = region;
  const guard = new Set();
  while (cursor && !guard.has(cursor.regionId)) {
    guard.add(cursor.regionId);
    chain.unshift(cursor);
    cursor = cursor.parentId && regionById ? regionById.get(cursor.parentId) || null : null;
  }

  chain.forEach((node, idx) => {
    // Top-level administrative node uses fullName (e.g. '서울 도봉구', '경기 용인시');
    // nested child nodes use shortName (e.g. '방학동', '수지구', '풍덕천동').
    const placeLabel = idx === 0 ? node.fullName : node.shortName;
    trail.push({
      name: `${placeLabel} ${service.name}`,
      pagePath: regionServicePath(node, service.slug, regionById),
    });
  });

  return trail;
}
