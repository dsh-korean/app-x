/**
 * Loopback-only OAuth helper. The settings card links here, this server starts
 * the PKCE flow and receives the redirect, so the user never copies a code.
 */

import { createServer } from 'node:http'

import { LOOPBACK_HOST } from './constants.js'

function page(title, body, status = 200) {
  const html = `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  :root { color-scheme: light dark; }
  body { margin:0; min-height:100vh; display:grid; place-items:center;
         font:16px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;
         background:#f7f9f9; color:#0f1419; }
  main { max-width:28rem; padding:2rem; text-align:center; }
  h1 { font-size:1.25rem; margin:0 0 .75rem; word-break:keep-all; }
  p { margin:.5rem 0; color:#536471; word-break:keep-all; }
  code { background:#eff3f4; padding:.15rem .35rem; border-radius:.25rem; }
  @media (prefers-color-scheme: dark) {
    body { background:#000; color:#e7e9ea; }
    p { color:#8b98a5; }
    code { background:#16181c; }
  }
</style>
<main><h1>${title}</h1>${body}</main></html>`
  return { status, html }
}

/**
 * @returns {Promise<{url: string, port: number, close: () => Promise<void>}>}
 */
export function startAuthServer({ auth, port = 8787, identify, logger } = {}) {
  const server = createServer(async (request, response) => {
    const origin = `http://${LOOPBACK_HOST}:${port}`
    const url = new URL(request.url ?? '/', origin)

    const send = (result) => {
      response.writeHead(result.status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      response.end(result.html)
    }

    try {
      if (url.pathname === '/connect') {
        // The card passes the saved Client ID so a newly saved value works
        // without restarting DSH.
        const { authorizeUrl } = await auth.begin(url.searchParams.get('client_id') ?? '')
        response.writeHead(302, { Location: authorizeUrl, 'Cache-Control': 'no-store' })
        response.end()
        return
      }

      if (url.pathname === '/callback') {
        await auth.complete(url.toString())
        let handle = ''
        try {
          const me = await identify?.()
          handle = me?.handle ?? ''
        } catch (error) {
          logger?.warn?.(`x: connected but could not read the profile: ${error?.message ?? error}`)
        }
        send(page('X에 연결됐습니다', `
          <p>${handle === '' ? '이제 DSH로 돌아가세요.' : `@${handle} 계정으로 연결됐습니다.`}</p>
          <p>이 창은 닫아도 됩니다.</p>`))
        return
      }

      if (url.pathname === '/health') {
        const status = await auth.status()
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        response.end(JSON.stringify(status))
        return
      }

      send(page('찾을 수 없습니다', '<p>이 주소는 X 플러그인의 로그인 도우미입니다.</p>', 404))
    } catch (error) {
      const message = String(error?.message ?? error)
      logger?.warn?.(`x: auth server error: ${message}`)
      send(page('연결하지 못했습니다', `<p>${escapeHtml(message)}</p><p><a href="/connect">다시 시도</a></p>`, 400))
    }
  })

  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.removeListener('listening', onListening)
      if (error?.code === 'EADDRINUSE') {
        reject(Object.assign(new Error(`포트 ${port}을(를) 다른 프로그램이 쓰고 있어요. 설정 고급에서 콜백 포트를 바꾸고, X 개발자 포털의 콜백 주소도 같은 포트로 바꿔 주세요.`), { code: 'PORT_IN_USE' }))
        return
      }
      reject(error)
    }
    const onListening = () => {
      server.removeListener('error', onError)
      server.on('error', (error) => logger?.warn?.(`x: auth server: ${error?.message ?? error}`))
      resolve({
        url: `http://${LOOPBACK_HOST}:${port}`,
        port,
        close: () => new Promise((done) => server.close(() => done()))
      })
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, LOOPBACK_HOST)
  })
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
}
