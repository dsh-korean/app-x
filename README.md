# X (Twitter)

X(트위터)를 DeepSeek Harness(DSH) 도구로 쓰는 플러그인 `@dsh-korean/app-x`입니다. OAuth 2.0으로 계정을 연결하면 홈 타임라인·멘션·프로필·스레드·최근 검색을 읽고, 답글이나 사진을 붙인 글을 게시할 수 있습니다. X API는 요청마다 과금하므로 **게시 전에 예상 비용을 미리보기로 보여 주고, 확인을 받은 뒤에만 전송**합니다.

X·DeepSeek 공식 플러그인이 아니에요.

## 설치

저장소를 받아 필요한 패키지를 내려받은 뒤 DSH에 붙입니다(`dsh`는 `/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh`에 있습니다).

```bash
git clone https://github.com/dsh-korean/app-x.git ~/dsh-app-x
cd ~/dsh-app-x && npm install --omit=dev
dsh plugin --profile desktop add link:$HOME/dsh-app-x
```

설치 후 DSH를 다시 시작하면 플러그인 페이지에 **X (Twitter)** 카드가 생깁니다.

## 준비: X 앱 만들기

1. [console.x.com](https://console.x.com)에서 Project와 App을 만듭니다.
2. App settings → **User authentication settings** → Set up.
3. App permissions는 **Read and write**, App type은 **Native App**(공개 클라이언트, PKCE)을 고릅니다.
4. Callback URI에 `http://127.0.0.1:8787/callback`을 등록합니다. 설정 카드의 **X에 등록할 콜백 주소** 칸에서 **복사**해 붙여 넣으면 됩니다. X는 이 주소를 글자 그대로 맞춰 보므로 `localhost`로 바꾸거나 끝에 `/`를 붙이면 연결되지 않습니다. 나중에 포트를 바꿀 때를 대비해 `http://127.0.0.1:8788/callback`도 함께 등록해 두면 편합니다(앱 하나에 10개까지).
5. Keys and tokens에서 **OAuth 2.0 Client ID**를 복사합니다.

X는 앱마다 Website URL을 요구합니다. 개인용이면 `https://x.com` 정도면 됩니다.

## 카드 사용

1. **OAuth 2.0 Client ID**를 붙여 넣고 **저장**합니다.
2. **X에 연결**을 누르면 브라우저에서 X 동의 화면이 열립니다. 동의하면 `127.0.0.1`의 콜백 페이지가 "연결됐습니다"를 보여 줍니다.
3. 카드의 **연결 확인**으로 핸들과 토큰 만료 시각을 확인합니다.
4. **비용**에서 월 예산(기본 $10)을 정합니다. 80%에서 경고하고, 하드 스톱을 켜면 예산을 넘을 때 쓰기만 막습니다.

토큰은 DSH 자격 증명 저장소(`X_OAUTH_TOKENS`)에 두고, 없으면 `~/.dsh/dsh-x/tokens.json`(0600)에 둡니다. 액세스 토큰은 2시간이고 자동으로 갱신합니다.

## 도구

| 도구 | 하는 일 | 단가(예상) |
|---|---|---|
| `x_status` | 연결 상태·토큰 만료·오늘/이번 달 지출 | 무료(로컬) |
| `x_profile` | 핸들로 프로필 조회 | $0.010 |
| `x_timeline` | 홈 타임라인(역순) | 글당 $0.005 |
| `x_mentions` | 나를 부른 글(알림 대체) | 글당 $0.005 |
| `x_search` | 최근 7일 검색 | 글당 $0.005 |
| `x_thread` | 글 1건 + 같은 대화의 답글 | 글당 $0.005 |
| `x_post` | 미리보기 → 게시(사진 4장까지) | $0.015, 링크 포함 $0.200, 대체 텍스트 $0.005 |
| `x_delete` | 미리보기 → 내 글 삭제 | $0.010 |

"X에서 ○○ 검색해서 정리해 줘"처럼 말해도 `x_*` 도구로 처리하도록 시스템 프롬프트 라우팅이 들어 있습니다.

## 요청별 제한

- 글: **280 가중치**(한글 140자, URL 23자), 사진 4장·장당 5MB, 인용 불가
- 타임라인·멘션: 1회 최대 100건
- 검색: 최근 7일, 1회 최대 100건, 쿼리 512자
- 스레드: `conversation_id` 검색으로 재구성(최근 7일)
- 알림: X에 알림 API가 없어 멘션만 조회
- 동영상·인용·전체 아카이브 검색: 이 버전에서 지원하지 않음

## 한계

- **인용 게시**는 X가 Enterprise 플랜에만 허용합니다.
- **동영상 업로드**는 청크 분할과 처리 상태 확인이 필요해 아직 지원하지 않습니다.
- **알림 API가 없습니다.** 좋아요·리포스트·팔로우 알림은 볼 수 없습니다.
- 검색은 최근 7일만 됩니다. 전체 아카이브는 유료 상위 기능입니다.
- 같은 앱으로 두 클라이언트에서 로그인하면 X는 이전 승인을 폐기합니다. 앱을 하나만 쓰는 걸 권장합니다.
- 콜백 서버는 `127.0.0.1`에만 열립니다. DSH와 같은 기기의 브라우저에서 연결해야 합니다. `127.0.0.1`은 어느 컴퓨터에서나 그 컴퓨터 자신을 가리키므로 사람마다 주소가 달라지지 않습니다.
- 콜백 포트(기본 8787)를 다른 프로그램이 이미 쓰고 있으면 로그인 도우미가 뜨지 않습니다. 8787은 `wrangler dev` 같은 개발 도구도 기본으로 쓰는 번호입니다. 이때 카드에 안내가 뜨고 **X에 연결**이 막힙니다. 카드 **고급**에서 다른 포트(예: 8788)로 바꿔 저장하고, X 개발자 포털의 Callback URI도 같은 포트로 바꾼 뒤 DSH를 다시 시작하세요.
- X 동의 화면에서 "Callback URL not approved"가 뜨면 X 개발자 포털에 등록한 주소가 카드의 콜백 주소와 한 글자라도 다른 것입니다.
- 비용은 공식 단가표로 계산한 **예상값**입니다. 실제 청구는 X 개발자 콘솔이 기준입니다.

## 만든이

**이영민** (@LYNGMN)

| 서비스 | 계정 |
|---|---|
| GitHub | [@LYNGMN](https://github.com/LYNGMN) |
| X | [@LYNGMN](https://x.com/LYNGMN) |
| Bluesky | [@dev.youngmin.kr](https://bsky.app/profile/dev.youngmin.kr) |

## 라이선스

MIT. X 이름과 로고는 X Corp.의 것입니다.
