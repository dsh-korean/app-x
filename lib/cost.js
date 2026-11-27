/**
 * X bills per resource read and per request written. These are the official
 * pay-per-use rates (docs.x.com/x-api/getting-started/pricing, checked 2026-11-27).
 * Numbers here are estimates for the preview; X's console is the final word.
 */

import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const PRICES = {
  'post.read': 0.005,
  'user.read': 0.010,
  'owned.read': 0.001,
  'like.read': 0.001,
  'post.create': 0.015,
  'post.create.link': 0.200,
  'post.delete': 0.010,
  'media.metadata': 0.005,
  // The price list has no separate charge for uploads; metadata is the paid call.
  'media.upload': 0
}

const URL_PATTERN = /https?:\/\/[^\s]+/iu

export function hasUrl(text) {
  return typeof text === 'string' && URL_PATTERN.test(text)
}

/** Writes cost more when the text carries a link: $0.200 instead of $0.015. */
export function priceKeyFor(endpoint, input = {}) {
  if (endpoint?.price === 'post.create' && hasUrl(input?.body?.text)) return 'post.create.link'
  return endpoint?.price
}

export function estimate(endpoint, input = {}, { owned = false } = {}) {
  const key = priceKeyFor(endpoint, input)
  const unit = PRICES[key] ?? 0
  if (endpoint?.method !== 'GET') {
    const units = 1
    return {
      usd: Number((unit * units).toFixed(4)),
      units,
      basis: key,
      note: key === 'post.create.link' ? '본문에 링크가 있어 링크 단가가 적용됩니다' : undefined
    }
  }
  const hasList = endpoint?.query?.max_results !== undefined
  const units = hasList
    ? Number(input?.query?.max_results ?? endpoint.query.max_results)
    : 1
  const readKey = owned && PRICES[key] !== undefined ? 'owned.read' : key
  return {
    usd: Number((PRICES[readKey] * units).toFixed(4)),
    units,
    basis: readKey,
    note: owned ? '내 계정 데이터라 Owned Read 단가를 적용했습니다' : undefined
  }
}

export function charge(endpoint, response, { owned = false, input = {} } = {}) {
  if (endpoint?.method !== 'GET') {
    const key = priceKeyFor(endpoint, input)
    const usd = PRICES[key] ?? 0
    return { usd: Number(usd.toFixed(4)), units: 1, basis: key }
  }
  const list = Array.isArray(response?.data) ? response.data : response?.data === undefined ? [] : [response.data]
  const units = Number(response?.meta?.result_count ?? list.length)
  const key = owned ? 'owned.read' : (PRICES[endpoint?.price] !== undefined ? endpoint.price : 'post.read')
  return {
    usd: Number(((PRICES[key] ?? 0) * units).toFixed(4)),
    units,
    basis: key
  }
}

function localDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function localMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Append-only spend ledger. One line per successful call; never carries tokens. */
export class Ledger {
  constructor(dir, { now = () => new Date() } = {}) {
    this.dir = dir
    this.path = join(dir, 'ledger.ndjson')
    this.now = now
    this.entries = []
    this.loaded = false
  }

  async load() {
    if (this.loaded) return this.entries
    this.loaded = true
    try {
      const text = await readFile(this.path, 'utf8')
      this.entries = text
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => {
          try {
            return JSON.parse(line)
          } catch {
            return null
          }
        })
        .filter((entry) => entry !== null)
    } catch {
      this.entries = []
    }
    return this.entries
  }

  async add(entry) {
    await this.load()
    const row = { ...entry, at: entry.at ?? this.now().toISOString() }
    this.entries.push(row)
    await mkdir(this.dir, { recursive: true })
    await appendFile(this.path, `${JSON.stringify(row)}\n`, { mode: 0o600 })
    return row
  }

  async totals() {
    await this.load()
    const now = this.now()
    const day = localDay(now)
    const month = localMonth(now)
    let today = 0
    let monthTotal = 0
    for (const entry of this.entries) {
      const usd = Number(entry?.usd ?? 0)
      if (!Number.isFinite(usd)) continue
      const at = typeof entry?.at === 'string' ? new Date(entry.at) : null
      if (at === null || Number.isNaN(at.getTime())) continue
      if (localMonth(at) !== month) continue
      monthTotal += usd
      if (localDay(at) === day) today += usd
    }
    return { today: Number(today.toFixed(4)), month: Number(monthTotal.toFixed(4)) }
  }
}

/** Warns at a share of the monthly budget; blocks writes only when hardStop is on. */
export class Budget {
  constructor({ ledger, monthlyUsd = 10, warnAt = 0.8, hardStop = false }) {
    this.ledger = ledger
    this.monthlyUsd = Number.isFinite(Number(monthlyUsd)) ? Number(monthlyUsd) : 10
    this.warnAt = warnAt
    this.hardStop = hardStop === true
  }

  async check(usd = 0, { write = false } = {}) {
    const { month } = await this.ledger.totals()
    const limit = this.monthlyUsd
    const projected = Number((month + usd).toFixed(4))
    const remaining = Number(Math.max(0, limit - month).toFixed(4))
    const unlimited = limit <= 0
    const over = !unlimited && projected > limit
    const warn = !unlimited && (over || projected >= limit * this.warnAt)
    return {
      allowed: unlimited ? true : !(this.hardStop && write && over),
      spent: month,
      limit,
      remaining,
      projected,
      warn,
      over,
      hardStop: this.hardStop
    }
  }
}
