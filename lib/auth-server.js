/**
 * Loopback-only OAuth helper. The settings card links here, this server starts
 * the PKCE flow and receives the redirect, so the user never copies a code.
 */

import { createServer } from 'node:http'

import { LOOPBACK_HOST } from './constants.js'

const HELPER_TEXT = {
  ko: {
    connectedTitle: 'X에 연결됐습니다',
    connectedAnon: '이제 DSH로 돌아가세요.',
    connectedAs: (handle) => `@${handle} 계정으로 연결됐습니다.`,
    canClose: '이 창은 닫아도 됩니다.',
    notFoundTitle: '찾을 수 없습니다',
    notFoundBody: '이 주소는 X 플러그인의 로그인 도우미입니다.',
    errorTitle: '연결하지 못했습니다',
    retry: '다시 시도'
  },
  en: {
    connectedTitle: 'Connected to X',
    connectedAnon: 'You can return to DSH now.',
    connectedAs: (handle) => `Connected as @${handle}.`,
    canClose: 'You may close this window.',
    notFoundTitle: 'Not found',
    notFoundBody: 'This address belongs to the X plugin login helper.',
    errorTitle: 'Could not connect',
    retry: 'Try again'
  },
  zh: {
    connectedTitle: '已连接到 X',
    connectedAnon: '现在可以返回 DSH。',
    connectedAs: (handle) => `已连接到 @${handle}。`,
    canClose: '可以关闭此窗口。',
    notFoundTitle: '未找到页面',
    notFoundBody: '此地址仅用于 X 插件登录助手。',
    errorTitle: '未能连接',
    retry: '重试'
  },
  ja: {
    connectedTitle: 'X に接続しました',
    connectedAnon: 'DSH に戻ってください。',
    connectedAs: (handle) => `@${handle} として接続しました。`,
    canClose: 'このウィンドウは閉じても構いません。',
    notFoundTitle: '見つかりません',
    notFoundBody: 'この URL は X プラグインのログイン補助用です。',
    errorTitle: '接続できませんでした',
    retry: 'やり直す'
  },
  es: {
    connectedTitle: 'Conectado a X',
    connectedAnon: 'Ya puedes volver a DSH.',
    connectedAs: (handle) => `Conectado como @${handle}.`,
    canClose: 'Puedes cerrar esta ventana.',
    notFoundTitle: 'No encontrado',
    notFoundBody: 'Esta dirección pertenece al asistente de inicio de sesión de X.',
    errorTitle: 'No se pudo conectar',
    retry: 'Reintentar'
  },
  fr: {
    connectedTitle: 'Connecté à X',
    connectedAnon: 'Vous pouvez revenir dans DSH.',
    connectedAs: (handle) => `Connecté en tant que @${handle}.`,
    canClose: 'Vous pouvez fermer cette fenêtre.',
    notFoundTitle: 'Introuvable',
    notFoundBody: 'Cette adresse correspond à l’assistant de connexion du plugin X.',
    errorTitle: 'Connexion impossible',
    retry: 'Réessayer'
  },
  de: {
    connectedTitle: 'Mit X verbunden',
    connectedAnon: 'Du kannst jetzt zu DSH zurückkehren.',
    connectedAs: (handle) => `Verbunden als @${handle}.`,
    canClose: 'Dieses Fenster kann geschlossen werden.',
    notFoundTitle: 'Nicht gefunden',
    notFoundBody: 'Diese Adresse gehört zum Anmeldehelfer des X-Plugins.',
    errorTitle: 'Verbindung fehlgeschlagen',
    retry: 'Erneut versuchen'
  },
  ru: {
    connectedTitle: 'Подключено к X',
    connectedAnon: 'Теперь можно вернуться в DSH.',
    connectedAs: (handle) => `Выполнен вход как @${handle}.`,
    canClose: 'Это окно можно закрыть.',
    notFoundTitle: 'Не найдено',
    notFoundBody: 'Этот адрес относится к помощнику входа плагина X.',
    errorTitle: 'Не удалось подключиться',
    retry: 'Повторить'
  },
  pt: {
    connectedTitle: 'Conectado ao X',
    connectedAnon: 'Agora você pode voltar ao DSH.',
    connectedAs: (handle) => `Conectado como @${handle}.`,
    canClose: 'Você já pode fechar esta janela.',
    notFoundTitle: 'Não encontrado',
    notFoundBody: 'Este endereço pertence ao assistente de login do plugin X.',
    errorTitle: 'Não foi possível conectar',
    retry: 'Tentar novamente'
  }
}

function pageLocale(acceptLanguage) {
  const raw = String(acceptLanguage ?? '').trim().toLowerCase()
  if (raw === '') return 'ko'
  const base = raw.split(',')[0].split(';')[0].trim().split(/[-_]/)[0]
  return Object.hasOwn(HELPER_TEXT, base) ? base : 'en'
}

function page(title, body, status = 200, lang = 'ko') {
  const html = `<!doctype html><html lang="${lang}"><meta charset="utf-8">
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

      const lang = pageLocale(request.headers?.['accept-language'])
      const msg = HELPER_TEXT[lang]

      if (url.pathname === '/callback') {
        await auth.complete(url.toString())
        let handle = ''
        try {
          const me = await identify?.()
          handle = me?.handle ?? ''
        } catch (error) {
          logger?.warn?.(`x: connected but could not read the profile: ${error?.message ?? error}`)
        }
        send(page(msg.connectedTitle, `
          <p>${handle === '' ? msg.connectedAnon : msg.connectedAs(escapeHtml(handle))}</p>
          <p>${msg.canClose}</p>`, 200, lang))
        return
      }

      if (url.pathname === '/health') {
        const status = await auth.status()
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        response.end(JSON.stringify(status))
        return
      }

      send(page(msg.notFoundTitle, `<p>${msg.notFoundBody}</p>`, 404, lang))
    } catch (error) {
      const lang = pageLocale(request.headers?.['accept-language'])
      const msg = HELPER_TEXT[lang]
      const message = String(error?.message ?? error)
      logger?.warn?.(`x: auth server error: ${message}`)
      send(page(msg.errorTitle, `<p>${escapeHtml(message)}</p><p><a href="/connect">${msg.retry}</a></p>`, 400, lang))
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
