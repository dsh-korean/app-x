/** One HTTP path for every X call: URL building, timeouts, and problem+json mapping. */

import { API_BASE, READ_TIMEOUT_MS } from './constants.js'

export class XError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = 'XError'
    this.code = code
    Object.assign(this, extra)
  }
}

export function problemMessage(json, fallback) {
  if (typeof json?.detail === 'string' && json.detail.trim() !== '') return json.detail
  if (typeof json?.title === 'string' && json.title.trim() !== '') return json.title
  if (Array.isArray(json?.errors) && json.errors.length > 0) {
    const text = json.errors.map((item) => item?.message).filter(Boolean).join('; ')
    if (text !== '') return text
  }
  return fallback
}

/** Seconds until the window resets, from `x-rate-limit-reset` (unix seconds). */
export function rateLimitWaitMs(headers, now = Date.now()) {
  const raw = headers?.get?.('x-rate-limit-reset')
  const reset = Number(raw)
  if (!Number.isFinite(reset) || reset <= 0) return 60_000
  return Math.max(1_000, reset * 1_000 - now)
}

export function buildUrl(base, path, params = {}, query = {}) {
  let resolved = path
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      throw new XError('MISSING_PARAM', `missing path parameter: ${name}`)
    }
    resolved = resolved.replace(`:${name}`, encodeURIComponent(String(value)))
  }
  if (/:[A-Za-z_][A-Za-z0-9_]*/u.test(resolved)) {
    throw new XError('MISSING_PARAM', `missing path parameter in ${path}`)
  }
  const url = new URL(base + resolved)
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    url.searchParams.set(name, String(value))
  }
  return url
}

function toError(response, json) {
  const status = response.status
  const message = problemMessage(json, `X API ${status}`)
  if (status === 401) return new XError('UNAUTHORIZED', message, { status })
  if (status === 429) {
    return new XError('RATE_LIMITED', message, {
      status,
      waitMs: rateLimitWaitMs(response.headers)
    })
  }
  if (status === 403) return new XError('FORBIDDEN', message, { status, detail: message })
  if (status === 404) return new XError('NOT_FOUND', message, { status, detail: message })
  return new XError('HTTP_ERROR', message, { status, detail: message })
}

export class Http {
  constructor({ fetchImpl = globalThis.fetch, base = API_BASE, timeoutMs = READ_TIMEOUT_MS, now = Date.now } = {}) {
    this.fetchImpl = fetchImpl
    this.base = base
    this.timeoutMs = timeoutMs
    this.now = now
  }

  /**
   * @param {object} endpoint an ENDPOINTS entry
   * @param {{params?: object, query?: object, body?: object, form?: FormData,
   *          token?: string, timeoutMs?: number, skipCache?: boolean}} input
   */
  async request(endpoint, input = {}) {
    const query = { ...(endpoint.query ?? {}), ...(input.query ?? {}) }
    const url = buildUrl(this.base, endpoint.path, input.params ?? {}, query)
    const timeoutMs = input.timeoutMs ?? endpoint.timeoutMs ?? this.timeoutMs
    const headers = {}
    if (typeof input.token === 'string' && input.token !== '') {
      headers.Authorization = `Bearer ${input.token}`
    }
    const init = { method: endpoint.method, headers, signal: AbortSignal.timeout(timeoutMs) }
    if (input.form !== undefined) {
      init.body = input.form
    } else if (input.body !== undefined) {
      headers['Content-Type'] = 'application/json'
      init.body = JSON.stringify(input.body)
    }

    let response
    try {
      response = await this.fetchImpl(url, init)
    } catch (error) {
      throw new XError('NETWORK_ERROR', `could not reach X: ${error?.message ?? error}`, { cause: error })
    }

    const text = await response.text()
    let json = {}
    if (text.trim() !== '') {
      try {
        json = JSON.parse(text)
      } catch {
        json = { detail: text.slice(0, 400) }
      }
    }
    if (!response.ok) throw toError(response, json)
    return {
      data: json.data,
      meta: json.meta,
      includes: json.includes,
      status: response.status
    }
  }
}
