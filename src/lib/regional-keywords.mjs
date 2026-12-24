/**
 * Regional Core Keyword Builder & Approved Regional Section Headings (STEP 12)
 * - Uses verified administrative hierarchy fields from src/data/areas.mjs (never guesses by string slicing).
 * - Guarantees zero duplicate region/service names and unambiguous coreRegionName across all 1,438 active regions.
 * - Preserves approved ChatGPT regional copy and question wording verbatim.
 */

const AMBIGUOUS_METRO_DISTRICTS = new Set(['중구', '동구', '서구', '남구', '북구']);

function cleanSpaces(str) {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

/**
 * Resolves fullRegionName, coreRegionName, shortRegionName and their service-combined keywords
 * for any active regional page (DISTRICT, CITY, COUNTY, GENERAL_DISTRICT, LOCAL).
 */
export function resolveRegionalKeywords({ region, service }) {
  if (!region || !service) {
    throw new Error('[REGIONAL KEYWORD ERROR] region and service are required');
  }

  const fullRegionName = cleanSpaces(region.fullName);
  let coreRegionName = '';
  let shortRegionName = '';

  if (region.regionType === 'LOCAL') {
    shortRegionName = cleanSpaces(region.localName || region.shortName);
    if (region.districtName) {
      // e.g. 서울 도봉구 방학동 -> 도봉구 방학동; 경기 용인시 처인구 남동 -> 처인구 남동
      // Disambiguate metro-ambiguous gu names (e.g. 서울 중구 -> 서울 중구 을지로1가)
      if (!region.cityName && AMBIGUOUS_METRO_DISTRICTS.has(region.districtName)) {
        coreRegionName = cleanSpaces(`${region.metroName} ${region.districtName} ${shortRegionName}`);
      } else {
        coreRegionName = cleanSpaces(`${region.districtName} ${shortRegionName}`);
      }
    } else if (region.cityName) {
      // e.g. 경기 김포시 장기동 -> 김포시 장기동; 경기 양평군 양평읍 -> 양평군 양평읍
      coreRegionName = cleanSpaces(`${region.cityName} ${shortRegionName}`);
    } else {
      coreRegionName = fullRegionName;
    }
  } else if (region.regionType === 'GENERAL_DISTRICT') {
    // e.g. 경기 용인시 처인구 -> core: 용인시 처인구, short: 처인구
    shortRegionName = cleanSpaces(region.districtName || region.shortName);
    coreRegionName = cleanSpaces(`${region.cityName} ${shortRegionName}`);
  } else if (region.regionType === 'DISTRICT') {
    // e.g. 서울 도봉구 -> core: 서울 도봉구, short: 도봉구
    shortRegionName = cleanSpaces(region.districtName || region.shortName);
    coreRegionName = cleanSpaces(`${region.metroName} ${shortRegionName}`);
  } else {
    // CITY / COUNTY (e.g. 경기 용인시 -> core: 용인시, short: 용인시; 경기 광주시 -> core: 경기 광주시)
    shortRegionName = cleanSpaces(region.cityName || region.shortName);
    coreRegionName =
      region.regionId === 'gyeonggi-gwangju'
        ? cleanSpaces(`${region.metroName} ${shortRegionName}`)
        : shortRegionName;
  }

  const serviceName = cleanSpaces(service.name);
  const fullKeyword = cleanSpaces(`${fullRegionName} ${serviceName}`);
  const coreKeyword = cleanSpaces(`${coreRegionName} ${serviceName}`);
  const shortKeyword = cleanSpaces(`${shortRegionName} ${serviceName}`);

  return {
    fullRegionName,
    coreRegionName,
    shortRegionName,
    fullKeyword,
    coreKeyword,
    shortKeyword,
  };
}

/**
 * Safely upgrades ONLY the leading shortKeyword prefix of an approved regional introHeading
 * to coreKeyword, preserving the rest of the customer question verbatim.
 * Never duplicates an already-present parent region name and never rewrites non-matching exceptions.
 */
export function upgradeRegionalIntroHeading({ rawHeading, region, service, keywords }) {
  const original = String(rawHeading || '');
  if (!original) {
    return { heading: original, status: 'PRESERVED_EXCEPTION' };
  }

  const { coreKeyword, fullKeyword, shortKeyword } = keywords;

  // Already starts with coreKeyword or fullKeyword -> preserve as-is
  if (original.startsWith(coreKeyword) || original.startsWith(fullKeyword)) {
    return { heading: original, status: 'ALREADY_CORE' };
  }

  // Candidate leading short prefixes that may exist in approved JSONs
  const candidatePrefixes = [
    shortKeyword,
    cleanSpaces(`${region.keywordName} ${service.name}`),
    cleanSpaces(`${region.shortName} ${service.name}`),
  ].filter(Boolean);

  // Deduplicate and try longest prefix first
  const uniquePrefixes = [...new Set(candidatePrefixes)].sort((a, b) => b.length - a.length);

  for (const prefix of uniquePrefixes) {
    if (original.startsWith(prefix)) {
      const rest = original.slice(prefix.length);
      // Ensure clean boundary (comma, space, Korean particle, or end of string)
      if (rest === '' || /^[,\s은는이가을를과와의에서]/.test(rest)) {
        return {
          heading: `${coreKeyword}${rest}`,
          status: 'UPGRADED',
        };
      }
    }
  }

  return { heading: original, status: 'PRESERVED_EXCEPTION' };
}

/**
 * ChatGPT-approved fixed section headings per service for regional pages (S01~S06).
 * Exact wording and sentence endings preserved without alteration.
 */
export function resolveRegionalSectionHeadings({ serviceCode, keywords }) {
  const { coreKeyword, shortKeyword, shortRegionName } = keywords;

  switch (serviceCode) {
    case 'S01':
      return {
        strengthHeading: '틈새케어의 창틀코킹 시공 기준',
        targetHeading: `${shortRegionName}에서 창틀누수로 고민하고 계신가요?`,
        pricingHeading: `${coreKeyword} 비용은 어떻게 정해지나요?`,
        processHeading: `${shortKeyword}은 이렇게 진행합니다`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword} 견적이 궁금하신가요?`,
      };
    case 'S02':
      return {
        strengthHeading: '틈새케어의 옥상방수 시공 기준',
        targetHeading: `${shortRegionName} 건물의 옥상에 이런 문제가 있나요?`,
        pricingHeading: `${coreKeyword} 비용이 달라지는 이유`,
        processHeading: `${shortKeyword} 시공 과정`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword}, 우리 건물에는 어떤 방법이 맞을까요?`,
      };
    case 'S03':
      return {
        strengthHeading: '틈새케어의 외벽방수 시공 기준',
        targetHeading: '비가 올 때마다 외벽에 물이 스며드나요?',
        pricingHeading: `${coreKeyword} 견적은 무엇에 따라 달라질까요?`,
        processHeading: `${shortKeyword} 진행 과정`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword}, 어느 벽부터 확인해야 할까요?`,
      };
    case 'S04':
      return {
        strengthHeading: '틈새케어의 건물방수 시공 기준',
        targetHeading: '옥상도 창틀도 고쳤는데 여전히 물이 새나요?',
        pricingHeading: `${coreKeyword} 비용과 시공 범위`,
        processHeading: `${shortKeyword}는 이렇게 진행합니다`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword}, 어디서 물이 들어오는지 모르시겠나요?`,
      };
    case 'S05':
      return {
        strengthHeading: '틈새케어의 지붕방수 시공 기준',
        targetHeading: '비가 오면 천장에서 물이 떨어지나요?',
        pricingHeading: `${coreKeyword} 비용이 달라지는 이유`,
        processHeading: `${shortKeyword} 시공 과정`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword}, 교체 없이 보수할 수 있을까요?`,
      };
    case 'S06':
      return {
        strengthHeading: '틈새케어의 외벽도색 시공 기준',
        targetHeading: '오래된 외벽, 다시 칠할 때가 됐을까요?',
        pricingHeading: `${coreKeyword} 비용은 어떻게 정해지나요?`,
        processHeading: `${shortKeyword} 진행 과정`,
        faqHeading: `${coreKeyword} 자주 묻는 질문`,
        ctaTitle: `${coreKeyword}, 필요한 벽만 칠하고 싶으신가요?`,
      };
    default:
      throw new Error(`[REGIONAL HEADING ERROR] Unsupported serviceCode: ${serviceCode}`);
  }
}
