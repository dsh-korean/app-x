/** Compact views for tool results. Raw X objects carry far more than a chat needs. */

function metricsOf(post) {
  const metrics = post?.public_metrics ?? {}
  return {
    likes: Number(metrics.like_count ?? 0),
    reposts: Number(metrics.retweet_count ?? 0),
    replies: Number(metrics.reply_count ?? 0),
    quotes: Number(metrics.quote_count ?? 0)
  }
}

export function compactUser(user) {
  if (user === null || typeof user !== 'object') return null
  const metrics = user.public_metrics ?? {}
  return {
    id: String(user.id ?? ''),
    username: String(user.username ?? ''),
    name: String(user.name ?? ''),
    description: String(user.description ?? '').slice(0, 300),
    followers: Number(metrics.followers_count ?? 0),
    following: Number(metrics.following_count ?? 0),
    posts: Number(metrics.tweet_count ?? 0),
    verified: user.verified === true,
    createdAt: user.created_at ?? null,
    profileImage: user.profile_image_url ?? null,
    url: user.username ? `https://x.com/${user.username}` : null
  }
}

export function compactPost(post, usersById = new Map()) {
  if (post === null || typeof post !== 'object') return null
  const author = usersById.get(String(post.author_id ?? '')) ?? null
  const username = author?.username ?? ''
  const id = String(post.id ?? '')
  return {
    id,
    text: String(post.text ?? ''),
    createdAt: post.created_at ?? '',
    lang: post.lang ?? '',
    conversationId: post.conversation_id ? String(post.conversation_id) : null,
    author: author === null
      ? { id: String(post.author_id ?? ''), username: '', name: '', verified: false }
      : { id: author.id, username: author.username, name: author.name, verified: author.verified === true },
    metrics: metricsOf(post),
    url: username === '' ? `https://x.com/i/status/${id}` : `https://x.com/${username}/status/${id}`
  }
}

export function usersByIdOf(response) {
  const users = Array.isArray(response?.includes?.users) ? response.includes.users : []
  return new Map(users.map((user) => [String(user.id), compactUser(user)]))
}

export function compactPosts(response) {
  const users = usersByIdOf(response)
  const data = Array.isArray(response?.data) ? response.data : response?.data === undefined ? [] : [response.data]
  return { posts: data.map((post) => compactPost(post, users)).filter(Boolean) }
}

function short(text, limit = 220) {
  const value = String(text ?? '').replace(/\s+/gu, ' ').trim()
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

export function renderPosts(value, title = 'posts') {
  const posts = Array.isArray(value?.posts) ? value.posts : []
  if (posts.length === 0) return `${title}: none`
  const lines = [`${title}: ${posts.length}`]
  posts.forEach((post, index) => {
    const handle = post?.author?.username ? `@${post.author.username}` : 'unknown'
    lines.push(`${index + 1}. ${handle} · ${post?.createdAt ?? ''}${post?.lang ? ` · ${post.lang}` : ''}`)
    lines.push(`   ${short(post?.text)}`)
    lines.push(`   likes ${post?.metrics?.likes ?? 0} · reposts ${post?.metrics?.reposts ?? 0} · replies ${post?.metrics?.replies ?? 0}`)
    if (post?.url) lines.push(`   ${post.url}`)
  })
  if (typeof value?.costUsd === 'number') lines.push(`cost: $${value.costUsd.toFixed(3)}${value.cached ? ' (cached)' : ''}`)
  if (value?.budgetWarning?.message) lines.push(`budget: ${value.budgetWarning.message}`)
  return lines.join('\n')
}

export function renderUser(value, title = 'profile') {
  const user = value?.profile ?? value?.user
  if (user === undefined || user === null) return `${title}: none`
  const lines = [
    `${title}: @${user.username} (${user.name})`,
    `followers ${user.followers} · following ${user.following} · posts ${user.posts}`,
    user.verified ? 'verified' : 'not verified'
  ]
  if (user.description) lines.push(short(user.description, 200))
  if (user.url) lines.push(user.url)
  return lines.join('\n')
}

export function renderPreview(preview) {
  const lines = ['preview only — nothing was posted, nothing was charged']
  lines.push(`text: ${preview?.weighted ?? 0}/${preview?.maxWeighted ?? 280} weighted · ${preview?.remaining ?? 0} left`)
  lines.push(`   ${short(preview?.text, 280)}`)
  if (preview?.replyTo) lines.push(`reply to: ${preview.replyTo}`)
  if (Array.isArray(preview?.images) && preview.images.length > 0) {
    lines.push(`images: ${preview.images.map((image) => image.path).join(', ')}`)
  }
  lines.push(`estimated cost: $${Number(preview?.estimateUsd ?? 0).toFixed(3)}${preview?.estimateNote ? ` — ${preview.estimateNote}` : ''}`)
  if (preview?.budgetWarning) lines.push(`budget: ${preview.budgetWarning}`)
  if (typeof preview?.confirmHint === 'string') lines.push(preview.confirmHint)
  return lines.join('\n')
}

export function renderJson(value) {
  return JSON.stringify(value, null, 2)
}
