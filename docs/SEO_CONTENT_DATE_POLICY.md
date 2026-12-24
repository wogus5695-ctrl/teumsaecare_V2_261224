# 틈새케어 V3 — SEO 콘텐츠 날짜(lastmod) 및 시공사례 RSS 운영 정책

## 1. 최초 구축 및 운영 공개 기준일
- `INITIAL_BASELINE_DATE`: `2026-12-24` (한국 시간 `Asia/Seoul`, `YYYY-MM-DD`)
- 모든 날짜는 Git에 추적되는 소스 파일(`src/data/seo-dates.mjs`, `src/data/portfolio/*.json`)에서만 관리한다.
- 빌드 시각(`new Date()`), Vercel 배포 시각, 파일 수정 시각(`mtime`)을 `lastmod`나 RSS 날짜로 사용하지 않는다.

## 2. `lastmod` 유지 조건 (날짜를 변경하지 않음)
- GitHub Push, Vercel Redeploy, 단순 빌드 재실행
- CSS 디자인·색상·폰트·버튼·여백·정렬·모바일 반응형·줄바꿈 교정
- 단순 오탈자 교정, 슬라이더 동작 수정, JS 성능 개선
- 이미지 용량 최적화 또는 동일 이미지의 포맷 변경
- 공통 Footer 디자인·메뉴 스타일 변경
- RSS 생성 기능 추가 자체, 사이트맵 출력 형식 개선 자체

## 3. `lastmod` 변경 조건 (실제 변경일 반영)
- 신규 웹페이지 최초 공개 (`publishedAt`)
- 주요 본문 원고의 실질적인 변경 및 보강
- 지역 특화 원고 추가·보강
- 실제 시공사례 신규 공개 또는 기존 시공사례 본문 보강
- 실제 현장 사진 및 설명 추가
- 서비스 시공 방식·핵심 안내·주요 내부링크 구조·구조화 데이터의 실질적 변경

## 4. 개별 URL 날짜 수정 방법
- `src/data/seo-dates.mjs`의 `PAGE_LASTMOD_OVERRIDES`에 `dist` 기준 상대 경로와 `YYYY-MM-DD`를 추가한다.
  - 예: `'service-window-caulking.html': '2026-12-28'`
  - 예: `'areas/seoul-dobong/window-caulking/banghakdong.html': '2026-12-29'`
- `resolvePageLastmod()`는 개별 override, 서비스 공통 변경일, `publishedAt`, `modifiedAt` 중 가장 최근 유효 날짜를 선택하므로 오래된 기록이 최신 변경을 덮어쓰지 않는다.

## 5. 서비스 공통 원고 변경 시 처리 방법
- 특정 서비스의 공통 본문/시공 방식이 실질적으로 수정되어 해당 서비스의 대표 페이지와 전체 지역 페이지에 함께 영향이 있을 때만 `src/data/seo-dates.mjs`의 `SERVICE_CONTENT_LASTMOD`에 해당 서비스 코드(`S01`~`S06`)와 변경일을 기록한다.

## 6. 신규 시공사례 등록 방법
1. 기존에 없는 신규 사진이라면 `assets/`에 추가하고 `src/data/media.mjs`의 `BEFORE_AFTER_CASES`에 `caseId`를 등록한다.
2. `src/data/portfolio/{slug}.json`을 추가하고 `status: "PUBLISHED"`, 실제 최초 공개일 `publishedAt: "YYYY-MM-DD"`, `modifiedAt: "YYYY-MM-DD"`를 기록한다.
3. 템플릿·빌드 코드를 수정할 필요 없이 `node build.mjs` 실행만으로 다음 항목이 자동 반영된다:
   - 상세 HTML, 목록 카드, 카테고리 카운트, 관련 서비스 링크, 연락처, Self Canonical
   - `sitemap-portfolio.xml`, `sitemap.xml`의 해당 사이트맵 `lastmod`
   - `rss.xml`, 시공사례 목록 `lastmod`, 신규 상세 페이지 `publishedAt`/`lastmod`
4. 관계없는 기존 지역 페이지(8,628개)와 기존 시공사례의 날짜는 그대로 유지된다.

## 7. 기존 시공사례 수정 방법
- 해당 `src/data/portfolio/{slug}.json`의 본문을 수정하고 `modifiedAt`만 실제 수정일(`YYYY-MM-DD`)로 갱신한다.
- **`publishedAt`은 최초 공개일이므로 변경하지 않는다.** (RSS `<pubDate>` 유지, `<lastBuildDate>` 및 사이트맵 `lastmod`만 갱신)

## 8. URL 삭제 및 비공개(`DRAFT`) 전환 시 처리 방법
- 시공사례를 삭제하거나 `status: "DRAFT"`로 전환하면 남은 항목 중 가장 최신 날짜가 과거로 돌아갈 수 있다.
- 이를 방지하기 위해 `src/data/seo-dates.mjs`에서 다음 3곳에 실제 변경일을 기록한다:
  - `PORTFOLIO_LIST_CONTENT_LASTMOD`
  - `SITEMAP_STRUCTURAL_LASTMOD['sitemap-portfolio.xml']`
  - `RSS_FEED_STRUCTURAL_LASTMOD`
- 일반 지역/서비스 사이트맵에서 URL이 제거되거나 구조가 바뀐 경우에도 `SITEMAP_STRUCTURAL_LASTMOD[파일명]`에 실제 변경일을 기록한다.

## 9. RSS 2.0 자동 생성 방식 (`src/lib/rss.mjs`)
- 운영 색인 허용 모드(`SITE_ORIGIN` + `ENABLE_INDEXING=true`)에서 `dist/rss.xml`을 자동 생성한다.
- 대상: `status === "PUBLISHED"`이며 미래 날짜가 아닌 시공사례 상세 페이지 최신 최대 20건.
- 제외: 메인, 서비스 대표, 지역별 8,628개 페이지, 시공사례 목록 페이지, `DRAFT`, 미래 예약 게시물.
- `rss.xml` 자체는 웹페이지 사이트맵(`sitemap-*.xml`)에 포함하지 않으며, 모든 운영 HTML `<head>`에 `<link rel="alternate" type="application/rss+xml" ...>`를 자동 출력한다.
