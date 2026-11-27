/**
 * OAuth 2.0 Authorization Code with PKCE, the only way this plugin talks to X.
 * Tokens last two hours; `offline.access` gives a refresh token. One refresh at
 * a time (single-flight) so concurrent tools cannot rotate each other out.
 */

import { createHash, randomBytes } from 'node:crypto'
import { chmod, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import {
  AUTHORIZE_URL,
  CREDENTIAL_NAME,
  REFRESH_WINDOW_MS,
  SCOPES,
  TOKEN_URL
} from './constants.js'
import { XError } from './http.js'

export const PENDING_TTL_MS = 10 * 60 * 1000

export function base64url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '')
}

export function createPkce() {
  const verifier = base64url(randomBytes(32))
  const challenge = base64url(createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

export function buildAuthorizeUrl({ clientId, redirectUri, state, challenge, scopes = SCOPES }) {
  const url = new URL(AUTHORIZE_URL)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', scopes.join(' '))
  url.searchParams.set('state', state)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  // X documents %20 between scopes; URLSearchParams would write '+'.
  return url.toString().replace(/\+/gu, '%20')
}

/** Accept a full redirect URL, a query string, or a bare code. */
export function parseRedirect(input) {
  const value = typeof input === 'string' ? input.trim() : ''
  if (value === '') throw new XError('OAUTH_CODE_MISSING', '인증 코드가 비어 있습니다')
  let query
  if (value.startsWith('http://') || value.startsWith('https://')) {
    const url = new URL(value)
    query = url.searchParams
  } else if (value.includes('code=')) {
    query = new URLSearchParams(value.replace(/^\?/u, ''))
  } else {
    return { code: value, state: undefined }
  }
  const error = query.get('error')
  if (error !== null) {
    const description = query.get('error_description') ?? error
    throw new XError('OAUTH_DENIED', `X가 연결을 거부했습니다: ${description}`)
  }
  const code = query.get('code')
  if (code === null || code === '') throw new XError('OAUTH_CODE_MISSING', '리디렉션 주소에 code가 없습니다')
  return { code, state: query.get('state') ?? undefined }
}

export function tokensFromResponse(json, now = Date.now()) {
  const accessToken = typeof json?.access_token === 'string' ? json.access_token : ''
  if (accessToken === '') throw new XError('OAUTH_FAILED', 'X가 액세스 토큰을 주지 않았습니다')
  const expiresIn = Number(json?.expires_in)
  return {
    accessToken,
    refreshToken: typeof json?.refresh_token === 'string' ? json.refresh_token : '',
    scope: typeof json?.scope === 'string' ? json.scope : SCOPES.join(' '),
    expiresAt: now + (Number.isFinite(expiresIn) ? expiresIn : 7_200) * 1_000
  }
}

/** Tokens live in the DSH credential store; a 0600 file is the fallback. */
export class TokenStore {
  constructor({ dir, credentials, name = CREDENTIAL_NAME }) {
    this.dir = dir
    this.credentials = credentials
    this.name = name
    this.path = join(dir, 'tokens.json')
  }

  async load() {
    if (this.credentials !== undefined && this.credentials !== null) {
      try {
        const hit = await this.credentials.resolve(this.name)
        const raw = typeof hit?.value === 'string' ? hit.value : ''
        if (raw !== '') return normalizeTokens(JSON.parse(raw))
      } catch {
        // A missing or broken credential store falls through to the file.
      }
    }
    try {
      const raw = await readFile(this.path, 'utf8')
      return normalizeTokens(JSON.parse(raw))
    } catch {
      return null
    }
  }

  async save(tokens) {
    const raw = JSON.stringify(tokens)
    let stored = false
    if (this.credentials !== undefined && this.credentials !== null && typeof this.credentials.set === 'function') {
      try {
        const response = await this.credentials.set(this.name, raw)
        if (response === undefined || response?.ok !== false) stored = true
      } catch {
        stored = false
      }
    }
    // The credential store is the home for tokens. The 0600 file exists only
    // for hosts without one, so a working store leaves no second copy behind.
    if (stored) {
      try {
        await unlink(this.path)
      } catch {
        // No file to remove.
      }
      return true
    }
    await mkdir(this.dir, { recursive: true })
    const temp = `${this.path}.${process.pid}.tmp`
    await writeFile(temp, raw, { mode: 0o600 })
    await chmod(temp, 0o600)
    await rename(temp, this.path)
    return false
  }

  async clear() {
    if (this.credentials !== undefined && this.credentials !== null && typeof this.credentials.unset === 'function') {
      try {
        await this.credentials.unset(this.name)
      } catch {
        // Clearing the file below is enough.
      }
    }
    try {
      await unlink(this.path)
    } catch {
      // Already gone.
    }
  }
}

function normalizeTokens(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const accessToken = typeof value.accessToken === 'string' ? value.accessToken : ''
  const expiresAt = Number(value.expiresAt)
  if (accessToken === '' || !Number.isFinite(expiresAt)) return null
  return {
    accessToken,
    refreshToken: typeof value.refreshToken === 'string' ? value.refreshToken : '',
    clientId: typeof value.clientId === 'string' ? value.clientId : '',
    scope: typeof value.scope === 'string' ? value.scope : '',
    expiresAt,
    userId: typeof value.userId === 'string' ? value.userId : '',
    handle: typeof value.handle === 'string' ? value.handle : '',
    savedAt: typeof value.savedAt === 'string' ? value.savedAt : ''
  }
}

export class Auth {
  constructor({ store, config, fetchImpl = globalThis.fetch, now = Date.now }) {
    this.store = store
    this.config = config
    this.fetchImpl = fetchImpl
    this.now = now
    this.pendingState = null
    this.pendingRefresh = null
    this.currentTokens = null
  }

  get callbackPort() {
    const port = Number(this.config?.callbackPort)
    return Number.isInteger(port) && port > 0 ? port : 8787
  }

  get redirectUri() {
    return `http://127.0.0.1:${this.callbackPort}/callback`
  }

  userId() {
    return this.currentTokens?.userId ?? undefined
  }

  handle() {
    return this.currentTokens?.handle ?? undefined
  }

  async status() {
    const tokens = await this.store.load()
    this.currentTokens = tokens
    if (tokens === null) return { connected: false }
    return {
      connected: true,
      handle: tokens.handle,
      userId: tokens.userId,
      expiresAt: new Date(tokens.expiresAt).toISOString(),
      expired: tokens.expiresAt <= this.now()
    }
  }

  async begin(clientIdOverride) {
    const fromArg = typeof clientIdOverride === 'string' ? clientIdOverride.trim() : ''
    const clientId = fromArg !== '' ? fromArg : (typeof this.config?.clientId === 'string' ? this.config.clientId.trim() : '')
    if (clientId === '') throw new XError('MISSING_CLIENT_ID', 'X 앱의 OAuth 2.0 Client ID를 먼저 저장해 주세요')
    const { verifier, challenge } = createPkce()
    const state = randomBytes(16).toString('hex')
    this.pendingState = { state, verifier, clientId, redirectUri: this.redirectUri, createdAt: this.now() }
    return {
      authorizeUrl: buildAuthorizeUrl({ clientId, redirectUri: this.redirectUri, state, challenge }),
      state
    }
  }

  async complete(input) {
    const { code, state } = parseRedirect(input)
    const pending = this.pendingState
    if (pending === null || this.now() - pending.createdAt > PENDING_TTL_MS) {
      throw new XError('OAUTH_STATE_MISMATCH', '로그인을 다시 시작해 주세요 (인증 요청이 만료됐습니다)')
    }
    if (state !== undefined && state !== pending.state) {
      throw new XError('OAUTH_STATE_MISMATCH', 'state 값이 일치하지 않습니다')
    }
    this.pendingState = null

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: pending.redirectUri,
      client_id: pending.clientId,
      code_verifier: pending.verifier
    })
    const json = await this.postToken(body)
    const tokens = {
      ...tokensFromResponse(json, this.now()),
      clientId: pending.clientId,
      userId: '',
      handle: '',
      savedAt: new Date(this.now()).toISOString()
    }
    await this.store.save(tokens)
    this.currentTokens = tokens
    return { connected: true, expiresAt: new Date(tokens.expiresAt).toISOString() }
  }

  /** Fill in userId and handle once, through the paid `me` endpoint. */
  async identify(fetcher) {
    const tokens = await this.store.load()
    if (tokens === null) throw new XError('NOT_CONNECTED', 'X 계정이 연결되어 있지 않습니다')
    const result = await fetcher()
    const user = result?.data ?? result
    const userId = typeof user?.id === 'string' ? user.id : ''
    const handle = typeof user?.username === 'string' ? user.username : ''
    const next = { ...tokens, userId, handle }
    await this.store.save(next)
    this.currentTokens = next
    return { userId, handle }
  }

  async ensure() {
    const tokens = await this.store.load()
    this.currentTokens = tokens
    if (tokens === null) {
      throw new XError('NOT_CONNECTED', 'X 계정을 먼저 연결해 주세요 (설정 카드의 "X에 연결")')
    }
    if (tokens.expiresAt - this.now() > REFRESH_WINDOW_MS) return tokens.accessToken
    return this.refresh()
  }

  async refresh(force = false) {
    if (this.pendingRefresh !== null) return this.pendingRefresh
    const task = (async () => {
      const tokens = await this.store.load()
      this.currentTokens = tokens
      if (tokens === null) throw new XError('NOT_CONNECTED', 'X 계정을 먼저 연결해 주세요')
      if (!force && tokens.expiresAt - this.now() > REFRESH_WINDOW_MS) return tokens.accessToken
      if (tokens.refreshToken === '') {
        throw new XError('TOKEN_EXPIRED', '리프레시 토큰이 없습니다. 설정 카드에서 다시 연결해 주세요')
      }
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: tokens.refreshToken,
        client_id: tokens.clientId !== '' ? tokens.clientId : (typeof this.config?.clientId === 'string' ? this.config.clientId.trim() : '')
      })
      let json
      try {
        json = await this.postToken(body)
      } catch (error) {
        throw new XError('TOKEN_EXPIRED', `토큰 갱신에 실패했습니다 (${error?.message ?? error}). 다시 연결해 주세요`)
      }
      const next = {
        ...tokensFromResponse(json, this.now()),
        // X rotates refresh tokens; keep the old one only when none came back.
        refreshToken: typeof json?.refresh_token === 'string' && json.refresh_token !== ''
          ? json.refresh_token
          : tokens.refreshToken,
        userId: tokens.userId,
        handle: tokens.handle,
        savedAt: new Date(this.now()).toISOString()
      }
      await this.store.save(next)
      this.currentTokens = next
      return next.accessToken
    })()
    this.pendingRefresh = task.finally(() => {
      this.pendingRefresh = null
    })
    return this.pendingRefresh
  }

  async logout() {
    this.currentTokens = null
    this.pendingState = null
    await this.store.clear()
    return { connected: false }
  }

  async postToken(body) {
    let response
    try {
      response = await this.fetchImpl(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      })
    } catch (error) {
      throw new XError('OAUTH_FAILED', `X 토큰 서버에 연결하지 못했습니다: ${error?.message ?? error}`)
    }
    const text = await response.text()
    let json = {}
    try {
      json = text.trim() === '' ? {} : JSON.parse(text)
    } catch {
      json = {}
    }
    if (!response.ok) {
      const detail = json?.error_description ?? json?.error ?? text.slice(0, 200)
      throw new XError('OAUTH_FAILED', `X 토큰 교환 실패 (${response.status}): ${detail}`)
    }
    return json
  }
}
