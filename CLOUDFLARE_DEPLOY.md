# Cloudflare Workers Static Assets 배포 안내 (`teumsaecare-v2-261224`)

기존 Vercel(`vercel.json`) 운영 환경을 유지하면서 Cloudflare Workers Static Assets로 동일하게 빌드·배포하기 위한 설정 안내입니다.

## 1. 구성 요약
- 설정 파일: `wrangler.jsonc` (`assets.directory = "./dist"`, `html_handling = "none"`, `not_found_handling = "404-page"`)
- Worker 진입 파일: `cloudflare/worker.mjs`
  - `GET /` → `dist/index.html` 내부 매핑 (HTTP 200, 외부 리디렉션 없음)
  - 기존 `.html` URL 그대로 유지 (확장자 제거 리디렉션 없음)
  - `/rss.xml` → `application/rss+xml; charset=utf-8`, `/sitemap*.xml` → `application/xml; charset=utf-8`, `/robots.txt` → `text/plain; charset=utf-8`
  - 비운영 시험 호스트(`*.workers.dev`, `localhost` 등) → `X-Robots-Tag: noindex, nofollow` 자동 적용
  - 공식 운영 호스트(`www.teumsaeallcare.co.kr`) → 시험용 `X-Robots-Tag` 미적용, apex(`teumsaeallcare.co.kr`) 및 `http://` → `308`로 `https://www.teumsaeallcare.co.kr` 정규화(Query String 보존)
  - 정적 리소스(`/assets/*`, `/style.css`)는 Worker를 우회하여 Static Assets 직접 제공(무료 한도 절약)

## 2. Cloudflare Workers Builds (GitHub 연결) 등록값
- **GitHub Repository**: `wogus5695-ctrl/teumsaecare_V2_261224`
- **Worker Name**: `teumsaecare-v2-261224`
- **Production Branch**: `main`
- **시험 배포용 Branch**: `feature/cloudflare-workers`
- **Root Directory**: `/` (프로젝트 루트)
- **Build Command**: `npm run build`
- **Deploy Command**: `npx wrangler deploy`
- **Node.js Version**: `20` 이상 (`NODE_VERSION=20` 또는 `22`)
- **Static Assets Directory**: `./dist` (`wrangler.jsonc`에 정의됨)

> `wrangler.jsonc`에 별도 `build.command`를 넣지 않아 Cloudflare 대시보드 Build Command(`npm run build`)와 중복 빌드가 발생하지 않습니다.

## 3. Build Variables vs Runtime Variables
`src/config/site.mjs`의 `resolveBuildEnv()`는 빌드 시점 환경변수를 읽습니다. 반드시 **Workers Builds → Build Variables**에 등록합니다(Worker Runtime Variables 아님).

- **Build Variables (필수/운영용)**
  - `SITE_ORIGIN`: `https://www.teumsaeallcare.co.kr`
  - `ENABLE_INDEXING`: `true`
  - `NAVER_SITE_VERIFICATION`: 기존 네이버 소유 확인 값 (비공개, 코드 하드코딩 금지)
  - `GOOGLE_SITE_VERIFICATION`: 기존 구글 소유 확인 값 (사용 중인 경우)
- **Worker Runtime Variables**: 없음 (추가 설정 불필요)

## 4. 로컬 검증 명령
```bash
npm run cf:dev
npm run cf:dry-run
```

## Cloudflare Workers Test Deployment

- Deployment branch: feature/cloudflare-workers
- Deployment method: Cloudflare Workers Builds
- Build command: npm run build
- Deploy command: npx wrangler deploy
- Node.js version: 24.14.0
- Production domain migration: Pending
- Existing Vercel production: Preserved
