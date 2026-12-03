import { ENDPOINTS } from './endpoints.js'
import { PRICES, estimate } from './cost.js'
import { XError } from './http.js'
import {
  compactPosts,
  compactUser,
  renderJson,
  renderPosts,
  renderPreview,
  renderUser
} from './format.js'
import { buildCreateBody } from './post.js'
import { planMedia, uploadImages } from './media.js'
import { assertText } from './text.js'
import { MAX_IMAGES, MAX_WEIGHTED, READ_TIMEOUT_MS, WRITE_TIMEOUT_MS } from './constants.js'

const KNOWN_ERRORS = new Set([
  'NOT_CONNECTED',
  'TOKEN_EXPIRED',
  'MISSING_CLIENT_ID',
  'OAUTH_DENIED',
  'OAUTH_CODE_MISSING',
  'OAUTH_STATE_MISMATCH',
  'OAUTH_FAILED',
  'RATE_LIMITED',
  'FORBIDDEN',
  'INSUFFICIENT_CREDITS',
  'NOT_FOUND',
  'BUDGET_EXCEEDED',
  'CONFIRM_REQUIRED',
  'EMPTY_POST',
  'TEXT_TOO_LONG',
  'MEDIA_LIMIT',
  'IMAGE_PATH_REQUIRED',
  'IMAGE_TOO_LARGE',
  'IMAGE_TYPE_UNSUPPORTED',
  'IMAGE_READ_FAILED',
  'MEDIA_UPLOAD_FAILED',
  'ALT_TOO_LONG',
  'INVALID_POST_ID',
  'INVALID_HANDLE',
  'NOT_OWN_POST',
  'POST_WRITE_FAILED',
  'EMPTY_QUERY'
])

function errorResult(error) {
  if (error?.code === 'RATE_LIMITED') {
    const waitMs = Number(error.waitMs ?? 60_000)
    return {
      ok: false,
      code: 'RATE_LIMITED',
      message: `X 요청 한도에 걸렸습니다. 약 ${Math.ceil(waitMs / 1000)}초 뒤에 다시 시도해 주세요`,
      waitMs
    }
  }
  if (error?.code === 'FORBIDDEN' && /credit|balance|payment/iu.test(String(error?.message ?? ''))) {
    return {
      ok: false,
      code: 'INSUFFICIENT_CREDITS',
      message: 'X API 크레딧이 부족합니다. console.x.com에서 충전해 주세요'
    }
  }
  if (KNOWN_ERRORS.has(error?.code)) {
    const result = { ok: false, code: error.code, message: error.message }
    if (error.preview !== undefined) result.preview = error.preview
    if (error.retryPreviewId !== undefined) result.retryPreviewId = error.retryPreviewId
    if (error.weighted !== undefined) result.weighted = error.weighted
    return result
  }
  throw error
}

function tool({ name, description, parameters, render, execute, write = false, timeoutMs = READ_TIMEOUT_MS }) {
  return {
    name,
    description,
    parameters,
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: render(value) }]
    },
    timeoutMs,
    isConcurrencySafe: () => !write,
    async execute(args) {
      try {
        return await execute(args ?? {})
      } catch (error) {
        return errorResult(error)
      }
    }
  }
}

function clamp(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(number)))
}

/** Accept a bare snowflake id, an x.com status URL, or a twitter.com one. */
export function parsePostId(value) {
  const raw = String(value ?? '').trim()
  if (/^\d{1,25}$/u.test(raw)) return raw
  const match = /(?:x|twitter)\.com\/(?:[^/\s]+\/status|i\/status|i\/web\/status)\/(\d{1,25})/iu.exec(raw)
  if (match !== null) return match[1]
  throw new XError('INVALID_POST_ID', `X 글 주소나 숫자 ID가 아닙니다: ${raw}`)
}

export function parseHandle(value) {
  const raw = String(value ?? '').trim().replace(/^@/u, '')
  const fromUrl = /(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#]|$)/iu.exec(raw)
  const handle = fromUrl !== null ? fromUrl[1] : raw
  if (!/^[A-Za-z0-9_]{1,15}$/u.test(handle)) {
    throw new XError('INVALID_HANDLE', `X 핸들(사용자 아이디)이 아닙니다: ${raw}`)
  }
  return handle
}

/** `auto` keeps a Korean query Korean; explicit operators always win. */
export function withLanguage(query, mode = 'auto') {
  const value = String(query ?? '').trim()
  if (/\blang:/iu.test(value)) return value
  if (mode === 'ko') return `${value} lang:ko`
  if (mode === 'auto' && /[\u{AC00}-\u{D7A3}]/u.test(value)) return `${value} lang:ko`
  return value
}

export function createTools({ run, auth, pending, budget, audit, config = {} }) {
  const maxWeighted = Number(config.maxWeighted ?? MAX_WEIGHTED)

  async function myId() {
    // Prefer the id stored at login; only pay for `me` when it is missing.
    if (typeof auth.ensure === 'function') await auth.ensure()
    const own = auth.userId()
    if (typeof own === 'string' && own !== '') return own
    const me = await run('me', { skipCache: true })
    const id = String(me?.data?.id ?? '')
    if (id === '') throw new XError('NOT_CONNECTED', 'X 계정 정보를 읽지 못했습니다. 다시 연결해 주세요')
    return id
  }

  return [
    tool({
      name: 'x_status',
      description: 'Check the X (Twitter) connection: which handle is connected, when the OAuth token expires, and how much this plugin has spent today and this month. Costs nothing (reads local state only). Use it first when an X tool says the account is not connected. Use it for "X 연결 상태", "트위터 로그인 확인", "x status".',
      parameters: { type: 'object', additionalProperties: false, properties: {} },
      render: (value) => renderJson(value),
      async execute() {
        const status = await auth.status()
        const totals = await budget.ledger.totals()
        const verdict = await budget.check(0)
        return {
          ok: true,
          ...status,
          today: totals.today,
          month: totals.month,
          budget: {
            limit: verdict.limit,
            remaining: verdict.remaining,
            hardStop: verdict.hardStop,
            warn: verdict.warn
          }
        }
      }
    }),

    tool({
      name: 'x_profile',
      description: 'Read an X (Twitter) profile: handle, display name, bio, follower and post counts, verification. Omit actor for your own profile. Costs about $0.010 per profile read. Use it after x_search to inspect an account, or for "X 프로필", "트위터 계정 정보", "x profile @handle".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          actor: { type: 'string', description: 'Handle, @handle, or profile URL. Omit for your own profile.' }
        }
      },
      render: (value) => renderUser(value),
      async execute(args) {
        if (args.actor === undefined || String(args.actor).trim() === '') {
          const me = await run('me')
          return { ok: true, profile: compactUser(me.data), costUsd: me.costUsd }
        }
        const handle = parseHandle(args.actor)
        const result = await run('user', { params: { username: handle } })
        return { ok: true, profile: compactUser(result.data), costUsd: result.costUsd }
      }
    }),

    tool({
      name: 'x_timeline',
      description: 'Read your X (Twitter) home timeline in reverse chronological order (not the algorithmic For You feed). Requires a connected account. Costs about $0.005 per post returned. Returns up to 100 posts (default 20) with author, text, counts and URL. Use it for "X 타임라인", "트위터 홈", "x timeline".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          limit: { type: 'integer', minimum: 5, maximum: 100, description: 'Posts to return (default 20).' }
        }
      },
      render: (value) => renderPosts(value, 'timeline'),
      async execute(args) {
        const id = await myId()
        const limit = clamp(args.limit, 5, 100, 20)
        const result = await run('timeline', { params: { id }, query: { max_results: limit } })
        return { ok: true, ...compactPosts(result), costUsd: result.costUsd, cached: result.cached }
      }
    }),

    tool({
      name: 'x_mentions',
      description: 'Read posts that mention you on X (Twitter). This is the closest thing the X API offers to notifications: there is no notification endpoint, so likes, reposts and follows do not appear. Costs about $0.005 per post returned. Use it for "X 멘션", "트위터 알림", "누가 나를 불렀어", "x mentions".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          limit: { type: 'integer', minimum: 5, maximum: 100, description: 'Posts to return (default 20).' }
        }
      },
      render: (value) => renderPosts(value, 'mentions'),
      async execute(args) {
        const id = await myId()
        const limit = clamp(args.limit, 5, 100, 20)
        const result = await run('mentions', { params: { id }, query: { max_results: limit } })
        return {
          ok: true,
          ...compactPosts(result),
          costUsd: result.costUsd,
          note: 'X에는 알림 API가 없어 멘션만 보여 줍니다'
        }
      }
    }),

    tool({
      name: 'x_search',
      description: 'Search X (Twitter) posts from the last seven days. Costs about $0.005 per post returned: a 100-post search is about $0.50, so keep the limit small unless the user wants volume. Supports X operators such as from:, to:, lang:ko, has:links, -is:reply. languageMode auto adds lang:ko for a Korean query; ko forces it; any leaves language alone. Retweets are excluded unless includeRetweets is true. Use it for "X에서 검색", "트위터에서 찾아줘", "x search".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          query: { type: 'string', description: 'Search query. X operators are allowed.' },
          languageMode: { type: 'string', enum: ['auto', 'ko', 'any'], description: 'auto (default), ko, or any.' },
          limit: { type: 'integer', minimum: 10, maximum: 100, description: 'Posts to return (default 20). Minimum 10.' },
          includeRetweets: { type: 'boolean', description: 'Default false: add -is:retweet.' }
        },
        required: ['query']
      },
      render: (value) => renderPosts(value, 'search'),
      async execute(args) {
        const raw = String(args.query ?? '').trim()
        if (raw === '') throw new XError('EMPTY_QUERY', '검색어가 비어 있습니다')
        const limit = clamp(args.limit, 10, 100, 20)
        let query = withLanguage(raw, args.languageMode ?? 'auto')
        if (args.includeRetweets !== true && !/is:retweet/iu.test(query)) query = `${query} -is:retweet`
        const result = await run('search', { query: { query, max_results: limit } })
        const compact = compactPosts(result)
        return {
          ok: true,
          query,
          ...compact,
          costUsd: result.costUsd,
          cached: result.cached,
          ...(compact.posts.length === 0 ? { message: '이 검색어로는 최근 7일 안에 결과가 없습니다' } : {})
        }
      }
    }),

    tool({
      name: 'x_thread',
      description: 'Read one X (Twitter) post and the replies that share its conversation_id. The X API has no thread endpoint, so this reads the post, then searches its conversation (last seven days). Costs about $0.005 for the post plus $0.005 per reply returned. Use it for "X 스레드", "이 글 답글 보여줘", "x thread <url>".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          post: { type: 'string', description: 'Post URL or numeric id.' },
          limit: { type: 'integer', minimum: 10, maximum: 100, description: 'Replies to return (default 20).' }
        },
        required: ['post']
      },
      render: (value) => renderPosts(value, 'thread'),
      async execute(args) {
        const id = parsePostId(args.post)
        const limit = clamp(args.limit, 10, 100, 20)
        const root = await run('postById', { params: { id } })
        const rootPost = compactPosts(root).posts[0] ?? null
        const conversationId = rootPost?.conversationId ?? id
        const replies = await run('search', { query: { query: `conversation_id:${conversationId}`, max_results: limit } })
        const compact = compactPosts(replies)
        return {
          ok: true,
          conversationId,
          root: rootPost,
          posts: compact.posts,
          costUsd: Number((root.costUsd + replies.costUsd).toFixed(4)),
          note: compact.posts.length === 0 ? '이 대화의 답글이 최근 7일 안에 없습니다' : undefined
        }
      }
    }),

    tool({
      name: 'x_post',
      description: 'Preview or publish an X (Twitter) post, reply, or post with up to four images. The default is a preview that writes nothing and costs nothing; the preview shows the weighted character count and the estimated X charge. Publishing needs dryRun:false and confirm:true plus the previewId from the preview. X charges $0.015 per post, but $0.200 when the text contains a link, and $0.005 per image that carries alt text. Text is limited to 280 weighted characters (about 140 Korean characters); images to four of 5 MB each. Quote posts are not supported (Enterprise only). Use it for "X에 글 써", "트위터에 올려", "트윗해", "x post".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          text: { type: 'string', description: 'Post text.' },
          replyTo: { type: 'string', description: 'Post URL or id to reply to.' },
          images: {
            type: 'array',
            maxItems: MAX_IMAGES,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                path: { type: 'string', description: 'Path to a JPG, PNG, GIF or WEBP file, relative to the workspace or absolute.' },
                alt: { type: 'string', description: 'Optional alt text, up to 1,000 characters.' }
              },
              required: ['path']
            }
          },
          replySettings: {
            type: 'string',
            enum: ['following', 'mentionedUsers', 'subscribers', 'verified'],
            description: 'Who may reply. Omit to keep the account default.'
          },
          previewId: { type: 'string', description: 'The id returned by the preview. Required when publishing.' },
          dryRun: { type: 'boolean', description: 'Default true. Set false only when publishing.' },
          confirm: { type: 'boolean', description: 'Default false. Set true only after the user approves the preview.' }
        },
        required: ['text']
      },
      render: (value) => {
        if (value?.preview !== undefined) return renderPreview(value.preview)
        return renderJson(value)
      },
      write: true,
      timeoutMs: WRITE_TIMEOUT_MS,
      async execute(args) {
        const dryRun = args.dryRun !== false
        const confirm = args.confirm === true

        if (!dryRun && confirm) {
          if (typeof args.previewId !== 'string' || args.previewId === '') {
            throw new XError('CONFIRM_REQUIRED', '먼저 미리 보기를 만들고, 그 previewId로 확인해 주세요')
          }
          const plan = pending.take(args.previewId)

          let mediaIds = plan.mediaIds ?? []
          let altCount = plan.altCount ?? 0
          if (mediaIds.length === 0 && plan.images.length > 0) {
            const uploaded = await uploadImages({ run, items: plan.images })
            mediaIds = uploaded.map((item) => item.mediaId)
            altCount = uploaded.filter((item) => item.alt !== '').length
          }

          const body = buildCreateBody({
            text: plan.text,
            replyTo: plan.replyTo,
            mediaIds,
            replySettings: plan.replySettings
          })
          try {
            const created = await run('create', { body })
            const id = String(created?.data?.id ?? '')
            const metadataUsd = altCount * (PRICES['media.metadata'] ?? 0)
            const totalUsd = Number((created.costUsd + metadataUsd).toFixed(4))
            await audit?.record({ action: 'post', id, costUsd: totalUsd, at: new Date().toISOString() })
            return {
              ok: true,
              posted: true,
              id,
              url: id === '' ? null : `https://x.com/i/status/${id}`,
              mediaCount: mediaIds.length,
              costUsd: totalUsd
            }
          } catch (error) {
            const retry = pending.put({ ...plan, mediaIds, altCount })
            throw new XError('POST_WRITE_FAILED', `게시에 실패했습니다: ${error?.message ?? error}`, {
              retryPreviewId: retry
            })
          }
        }

        // Preview: local checks only, no network, no charge.
        const text = String(args.text ?? '')
        const metrics = assertText(text, maxWeighted)
        const replyTo = args.replyTo === undefined || String(args.replyTo).trim() === ''
          ? ''
          : parsePostId(args.replyTo)
        const images = await planMedia(args.images ?? [], { baseDir: config.workspace ?? process.cwd() })
        const base = estimate(ENDPOINTS.create, { body: { text } })
        const altCount = images.filter((image) => image.alt !== '').length
        const estimateUsd = Number((base.usd + altCount * (PRICES['media.metadata'] ?? 0)).toFixed(4))
        const verdict = await budget.check(estimateUsd, { write: true })
        if (!verdict.allowed) {
          throw new XError(
            'BUDGET_EXCEEDED',
            `이번 달 예산 $${verdict.limit}을 넘습니다 (사용 $${verdict.spent}). 설정에서 예산을 늘리거나 하드 스톱을 끄세요`,
            { spent: verdict.spent, limit: verdict.limit }
          )
        }
        const previewId = pending.put({
          text,
          replyTo,
          replySettings: args.replySettings ?? '',
          images,
          altCount,
          estimateUsd
        })
        const preview = {
          previewId,
          text,
          weighted: metrics.weighted,
          remaining: metrics.remaining,
          maxWeighted,
          images: images.map((image) => ({ path: image.path, bytes: image.bytes, alt: image.alt })),
          replyTo: replyTo === '' ? undefined : replyTo,
          estimateUsd,
          estimateNote: base.note ?? (altCount > 0 ? `대체 텍스트 ${altCount}장 포함` : undefined),
          budgetWarning: verdict.warn ? `이번 달 지출 $${verdict.spent} / 예산 $${verdict.limit}` : undefined,
          confirmHint: `확인하려면 같은 text로 dryRun:false, confirm:true, previewId:"${previewId}" 를 보내세요`
        }
        return { ok: true, preview }
      }
    }),

    tool({
      name: 'x_delete',
      description: 'Preview or delete one of your X (Twitter) posts. The default only previews: it reads the post ($0.005) and checks that you wrote it. Deleting costs $0.010 and needs confirm:true with the previewId after the user approves. Use it for "X 글 삭제", "방금 쓴 트윗 지워", "x delete".',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          post: { type: 'string', description: 'Post URL or numeric id.' },
          previewId: { type: 'string', description: 'The id returned by the preview. Required when deleting.' },
          confirm: { type: 'boolean', description: 'Default false. Set true only after the user approves.' }
        },
        required: ['post']
      },
      render: (value) => renderJson(value),
      write: true,
      timeoutMs: WRITE_TIMEOUT_MS,
      async execute(args) {
        if (args.confirm === true) {
          if (typeof args.previewId !== 'string' || args.previewId === '') {
            throw new XError('CONFIRM_REQUIRED', '먼저 미리 보기를 만들고, 그 previewId로 확인해 주세요')
          }
          const plan = pending.take(args.previewId)
          const removed = await run('remove', { params: { id: plan.id } })
          await audit?.record({ action: 'delete', id: plan.id, costUsd: removed.costUsd, at: new Date().toISOString() })
          return { ok: true, deleted: true, id: plan.id, costUsd: removed.costUsd }
        }

        const id = parsePostId(args.post)
        const result = await run('postById', { params: { id }, skipCache: true })
        const post = compactPosts(result).posts[0]
        if (post === undefined) throw new XError('NOT_FOUND', '그 글을 찾을 수 없습니다')
        const me = await myId()
        if (String(post.author.id) !== String(me)) {
          throw new XError('NOT_OWN_POST', '내가 쓴 글만 삭제할 수 있습니다')
        }
        const previewId = pending.put({ id })
        return {
          ok: true,
          preview: {
            previewId,
            id,
            text: post.text,
            author: post.author.username,
            createdAt: post.createdAt,
            costUsd: result.costUsd,
            confirmHint: `삭제하려면 post:"${id}", confirm:true, previewId:"${previewId}" 를 보내세요`
          }
        }
      }
    })
  ]
}
