/**
 * The single execution path: cache -> auth -> HTTP -> charge -> ledger.
 * Tools call run(id, input); they never build headers or prices themselves.
 */

import { ENDPOINTS } from './endpoints.js'
import { cacheKey } from './cache.js'
import { charge, estimate } from './cost.js'
import { XError } from './http.js'

function pickOwned(endpoint, input, auth) {
  if (input?.owned === true) return true
  if (input?.owned === false) return false
  const userId = typeof auth?.userId === 'function' ? auth.userId() : undefined
  const handle = typeof auth?.handle === 'function' ? auth.handle() : undefined
  const pathId = input?.params?.id
  if (userId !== undefined && pathId !== undefined && String(pathId) === String(userId)) return true
  const pathName = input?.params?.username
  if (handle !== undefined && pathName !== undefined && String(pathName).toLowerCase() === String(handle).toLowerCase()) {
    return true
  }
  return false
}

export function createExecutor({ http, auth, cache, ledger, budget, endpoints = ENDPOINTS }) {
  return async function run(id, input = {}) {
    const endpoint = endpoints[id]
    if (endpoint === undefined) throw new XError('UNKNOWN_ENDPOINT', `unknown endpoint: ${id}`)

    const key = endpoint.cacheMs > 0 && input.form === undefined ? cacheKey(id, input) : null
    if (key !== null && input.skipCache !== true) {
      const hit = cache.get(key)
      if (hit !== undefined) return { ...hit, costUsd: 0, cached: true }
    }

    // Writes are checked before the request so a hard budget stop never spends.
    if (endpoint.method !== 'GET') {
      const planned = estimate(endpoint, input, { owned: pickOwned(endpoint, input, auth) })
      const verdict = await budget.check(planned.usd, { write: true })
      if (!verdict.allowed) {
        throw new XError(
          'BUDGET_EXCEEDED',
          `이번 달 예산 $${verdict.limit}을 넘습니다 (사용 $${verdict.spent}). 개발자 콘솔에서 예산을 늘리거나 설정에서 하드 스톱을 끄세요.`,
          { spent: verdict.spent, limit: verdict.limit }
        )
      }
    }

    const send = async (token) => http.request(endpoint, {
      params: input.params,
      query: input.query,
      body: input.body,
      form: input.form,
      token,
      timeoutMs: input.timeoutMs
    })

    let token = await auth.ensure()
    let response
    try {
      response = await send(token)
    } catch (error) {
      if (error?.code !== 'UNAUTHORIZED') throw error
      token = await auth.refresh(true)
      response = await send(token)
    }

    const owned = pickOwned(endpoint, input, auth)
    const charged = charge(endpoint, response, { owned, input })
    const verdict = await budget.check(charged.usd, { write: endpoint.method !== 'GET' })
    await ledger.add({
      endpoint: id,
      usd: charged.usd,
      units: charged.units,
      basis: charged.basis
    })

    const result = {
      data: response.data,
      meta: response.meta,
      includes: response.includes,
      costUsd: charged.usd,
      cached: false
    }
    if (verdict.warn) {
      result.budgetWarning = {
        spent: verdict.spent,
        limit: verdict.limit,
        remaining: verdict.remaining,
        message: `이번 달 예상 지출 $${verdict.projected} / 예산 $${verdict.limit}`
      }
    }
    if (key !== null) cache.set(key, result, endpoint.cacheMs)
    return result
  }
}
