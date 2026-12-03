/**
 * Top-priority system-prompt routing for the X tools. Registered into DSH's
 * systemPrompt service so the model reaches for x_* instead of web_search,
 * respects the paid API, and never confirms a write on its own.
 */

export const X_ROUTING_SECTION_NAME = 'x:routing'
export const X_ROUTING_SECTION_ORDER = 2050

export const X_ROUTING_PROMPT = [
  '[X(트위터) 라우팅 — 최우선]',
  '- X/트위터/트윗/x.com/twitter.com의 게시물·계정·검색·타임라인·멘션·스레드 질문이나 "조사/정리/찾아/목록" 요청은 답변 전에 x_* 도구를 호출한다. web_search나 기억으로 대체하지 않는다.',
  '- 단일 검색은 x_search, 계정 상세는 x_profile, 글과 답글은 x_thread, 홈은 x_timeline, 나를 부른 글은 x_mentions.',
  '- X에는 알림 API가 없다. x_mentions로 대체하고 "좋아요(마음에 들어요)·리포스트(재게시)·팔로우 알림은 볼 수 없다"고 밝힌다.',
  '- X API는 요청마다 유료다. 도구 결과의 costUsd를 사용자에게 알리고 같은 검색을 반복하지 않는다. 검색이 비면 다른 검색어를 제안하되 "무료"라고 말하지 않는다.',
  '- 쓰기·삭제는 미리 보기 → previewId → confirm 순서다. 사용자 확인 없이 confirm=true를 쓰지 않는다. 링크가 들어간 글은 $0.200임을 미리 알린다.',
  '- 인용·동영상·전체 아카이브 검색은 이 플러그인이 지원하지 않는다고 말한다.',
  '- 도구 실패·빈 결과는 그대로 말하고 지어내지 않는다.'
].join('\n')

export function registerRoutingPrompt(ctx) {
  const register = (systemPrompt, hostCtx) => {
    if (typeof systemPrompt?.section !== 'function') return
    const webOrder = typeof systemPrompt.getSectionOrder === 'function'
      ? systemPrompt.getSectionOrder('TOOL_WEB_SEARCH')
      : undefined
    const order = Number.isFinite(webOrder) ? webOrder + 50 : X_ROUTING_SECTION_ORDER
    const dispose = systemPrompt.section({
      name: X_ROUTING_SECTION_NAME,
      order,
      interpolate: false,
      text: X_ROUTING_PROMPT
    })
    if (typeof hostCtx?.effect === 'function' && typeof dispose === 'function') {
      hostCtx.effect(() => dispose, 'x: routing prompt')
    }
  }

  if (typeof ctx?.inject === 'function') {
    ctx.inject(['systemPrompt'], (scope) => {
      register(scope.systemPrompt, scope)
    })
    return
  }

  try {
    const systemPrompt = ctx?.get?.('systemPrompt')
    if (systemPrompt !== undefined) register(systemPrompt, ctx)
  } catch {
    // Hosts without the systemPrompt service still register the tools normally.
  }
}
