/** Small in-memory TTL cache. X already deduplicates billing; this saves latency. */

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const keys = Object.keys(value).sort()
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
}

export function cacheKey(id, input = {}) {
  return `${id}|${stableStringify({ params: input.params ?? {}, query: input.query ?? {}, body: input.body ?? null })}`
}

export class Cache {
  constructor({ max = 200, now = Date.now } = {}) {
    this.max = max
    this.now = now
    this.entries = new Map()
  }

  get(key) {
    const hit = this.entries.get(key)
    if (hit === undefined) return undefined
    if (hit.expiresAt <= this.now()) {
      this.entries.delete(key)
      return undefined
    }
    // Refresh recency so the least recently used entry is evicted first.
    this.entries.delete(key)
    this.entries.set(key, hit)
    return hit.value
  }

  set(key, value, ttlMs) {
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) return
    if (this.entries.has(key)) this.entries.delete(key)
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs })
    while (this.entries.size > this.max) {
      const oldest = this.entries.keys().next().value
      this.entries.delete(oldest)
    }
  }

  clear() {
    this.entries.clear()
  }

  get size() {
    return this.entries.size
  }
}
