/**
 * X counts "weighted" characters, not code points: CJK and emoji count 2, a URL
 * counts 23 whatever its length, everything else 1. Korean therefore stops at
 * 140. This mirrors twitter-text closely enough to reject early; X stays the
 * final authority and a 400 is surfaced with its detail.
 */

import { MAX_WEIGHTED, URL_WEIGHT } from './constants.js'
import { XError } from './http.js'

const URL_RE = /https?:\/\/[^\s<>"'`]+/giu
const CJK_RE = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const PICTO_RE = /\p{Extended_Pictographic}/u
const REGIONAL_RE = /[\u{1F1E6}-\u{1F1FF}]/u

const SEGMENTER = new Intl.Segmenter('ko', { granularity: 'grapheme' })

export function normalizeText(text) {
  return String(text ?? '').normalize('NFC')
}

function weighPlain(text) {
  if (text === '') return 0
  let total = 0
  for (const { segment } of SEGMENTER.segment(text)) {
    if (PICTO_RE.test(segment) || REGIONAL_RE.test(segment)) {
      total += 2
      continue
    }
    if (CJK_RE.test(segment)) {
      total += 2
      continue
    }
    total += 1
  }
  return total
}

/**
 * @returns {{weighted: number, remaining: number, urls: number, over: boolean, maxWeighted: number}}
 */
export function weighText(text, maxWeighted = MAX_WEIGHTED) {
  const value = normalizeText(text)
  let weighted = 0
  let cursor = 0
  let urls = 0
  for (const match of value.matchAll(URL_RE)) {
    weighted += weighPlain(value.slice(cursor, match.index))
    weighted += URL_WEIGHT
    urls += 1
    cursor = match.index + match[0].length
  }
  weighted += weighPlain(value.slice(cursor))
  return {
    weighted,
    remaining: maxWeighted - weighted,
    urls,
    over: weighted > maxWeighted,
    maxWeighted
  }
}

export function assertText(text, maxWeighted = MAX_WEIGHTED) {
  const value = normalizeText(text)
  if (value.trim() === '') throw new XError('EMPTY_POST', '글 본문이 비어 있습니다')
  const metrics = weighText(value, maxWeighted)
  if (metrics.over) {
    throw new XError(
      'TEXT_TOO_LONG',
      `X 글은 ${maxWeighted} 가중치까지입니다. 지금 ${metrics.weighted} (한글 기준 약 ${Math.floor(maxWeighted / 2)}자, 남은 ${Math.max(0, metrics.remaining)})`,
      { weighted: metrics.weighted, maxWeighted }
    )
  }
  return metrics
}
