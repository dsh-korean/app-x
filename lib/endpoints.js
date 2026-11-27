/**
 * The only place that knows an X endpoint's method, path, auth mode, price and
 * cache TTL. Adding a call means adding one row here, not editing the executor.
 */

import { WRITE_TIMEOUT_MS } from './constants.js'

const USER_FIELDS = 'created_at,description,public_metrics,profile_image_url,verified,username,name,url'
const USER_MINI_FIELDS = 'username,name,verified,profile_image_url'
const TWEET_FIELDS = 'author_id,created_at,public_metrics,lang,conversation_id,referenced_tweets'
const TWEET_MINI_FIELDS = 'author_id,created_at,public_metrics,lang'

/** @typedef {'app'|'user'} AuthMode */
/** @typedef {object} Endpoint */

/** @type {Record<string, Endpoint>} */
export const ENDPOINTS = {
  me: {
    method: 'GET',
    path: '/2/users/me',
    auth: 'user',
    price: 'user.read',
    cacheMs: 60_000,
    query: { 'user.fields': USER_FIELDS },
    docs: 'GET /2/users/me'
  },
  user: {
    method: 'GET',
    path: '/2/users/by/username/:username',
    auth: 'user',
    price: 'user.read',
    cacheMs: 300_000,
    params: ['username'],
    query: { 'user.fields': USER_FIELDS },
    docs: 'GET /2/users/by/username/:username'
  },
  userSearch: {
    method: 'GET',
    path: '/2/users/search',
    auth: 'user',
    price: 'user.read',
    cacheMs: 300_000,
    query: { 'user.fields': USER_MINI_FIELDS, max_results: 10 },
    docs: 'GET /2/users/search'
  },
  timeline: {
    method: 'GET',
    path: '/2/users/:id/timelines/reverse_chronological',
    auth: 'user',
    price: 'post.read',
    cacheMs: 120_000,
    params: ['id'],
    query: {
      max_results: 20,
      'tweet.fields': TWEET_FIELDS,
      expansions: 'author_id',
      'user.fields': USER_MINI_FIELDS
    },
    docs: 'GET /2/users/:id/timelines/reverse_chronological'
  },
  mentions: {
    method: 'GET',
    path: '/2/users/:id/mentions',
    auth: 'user',
    price: 'post.read',
    cacheMs: 120_000,
    params: ['id'],
    query: {
      max_results: 20,
      'tweet.fields': TWEET_FIELDS,
      expansions: 'author_id',
      'user.fields': USER_MINI_FIELDS
    },
    docs: 'GET /2/users/:id/mentions'
  },
  search: {
    method: 'GET',
    path: '/2/tweets/search/recent',
    auth: 'user',
    price: 'post.read',
    cacheMs: 60_000,
    query: {
      max_results: 10,
      'tweet.fields': TWEET_FIELDS,
      expansions: 'author_id',
      'user.fields': USER_MINI_FIELDS
    },
    docs: 'GET /2/tweets/search/recent'
  },
  postById: {
    method: 'GET',
    path: '/2/tweets/:id',
    auth: 'user',
    price: 'post.read',
    cacheMs: 600_000,
    params: ['id'],
    query: {
      'tweet.fields': TWEET_FIELDS,
      expansions: 'author_id',
      'user.fields': USER_MINI_FIELDS
    },
    docs: 'GET /2/tweets/:id'
  },
  create: {
    method: 'POST',
    path: '/2/tweets',
    auth: 'user',
    price: 'post.create',
    cacheMs: 0,
    timeoutMs: WRITE_TIMEOUT_MS,
    docs: 'POST /2/tweets'
  },
  remove: {
    method: 'DELETE',
    path: '/2/tweets/:id',
    auth: 'user',
    price: 'post.delete',
    cacheMs: 0,
    timeoutMs: WRITE_TIMEOUT_MS,
    params: ['id'],
    docs: 'DELETE /2/tweets/:id'
  },
  mediaUpload: {
    method: 'POST',
    path: '/2/media/upload',
    auth: 'user',
    price: 'media.upload',
    cacheMs: 0,
    timeoutMs: WRITE_TIMEOUT_MS,
    docs: 'POST /2/media/upload (simple upload, images only)'
  },
  mediaMetadata: {
    method: 'POST',
    path: '/2/media/metadata',
    auth: 'user',
    price: 'media.metadata',
    cacheMs: 0,
    timeoutMs: WRITE_TIMEOUT_MS,
    docs: 'POST /2/media/metadata (alt text)'
  }
}
