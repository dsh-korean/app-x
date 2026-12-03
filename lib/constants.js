/** Fixed X endpoints and limits. Every number here has a source in docs/research. */

export const API_BASE = 'https://api.x.com'
export const AUTHORIZE_URL = 'https://x.com/i/oauth2/authorize'
export const TOKEN_URL = 'https://api.x.com/2/oauth2/token'

/** Scopes the plugin asks for: read posts and users, write posts, upload media, stay connected. */
export const SCOPES = ['tweet.read', 'tweet.write', 'users.read', 'media.write', 'offline.access']

export const DEFAULT_CALLBACK_PORT = 8787
/** X matches callbacks exactly and asks for 127.0.0.1, not localhost, in local development. */
export const LOOPBACK_HOST = '127.0.0.1'

export function callbackUrl(port) {
  return `http://${LOOPBACK_HOST}:${port}/callback`
}
export const CREDENTIAL_NAME = 'X_OAUTH_TOKENS'
export const DATA_DIR_NAME = 'dsh-x'

/** X counts 280 weighted units; CJK and emoji count as 2, every URL as 23. */
export const MAX_WEIGHTED = 280
export const URL_WEIGHT = 23

export const MAX_IMAGES = 4
export const MAX_IMAGE_BYTES = 5_000_000
export const MAX_ALT_LENGTH = 1_000

/** A preview is valid for one hour and can be confirmed once. */
export const PREVIEW_TTL_MS = 60 * 60 * 1000

/** Refresh an access token when less than five minutes remain. */
export const REFRESH_WINDOW_MS = 5 * 60 * 1000

export const READ_TIMEOUT_MS = 30_000
export const WRITE_TIMEOUT_MS = 120_000
