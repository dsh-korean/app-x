# 변경 기록 — @dsh-korean/app-x

## 0.3.1 — 2026-12-03

- README의 공식 아님 문장을 맨 끝에서 첫 소개 바로 아래로 옮겼습니다.
- 만든이 표를 `서비스 | 계정`으로 바꾸고 GitHub도 `@LYNGMN`으로 보여 줍니다.

## 0.3.0 — 2026-12-03

- 플러그인 상세 화면 맨 아래에 만든이와 연락처(GitHub·X·Bluesky)를 보여 줍니다.
- README에 설치 단계(`npm install --omit=dev`)와 라이선스를 정리했습니다.

## 0.2.0 — 2026-12-03

- 패키지 이름이 `@dsh-korean/app-x`가 되었습니다. 플러그인 id(`x`)와 데이터 폴더(`~/.dsh/dsh-x`)는 그대로라 설정·로그인이 이어집니다.
- 카드 설명 끝 문장을 "X·DeepSeek 공식 플러그인이 아니에요." / "Not an official X or DeepSeek plugin."으로 맞췄습니다.

## 0.1.0 — 2026-11-27

첫 판.

- OAuth 2.0 Authorization Code + PKCE 로그인, 2시간 토큰 자동 갱신, 로컬 콜백 서버(`127.0.0.1`).
- 도구 8개: `x_status`, `x_profile`, `x_timeline`, `x_mentions`, `x_search`, `x_thread`, `x_post`, `x_delete`.
- 건당 과금 추적: 단가표, 지출 원장(`ledger.ndjson`), 월 예산 경고, 선택형 하드 스톱.
- 글 미리보기(1회용 `previewId`)와 확인 후 게시. 링크를 담은 글은 $0.200 경고.
- 사진 4장·5MB, 대체 텍스트.
- 280 가중치 계산(한글 140자, URL 23자)과 넘으면 거부.
- 설정 카드: Client ID, 연결·확인·해제, 예산, 포트, 요청별 제한.
