/** Post body assembly and the one-shot preview plan that confirm consumes. */

import { randomUUID } from 'node:crypto'

import { PREVIEW_TTL_MS } from './constants.js'
import { XError } from './http.js'

/**
 * Only the fields this plugin supports: text, a reply target, media ids and who
 * may reply. Quote posts need Enterprise, so they are not built here.
 */
export function buildCreateBody({ text, replyTo, mediaIds, replySettings } = {}) {
  const body = { text: String(text ?? '') }
  if (typeof replyTo === 'string' && replyTo !== '') {
    body.reply = { in_reply_to_tweet_id: replyTo }
  }
  if (Array.isArray(mediaIds) && mediaIds.length > 0) {
    body.media = { media_ids: mediaIds }
  }
  if (typeof replySettings === 'string' && replySettings !== '') {
    body.reply_settings = replySettings
  }
  return body
}

/** One preview id, one post. Expired or reused ids force a fresh preview. */
export class PendingPosts {
  constructor({ ttlMs = PREVIEW_TTL_MS, now = Date.now } = {}) {
    this.ttlMs = ttlMs
    this.now = now
    this.plans = new Map()
  }

  put(plan) {
    this.prune()
    const id = randomUUID()
    this.plans.set(id, { ...plan, id, createdAt: this.now() })
    return id
  }

  take(id) {
    this.prune()
    const plan = this.plans.get(id)
    if (plan === undefined) {
      throw new XError('CONFIRM_REQUIRED', '미리 보기가 만료됐거나 없습니다. 미리 보기를 다시 만들어 주세요')
    }
    this.plans.delete(id)
    return plan
  }

  get(id) {
    this.prune()
    return this.plans.get(id)
  }

  prune() {
    const limit = this.now() - this.ttlMs
    for (const [id, plan] of this.plans) {
      if (plan.createdAt < limit) this.plans.delete(id)
    }
  }

  get size() {
    return this.plans.size
  }
}
