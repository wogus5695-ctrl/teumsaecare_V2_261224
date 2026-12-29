/**
 * Cloudflare Workers Static Assets entry for teumsaecare-v2-261224.
 * - Preserves exact .html URLs (html_handling = "none") and Vercel cleanUrls:false parity.
 * - Maps GET/HEAD / internally to /index.html without external redirect.
 * - Preserves 404.html with HTTP 404 (no SPA fallback / no Soft 404).
 * - Adds X-Robots-Tag: noindex, nofollow on non-official test hosts (*.workers.dev, localhost)
 *   while never applying test noindex headers to www.teumsaeallcare.co.kr.
 * - Canonicalizes teumsaeallcare.co.kr and http://www.teumsaeallcare.co.kr -> https://www.teumsaeallcare.co.kr
 *   preserving pathname and query string (official domain only).
 * - Emits minimal privacy-safe structured logs for Workers Logs (no PII/cookies/query strings).
 */

const OFFICIAL_HOST = 'www.teumsaeallcare.co.kr';
const OFFICIAL_APEX_HOST = 'teumsaeallcare.co.kr';

function classifyBot(userAgent) {
  const ua = String(userAgent || '').toLowerCase();
  if (!ua) return 'HUMAN_OR_UNKNOWN';
  if (ua.includes('yeti')) return 'YETI_CANDIDATE';
  if (ua.includes('googlebot')) return 'GOOGLEBOT_CANDIDATE';
  if (/(bot|crawler|spider|slurp|bingpreview|daum|kakaotalk-scrap)/i.test(ua)) return 'OTHER_BOT';
  return 'HUMAN_OR_UNKNOWN';
}

function classifyAssetKind(pathname) {
  if (pathname === '/' || pathname.endsWith('.html')) return 'HTML';
  if (pathname === '/robots.txt') return 'ROBOTS';
  if (pathname.endsWith('.xml')) return 'XML';
  if (pathname === '/favicon.ico') return 'FAVICON';
  return 'OTHER';
}

function logObservation({ host, pathname, method, status, botClass, assetKind }) {
  if (assetKind === 'OTHER' && status !== 404) return;
  console.log(
    JSON.stringify({
      event: 'cf_seo_request',
      ts: new Date().toISOString(),
      host,
      path: pathname,
      method,
      status,
      bot_class: botClass,
      asset_kind: assetKind,
    })
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase();
    const pathname = url.pathname;
    const method = request.method;
    const isOfficialHost = hostname === OFFICIAL_HOST;
    const botClass = classifyBot(request.headers.get('user-agent'));
    const assetKind = classifyAssetKind(pathname);

    // 1. Canonical redirect ONLY for official domain apex or HTTP
    if (
      hostname === OFFICIAL_APEX_HOST ||
      (isOfficialHost && url.protocol === 'http:')
    ) {
      const target = `https://${OFFICIAL_HOST}${pathname}${url.search}`;
      logObservation({ host: hostname, pathname, method, status: 308, botClass, assetKind });
      return new Response(null, {
        status: 308,
        headers: { Location: target },
      });
    }

    // 2. Internal root mapping: GET/HEAD / -> /index.html (HTTP 200, URL stays /)
    let assetRequest = request;
    if (pathname === '/') {
      const indexUrl = new URL('/index.html', url.origin);
      assetRequest = new Request(indexUrl.toString(), {
        method,
        headers: request.headers,
      });
    }

    let response = await env.ASSETS.fetch(assetRequest);

    // 3. Explicit 404.html handling with HTTP 404 (no Soft 404 / no SPA fallback)
    if (response.status === 404) {
      const notFoundUrl = new URL('/404.html', url.origin);
      const notFoundRes = await env.ASSETS.fetch(
        new Request(notFoundUrl.toString(), {
          method: method === 'HEAD' ? 'HEAD' : 'GET',
        })
      );
      const headers = new Headers(notFoundRes.ok ? notFoundRes.headers : response.headers);
      if (notFoundRes.ok) {
        headers.set('Content-Type', 'text/html; charset=utf-8');
      }
      if (!isOfficialHost) {
        headers.set('X-Robots-Tag', 'noindex, nofollow');
      } else {
        headers.delete('X-Robots-Tag');
      }
      logObservation({ host: hostname, pathname, method, status: 404, botClass, assetKind });
      return new Response(method === 'HEAD' ? null : (notFoundRes.ok ? notFoundRes.body : response.body), {
        status: 404,
        headers,
      });
    }

    // 4. Preserve exact response body and enforce Content-Type / host-specific indexing headers
    const headers = new Headers(response.headers);

    if (pathname === '/rss.xml') {
      headers.set('Content-Type', 'application/rss+xml; charset=utf-8');
    } else if (pathname === '/sitemap.xml' || /^\/sitemap-[^/]+\.xml$/i.test(pathname)) {
      headers.set('Content-Type', 'application/xml; charset=utf-8');
    } else if (pathname === '/robots.txt') {
      headers.set('Content-Type', 'text/plain; charset=utf-8');
    }

    if (!isOfficialHost) {
      headers.set('X-Robots-Tag', 'noindex, nofollow');
    } else {
      headers.delete('X-Robots-Tag');
    }

    logObservation({
      host: hostname,
      pathname,
      method,
      status: response.status,
      botClass,
      assetKind,
    });

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
