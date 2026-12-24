/**
 * Korean Particle Helper & Strict Template Variable Substitution
 */

const PARTICLE_MAP = {
  '을/를': ['을', '를'],
  '이/가': ['이', '가'],
  '은/는': ['은', '는'],
  '과/와': ['과', '와'],
  '으로/로': ['으로', '로'],
};

/**
 * Returns the appropriate Korean particle for a Hangul word based on its final consonant (받침).
 * Handles ㄹ batchim exception for '으로/로' (e.g. 서울 -> 서울로).
 * Does not guess particles for non-Hangul endings (English/numbers).
 */
export function selectParticle(word, pair) {
  const options = PARTICLE_MAP[pair];
  if (!options) {
    throw new Error(`Unsupported Korean particle pair: ${pair}`);
  }
  const trimmed = String(word || '').trim();
  if (!trimmed) return '';
  const lastCode = trimmed.charCodeAt(trimmed.length - 1);
  // Hangul Syllables block: U+AC00 (44032) ~ U+D7A3 (55203)
  if (lastCode < 0xac00 || lastCode > 0xd7a3) {
    return options[0];
  }
  const jongseong = (lastCode - 0xac00) % 28;
  if (pair === '으로/로') {
    // No batchim (0) or ㄹ batchim (8) -> '로', otherwise '으로'
    return jongseong === 0 || jongseong === 8 ? '로' : '으로';
  }
  return jongseong > 0 ? options[0] : options[1];
}

export function withParticle(word, pair) {
  return `${word}${selectParticle(word, pair)}`;
}

/**
 * Substitutes approved template tokens: {지역}, {전체지역}, {서비스}, {키워드}.
 * Throws an error if any token is missing a value or remains unsubstituted.
 */
export function substituteTokens(template, tokens = {}) {
  let result = String(template ?? '');
  const map = {
    '{지역}': tokens.region,
    '{전체지역}': tokens.fullRegion,
    '{서비스}': tokens.service,
    '{키워드}': tokens.keyword,
  };

  for (const [placeholder, value] of Object.entries(map)) {
    if (result.includes(placeholder)) {
      if (value === undefined || value === null || String(value).trim() === '') {
        throw new Error(`[TOKEN ERROR] Empty value for placeholder ${placeholder} in "${template}"`);
      }
      result = result.replaceAll(placeholder, String(value).trim());
    }
  }

  const leftover = result.match(/\{[^}]+\}/g);
  if (leftover) {
    throw new Error(`[TOKEN ERROR] Unsubstituted token(s) ${leftover.join(', ')} in "${result}"`);
  }
  return result;
}
