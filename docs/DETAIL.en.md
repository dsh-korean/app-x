# X (Twitter)

Read your X (Twitter) home timeline, mentions, profiles, threads, and recent search inside DeepSeek Harness, and publish replies or posts with up to four images. Connects to your account via OAuth 2.0 Client ID from your own X Developer app; X API bills every read and write per request.

Not an official X or DeepSeek plugin.

## How to use

1. Create a Project and App at [console.x.com](https://console.x.com). Under App settings → **User authentication settings**, set App permissions to **Read and write** and App type to **Native App**. A Website URL such as `https://x.com` works for personal use.
2. Turn **X (Twitter)** on in DSH Plugins and open its settings card.
3. Click **Copy** next to **Callback address for X** and paste it verbatim into Callback URI in your X app settings. Default: `http://127.0.0.1:8787/callback`.
4. Copy the **OAuth 2.0 Client ID** from Keys and tokens, paste it into the card, and click **Save**.
5. Click **Connect X** to authorize in your browser, then use **Check connection** to verify your handle and token expiry.
6. Set your monthly budget under **Cost** (default 10 USD).
7. Ask in chat naturally. Writes (`x_post`, `x_delete`) always show a preview and estimated cost first before sending.

## Capabilities

- `x_status` — Connection status, token expiry, and today's/monthly spend (reads local files only; no API fee).
- `x_profile` — User profile lookup (handle, display name, bio, follower/post counts, verification).
- `x_timeline` — Chronological home timeline (5–100 posts, default 20).
- `x_mentions` — Mentions timeline (5–100 posts, default 20).
- `x_search` — Recent 7-day search (10–100 posts, default 20) supporting X operators (`from:`, `to:`, `lang:ko`, `has:links`, `-is:reply`).
- `x_thread` — Single post + recent 7-day conversation replies (10–100 posts, default 20).
- `x_post` — Preview, then publish posts, replies, and up to 4 images (JPG/PNG/GIF/WEBP, 5 MB each, alt text up to 1,000 chars).
- `x_delete` — Preview, then delete one of your own posts.

## Limitations

- **Quantity & size**: Posts allow up to 280 weighted characters (CJK/emoji count as 2, URLs count as 23), expandable in **Advanced** for X Premium. Up to 4 images (5 MB each), no quotes. Reads return up to 100 items per call; search queries up to 512 chars.
- **Rate limits**: X enforces per-15-minute limits (e.g., 100 posts, 50 deletes, 300 recent searches, 180 timelines). Hits wait without auto-retry; read timeout 30s, write timeout 120s. Short local caching (1–10 min) avoids duplicate charges.
- **Login & permissions**: Requires an X Developer account and your own OAuth 2.0 Client ID (Native App). Callback URI must match verbatim (`http://127.0.0.1:8787/callback`, using `127.0.0.1`, not `localhost`, and no trailing `/`). Up to 10 callbacks per X app ([X docs](https://docs.x.com/resources/fundamentals/developer-apps)).
- **Data freshness**: Live at call time (subject to 1–10 min local cache). Search and thread replies only cover the last 7 days.
- **Unsupported features**: Quote posts (Enterprise only), video uploads, full-archive search older than 7 days, like/repost/follow notifications (no X API), algorithmic For You feed, and DMs.
- **Service status**: X API pricing, rate limits, and permissions can change without notice.
- **Cost**: Pay-per-use on X Developer Console. Estimated rates: post read 0.005 USD, profile 0.010 USD (own data 0.001 USD), post 0.015 USD (0.200 USD with link), alt text 0.005 USD/image, delete 0.010 USD. Monthly budget warns at 80% and hard stop blocks writes over limit.
- **Privacy & storage**: Only requests and media go to `api.x.com`. Tokens live in DSH credential store (`X_OAUTH_TOKENS`) or 0600 `tokens.json`; `ledger.ndjson` and `audit.ndjson` stay in `~/.dsh/dsh-x` without storing post text or tokens.
- **Region & language**: Available wherever X works. Search supports language filtering; UI supports 9 languages.
- **Network**: Requires internet and local loopback port (default 8787) on the same machine as DSH for OAuth login; change the port under **Advanced** if another process binds 8787.

## Connection details

- API: `https://api.x.com` (X API v2), OAuth 2.0 PKCE (`https://x.com/i/oauth2/authorize`)
- Login helper: `http://127.0.0.1:<port>` (loopback only)
- Data directory: `~/.dsh/dsh-x`

## Turn off or remove

- Click **Disconnect** to remove saved tokens, or disable **X (Twitter)** in DSH Plugins to stop tools and login helper.
