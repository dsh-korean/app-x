import z from '@deepseek-ai/schemastery'

import { startAuthServer } from './lib/auth-server.js'
import { Auth, TokenStore } from './lib/auth.js'
import { Cache } from './lib/cache.js'
import { callbackUrl } from './lib/constants.js'
import { Budget, Ledger } from './lib/cost.js'
import { createExecutor } from './lib/execute.js'
import { Http } from './lib/http.js'
import { PendingPosts } from './lib/post.js'
import { registerRoutingPrompt } from './lib/routing.js'
import { Audit, defaultDataDir } from './lib/store.js'
import { createTools } from './lib/tools.js'

export const name = 'x'
/** Same-origin route the settings card reads to show whether the login helper is up. */
export const AUTH_STATUS_PATH = '/api/dsh-app-x/auth-server'
export const inject = ['tools']

/**
 * Settings DSH shows as a form when the bundle has no card. The card owns these
 * fields, so the generated form is turned off in apply(). Tokens never live here.
 */
export const Config = z.object({
  clientId: z.string().default('').description('X 앱의 OAuth 2.0 Client ID (console.x.com)'),
  callbackPort: z.number().default(8787).description('로컬 OAuth 콜백 포트. 0이면 콜백 서버를 끕니다.'),
  monthlyBudgetUsd: z.number().default(10).description('월 예산(달러). 80%에서 경고하고, 하드 스톱이 켜져 있으면 쓰기만 막습니다.'),
  hardStop: z.boolean().default(false).description('월 예산을 넘으면 쓰기를 막습니다. 기본은 경고만.'),
  maxWeighted: z.number().default(280).description('글 최대 가중치. X Premium 계정은 280보다 높일 수 있습니다.'),
  dataDir: z.string().default('').description('토큰·원장을 둘 폴더. 비우면 ~/.dsh/dsh-x.')
})

export function normalizeConfig(config = {}) {
  const port = Number(config?.callbackPort)
  const budget = Number(config?.monthlyBudgetUsd)
  const weighted = Number(config?.maxWeighted)
  return {
    clientId: typeof config?.clientId === 'string' ? config.clientId.trim() : '',
    callbackPort: Number.isInteger(port) && port >= 0 && port <= 65535 ? port : 8787,
    monthlyBudgetUsd: Number.isFinite(budget) && budget >= 0 ? budget : 10,
    hardStop: config?.hardStop === true,
    maxWeighted: Number.isFinite(weighted) && weighted >= 1 ? Math.trunc(weighted) : 280,
    dataDir: typeof config?.dataDir === 'string' ? config.dataDir.trim() : ''
  }
}

export function apply(ctx, config = {}) {
  const settings = normalizeConfig(config)

  try {
    const host = ctx.get?.('settings')
    if (typeof host?.configure === 'function') {
      const disable = () => host.configure({ auto: false })
      if (typeof ctx.effect === 'function') ctx.effect(disable, 'x: settings page')
      else disable()
    }
  } catch {
    // An older Host without settings pages keeps its generated form.
  }

  const dir = settings.dataDir === '' ? defaultDataDir() : settings.dataDir
  const http = new Http()
  const store = new TokenStore({ dir, credentials: safeGet(ctx, 'credentials') })
  const auth = new Auth({ store, config: settings, fetchImpl: http.fetchImpl })
  const ledger = new Ledger(dir)
  const budget = new Budget({
    ledger,
    monthlyUsd: settings.monthlyBudgetUsd,
    hardStop: settings.hardStop
  })
  const cache = new Cache()
  const run = createExecutor({ http, auth, cache, ledger, budget })
  const pending = new PendingPosts()
  const audit = new Audit(dir)
  const tools = createTools({
    run,
    auth,
    pending,
    budget,
    audit,
    config: settings,
    workspace: process.cwd()
  })

  for (const item of tools) {
    try {
      ctx.tools?.register?.(item)
    } catch (error) {
      ctx.logger?.warn?.(`x: could not register ${item.name}: ${error?.message ?? error}`)
    }
  }

  // The settings card links to http://127.0.0.1:<port>/connect. The server stays
  // on loopback and closes with the plugin. Its state (never tokens) is served
  // to the card so a busy port shows up there instead of only in the log.
  const port = settings.callbackPort
  const serverStatus = {
    state: port > 0 ? 'starting' : 'off',
    port,
    callbackUrl: port > 0 ? callbackUrl(port) : '',
    message: ''
  }
  let server = null
  const ready = port > 0
    ? startAuthServer({
        auth,
        port,
        identify: () => auth.identify(() => run('me', { skipCache: true })),
        logger: ctx.logger
      }).then((started) => {
        server = started
        serverStatus.state = 'listening'
        return started
      }).catch((error) => {
        serverStatus.state = error?.code === 'PORT_IN_USE' ? 'port-in-use' : 'error'
        serverStatus.message = String(error?.message ?? error)
        ctx.logger?.warn?.(`x: auth server did not start: ${serverStatus.message}`)
        return null
      })
    : Promise.resolve(null)

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      void ready.then((started) => started?.close?.()).catch(() => {})
    }, 'x: auth server')
  }

  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], (scope) => {
      const route = async () => Response.json({ ...serverStatus }, { headers: { 'cache-control': 'no-store' } })
      scope.effect(() => scope.connection.fetch.register({
        path: AUTH_STATUS_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: route
      }), 'x: auth server status route')
    })
  }

  registerRoutingPrompt(ctx)
  return { tools, auth, server, ready }
}

function safeGet(ctx, key) {
  try {
    return ctx.get?.(key)
  } catch {
    return undefined
  }
}

apply.testing = { normalizeConfig, createTools, pendingFactory: () => new PendingPosts() }
