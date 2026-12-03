/**
 * Browser half of the X bundle (@dsh-korean/app-x).
 *
 * One card on the Plugins page:
 * - a status line: connected handle (or "연결 필요") and this month's budget;
 * - "계정 연결": the OAuth 2.0 Client ID, the connect link that opens the
 *   plugin's loopback server, a check button and a two-step disconnect;
 * - "비용": the monthly budget and the hard-stop switch (writes only);
 * - Advanced: callback port and the maximum weighted text length;
 * - the callback address to register on X, with a copy button and a warning
 *   when the loopback helper could not open its port;
 * - the per-tool limits and prices.
 *
 * The Client ID is sent to /connect as a query parameter, so saving it applies
 * without restarting DSH. Budget and port are read when the plugin starts.
 * The helper's state comes from the Host route api/dsh-app-x/auth-server.
 */

window.__ModuleLoader__.load({
  id: '@dsh-korean/app-x',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'xSettings'
    const REF = 'X_OAUTH_TOKENS'
    const SETTINGS_NS = 'x'
    const AUTH_STATUS_ROUTE = 'api/dsh-app-x/auth-server'
    const SERVER_STATES = ['starting', 'listening', 'port-in-use', 'off', 'error']
    const DEFAULT_PORT = 8787

    const ko = {
      statusConnected: '연결됨',
      statusNeeded: '연결 필요',
      statusChecking: '확인 중',
      statusUnknown: '확인 못 함',
      statusExpired: '토큰 만료',
      budgetShort: '이번 달 예산',
      accountTitle: '계정 연결',
      intro: 'X 앱을 하나 만들어 아래 콜백 주소를 등록하고, OAuth 2.0 Client ID를 넣은 뒤 연결하세요.',
      clientIdLabel: 'OAuth 2.0 Client ID',
      clientIdPlaceholder: '예: M1M5R3BMVy13QmpScXkzTUt5OE46MTpjaQ',
      clientIdHint: 'console.x.com → 앱 → Keys and tokens의 Client ID입니다. 앱 유형은 Native App(공개 클라이언트)을 권장합니다.',
      callbackLabel: 'X에 등록할 콜백 주소',
      callbackHint: 'X 개발자 포털의 앱 설정 → User authentication settings → Callback URI에 글자 그대로 넣으세요. localhost가 아니라 127.0.0.1이어야 하고, 끝에 /를 붙이지 않아요.',
      callbackSpare: '포트를 바꿀 때를 대비해 http://127.0.0.1:{next}/callback도 함께 등록해 두면 편해요. 앱 하나에 10개까지 등록할 수 있어요.',
      copy: '복사',
      copied: '콜백 주소를 복사했어요',
      copyFailed: '복사하지 못했어요. 주소 칸을 눌러 직접 복사해 주세요',
      portInUse: '포트 {port}을(를) 다른 프로그램이 쓰고 있어 로그인 도우미를 열지 못했어요. 고급에서 콜백 포트를 다른 번호(예: {next})로 바꿔 저장하고, X 개발자 포털의 콜백 주소도 같은 포트로 바꾼 뒤 DSH를 다시 시작하세요.',
      serverOff: '콜백 포트가 0이라 로그인 도우미가 꺼져 있어요. 고급에서 포트를 정하고 DSH를 다시 시작하세요.',
      restartNeeded: '콜백 포트를 {port}(으)로 바꿨어요. DSH를 다시 시작해야 새 포트로 연결할 수 있어요. X 개발자 포털의 콜백 주소도 위 주소로 바꿔 두세요.',
      serverError: '로그인 도우미를 열지 못했어요: {message}',
      connect: 'X에 연결',
      connectSaved: '저장 후 연결할 수 있어요',
      check: '연결 확인',
      disconnect: '연결 해제',
      disconnectConfirm: '저장된 토큰을 지울까요?',
      disconnectConfirmAction: '지우기',
      cancel: '취소',
      save: '저장',
      saving: '저장 중',
      savedLabel: '저장됨',
      budgetTitle: '비용',
      budgetLabel: '월 예산 (달러)',
      budgetHint: 'X API는 읽기·쓰기마다 과금합니다. 80%에서 경고하고, 하드 스톱을 켜면 쓰기만 막습니다. 0은 무제한입니다.',
      hardStopLabel: '하드 스톱 (예산을 넘으면 쓰기 차단)',
      advancedTitle: '고급',
      portLabel: '콜백 포트',
      portHint: '다른 프로그램이 이 포트를 쓰고 있으면 바꾸세요. 바꾸면 X 개발자 포털의 콜백 주소도 같이 바꿔야 해요. 0이면 로그인 도우미를 끕니다.',
      weightedLabel: '글 최대 가중치',
      weightedHint: '기본 280. X Premium 계정이면 더 높일 수 있습니다. 한글은 글자당 2로 셉니다.',
      restartNote: '예산·포트·가중치는 DSH를 다시 시작해야 적용됩니다. Client ID는 저장하면 바로 연결에 쓰입니다.',
      limitsTitle: '요청별 제한',
      limit1: '글: 280 가중치(한글 140자), 사진 4장·장당 5MB, 인용 불가',
      limit2: '게시 단가: 일반 $0.015, 링크 포함 $0.200, 대체 텍스트 장당 $0.005',
      limit3: '타임라인·멘션: 최대 100건, 건당 $0.005',
      limit4: '검색: 최근 7일, 최대 100건, 건당 $0.005',
      limit5: '스레드: 글 1건 + conversation_id 검색, 건당 $0.005',
      limit6: '프로필: 건당 $0.010, 내 계정 데이터는 $0.001',
      limit7: '삭제: $0.010, 내가 쓴 글만',
      limit8: 'X에는 알림 API가 없어 멘션으로 대체합니다',
      readOnly: '설정을 쓸 수 없습니다',
      settingsSaved: '저장했습니다',
      settingsFailed: '저장하지 못했습니다',
      settingsUnavailable: '설정 서비스를 쓸 수 없습니다',
      clientIdRequired: 'Client ID를 먼저 저장해 주세요',
      credentialsUnavailable: '자격 증명 저장소를 쓸 수 없습니다',
      disconnectDone: '연결을 해제했습니다',
      disconnectFailed: '연결을 해제하지 못했습니다',
      connectFailed: '연결 상태를 확인하지 못했습니다',
      budgetInvalid: '0 이상의 숫자를 넣어 주세요'
    }

    const en = {
      statusConnected: 'Connected',
      statusNeeded: 'Not connected',
      statusChecking: 'Checking',
      statusUnknown: 'Unknown',
      statusExpired: 'Token expired',
      budgetShort: 'Monthly budget',
      accountTitle: 'Account',
      intro: 'Create an X app, register the callback address below on it, paste its OAuth 2.0 Client ID, then connect.',
      clientIdLabel: 'OAuth 2.0 Client ID',
      clientIdPlaceholder: 'e.g. M1M5R3BMVy13QmpScXkzTUt5OE46MTpjaQ',
      clientIdHint: 'The Client ID under Keys and tokens at console.x.com. A Native App (public client) is recommended.',
      callbackLabel: 'Callback address for X',
      callbackHint: 'Paste it exactly into Callback URI under User authentication settings in the X developer portal. Use 127.0.0.1, not localhost, and no trailing slash.',
      callbackSpare: 'In case you change the port later, also register http://127.0.0.1:{next}/callback. An app can hold up to 10.',
      copy: 'Copy',
      copied: 'Copied the callback address',
      copyFailed: 'Could not copy. Select the address and copy it yourself',
      portInUse: 'Another program is using port {port}, so the login helper could not start. Under Advanced, pick another callback port (e.g. {next}), save, change the callback in the X developer portal to match, then restart DSH.',
      serverOff: 'The callback port is 0, so the login helper is off. Set a port under Advanced and restart DSH.',
      restartNeeded: 'The callback port is now {port}. Restart DSH to connect on it, and change the callback in the X developer portal to the address above.',
      serverError: 'The login helper could not start: {message}',
      connect: 'Connect X',
      connectSaved: 'Save the Client ID first',
      check: 'Check connection',
      disconnect: 'Disconnect',
      disconnectConfirm: 'Delete the saved tokens?',
      disconnectConfirmAction: 'Delete',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving',
      savedLabel: 'Saved',
      budgetTitle: 'Cost',
      budgetLabel: 'Monthly budget (USD)',
      budgetHint: 'X bills every read and write. Warns at 80%; hard stop blocks writes only. 0 means unlimited.',
      hardStopLabel: 'Hard stop (block writes over budget)',
      advancedTitle: 'Advanced',
      portLabel: 'Callback port',
      portHint: 'Change it if another program uses this port, then change the callback in the X developer portal too. 0 turns the login helper off.',
      weightedLabel: 'Maximum weighted text',
      weightedHint: '280 by default. X Premium accounts can raise it. Korean counts 2 per character.',
      restartNote: 'Budget, port and weight apply after DSH restarts. The Client ID applies as soon as it is saved.',
      limitsTitle: 'Limits per request',
      limit1: 'Post: 280 weighted (140 Korean), 4 images of 5 MB, no quotes',
      limit2: 'Post price: $0.015, $0.200 with a link, $0.005 per alt text',
      limit3: 'Timeline and mentions: up to 100, $0.005 each',
      limit4: 'Search: last 7 days, up to 100, $0.005 each',
      limit5: 'Thread: one post plus a conversation_id search, $0.005 each',
      limit6: 'Profile: $0.010; your own data costs $0.001',
      limit7: 'Delete: $0.010, your own posts only',
      limit8: 'X has no notification API, so mentions stand in',
      readOnly: 'Settings are read-only',
      settingsSaved: 'Saved',
      settingsFailed: 'Could not save',
      settingsUnavailable: 'Settings service unavailable',
      clientIdRequired: 'Save a Client ID first',
      credentialsUnavailable: 'Credential store unavailable',
      disconnectDone: 'Disconnected',
      disconnectFailed: 'Could not disconnect',
      connectFailed: 'Could not read the connection',
      budgetInvalid: 'Enter a number of 0 or more'
    }

    const zh = {
      statusConnected: '已连接',
      statusNeeded: '需要连接',
      statusChecking: '检查中',
      statusUnknown: '无法确认',
      statusExpired: '令牌已过期',
      budgetShort: '本月预算',
      accountTitle: '连接账号',
      intro: '请在 X 开发者平台创建一个应用，将下方回调地址填入应用设置，然后输入 OAuth 2.0 Client ID 并连接。',
      clientIdLabel: 'OAuth 2.0 Client ID',
      clientIdPlaceholder: '例如: M1M5R3BMVy13QmpScXkzTUt5OE46MTpjaQ',
      clientIdHint: '位于 console.x.com → 应用 → Keys and tokens 的 Client ID。应用类型建议选 Native App（公开客户端）。',
      callbackLabel: '填入 X 的回调地址',
      callbackHint: '请一字不差粘贴到 X 开发者平台 App settings → User authentication settings → Callback URI。必须用 127.0.0.1 而非 localhost，且末尾不能带 /。',
      callbackSpare: '为方便日后更换端口，建议一并添加 http://127.0.0.1:{next}/callback。每个应用最多可注册 10 个。',
      copy: '复制',
      copied: '已复制回调地址',
      copyFailed: '未能自动复制，请选中地址栏手动复制',
      portInUse: '端口 {port} 正被其他程序占用，登录助手无法启动。请在“高级”中更换端口（例如 {next}）并保存，同步修改 X 开发者平台的回调地址后重启 DSH。',
      serverOff: '回调端口设为 0，登录助手已关闭。请在“高级”中设置端口并重启 DSH。',
      restartNeeded: '回调端口已改为 {port}，需要重启 DSH 才能使用新端口连接，并请同步更新 X 开发者平台的回调地址。',
      serverError: '无法启动登录助手：{message}',
      connect: '连接 X',
      connectSaved: '请先保存 Client ID',
      check: '检查连接',
      disconnect: '断开连接',
      disconnectConfirm: '确定清除已保存的令牌吗？',
      disconnectConfirmAction: '清除',
      cancel: '取消',
      save: '保存',
      saving: '保存中',
      savedLabel: '已保存',
      budgetTitle: '费用与预算',
      budgetLabel: '月度预算（美元）',
      budgetHint: 'X API 对每次读写都会计费。达到 80% 时发出提醒；开启硬限制后超出预算将阻止写入。填 0 为不限。',
      hardStopLabel: '硬限制（超出预算时拦截写入）',
      advancedTitle: '高级设置',
      portLabel: '回调端口',
      portHint: '若端口被占用可在此更改，并需同步更新 X 开发者平台中的回调地址。填 0 可关闭登录助手。',
      weightedLabel: '最大加权字符数',
      weightedHint: '默认为 280。X Premium 账号可在上方调高。韩文/中日文每字符按 2 计算。',
      restartNote: '预算、端口与字符上限在重启 DSH 后生效；Client ID 保存后立即可用于连接。',
      limitsTitle: '单次请求限制',
      limit1: '发帖：上限 280 加权字符（韩文 140 字），最多 4 张图片（每张 5 MB），不支持引用转发',
      limit2: '发帖单价：普通 $0.015，含链接 $0.200，含 ALT 图片每张 $0.005',
      limit3: '时间线·提及：单次最多 100 条，每条 $0.005',
      limit4: '搜索：最近 7 天，单次最多 100 条，每条 $0.005',
      limit5: '帖文串：读取 1 条 + conversation_id 搜索，每条 $0.005',
      limit6: '个人资料：每条 $0.010，本人账号数据 $0.001',
      limit7: '删除：$0.010，仅限自己发布的帖文',
      limit8: 'X 未提供通知列表接口，改用提及（Mentions）替代',
      readOnly: '当前设置为只读，无法修改',
      settingsSaved: '已保存',
      settingsFailed: '保存失败',
      settingsUnavailable: '无法使用设置服务',
      clientIdRequired: '请先保存 Client ID',
      credentialsUnavailable: '凭据存储不可用',
      disconnectDone: '已断开连接',
      disconnectFailed: '断开连接失败',
      connectFailed: '无法确认连接状态',
      budgetInvalid: '请输入大于等于 0 的数字'
    }

    const ja = {
      statusConnected: '接続済み',
      statusNeeded: '未接続',
      statusChecking: '確認中',
      statusUnknown: '確認不可',
      statusExpired: 'トークン期限切れ',
      budgetShort: '今月の予算',
      accountTitle: 'アカウント接続',
      intro: 'X 開発者ポータルでアプリを作成し、下のコールバック URL を登録したうえで OAuth 2.0 Client ID を入力して接続してください。',
      clientIdLabel: 'OAuth 2.0 Client ID',
      clientIdPlaceholder: '例: M1M5R3BMVy13QmpScXkzTUt5OE46MTpjaQ',
      clientIdHint: 'console.x.com → アプリ → Keys and tokens の Client ID です。アプリ種別は Native App（パブリッククライアント）推奨です。',
      callbackLabel: 'X に登録するコールバック URL',
      callbackHint: 'X 開発者ポータルの App settings → User authentication settings → Callback URI にそのまま貼り付けてください。localhost ではなく 127.0.0.1 を使い、末尾に / は付けません。',
      callbackSpare: 'ポート変更に備え http://127.0.0.1:{next}/callback も併せて登録しておくと便利です（1 アプリ 10 件まで）。',
      copy: 'コピー',
      copied: 'コールバック URL をコピーしました',
      copyFailed: 'コピーできませんでした。入力欄から直接コピーしてください',
      portInUse: 'ポート {port} は別のアプリが使用中のためログイン補助を起動できませんでした。詳細設定でポートを変更（例: {next}）して保存し、X 側のコールバック URL も同じ番号へ変更してから DSH を再起動してください。',
      serverOff: 'コールバックポートが 0 のためログイン補助はオフです。詳細設定でポートを指定し DSH を再起動してください。',
      restartNeeded: 'コールバックポートを {port} に変更しました。新しいポートで接続するには DSH の再起動と X 側のコールバック URL 変更が必要です。',
      serverError: 'ログイン補助を起動できませんでした: {message}',
      connect: 'X に接続',
      connectSaved: '先に Client ID を保存してください',
      check: '接続確認',
      disconnect: '接続解除',
      disconnectConfirm: '保存済みのトークンを削除しますか？',
      disconnectConfirmAction: '削除',
      cancel: 'キャンセル',
      save: '保存',
      saving: '保存中',
      savedLabel: '保存済み',
      budgetTitle: '費用・予算',
      budgetLabel: '月間予算（ドル）',
      budgetHint: 'X API は読み書きのたびに課金されます。80% で警告し、ハードストップを有効にすると書き込みのみブロックします（0 で無制限）。',
      hardStopLabel: 'ハードストップ（予算超過時に書き込みを停止）',
      advancedTitle: '詳細設定',
      portLabel: 'コールバックポート',
      portHint: '他アプリと競合する場合は変更し、X 開発者ポータル側のコールバック URL も合わせて変更してください。0 でログイン補助を無効化します。',
      weightedLabel: '最大重み付け文字数',
      weightedHint: '既定は 280。X Premium アカウントなら引き上げられます。日本語・韓国語は 1 文字あたり 2 で計算されます。',
      restartNote: '予算・ポート・文字数上限は DSH 再起動後に反映されます。Client ID は保存後すぐ接続に使えます。',
      limitsTitle: '1 回のリクエスト制限',
      limit1: '投稿：重み付け 280 文字（韓・日 140 文字）、画像 4 枚・各 5 MB まで、引用投稿不可',
      limit2: '投稿単価：通常 $0.015、リンクあり $0.200、ALT テキスト付き画像 1 枚 $0.005',
      limit3: 'タイムライン・メンション：最大 100 件、1 件 $0.005',
      limit4: '検索：直近 7 日間、最大 100 件、1 件 $0.005',
      limit5: 'スレッド：親投稿 1 件 + conversation_id 検索、1 件 $0.005',
      limit6: 'プロフィール：1 件 $0.010、自分のアカウント情報は $0.001',
      limit7: '削除：$0.010、自身の投稿のみ対象',
      limit8: 'X に通知 API がないためメンションで代替します',
      readOnly: '設定は読み取り専用のため変更できません',
      settingsSaved: '保存しました',
      settingsFailed: '保存できませんでした',
      settingsUnavailable: '設定サービスを利用できません',
      clientIdRequired: '先に Client ID を保存してください',
      credentialsUnavailable: '資格情報ストアを利用できません',
      disconnectDone: '接続を解除しました',
      disconnectFailed: '接続を解除できませんでした',
      connectFailed: '接続状態を確認できませんでした',
      budgetInvalid: '0 以上の数値を入力してください'
    }

    const es = {
      ...en,
      statusConnected: 'Conectado',
      statusNeeded: 'Sin conectar',
      statusChecking: 'Comprobando',
      statusUnknown: 'Desconocido',
      statusExpired: 'Token caducado',
      budgetShort: 'Presupuesto mensual',
      accountTitle: 'Cuenta',
      intro: 'Crea una app en X, registra debajo la URL de callback, pega tu OAuth 2.0 Client ID y conecta.',
      callbackLabel: 'Dirección de callback para X',
      copy: 'Copiar',
      copied: 'Dirección de callback copiada',
      connect: 'Conectar X',
      connectSaved: 'Guarda primero el Client ID',
      check: 'Comprobar conexión',
      disconnect: 'Desconectar',
      disconnectConfirm: '¿Eliminar los tokens guardados?',
      disconnectConfirmAction: 'Eliminar',
      cancel: 'Cancelar',
      save: 'Guardar',
      saving: 'Guardando',
      savedLabel: 'Guardado',
      budgetTitle: 'Coste',
      budgetLabel: 'Presupuesto mensual (USD)',
      hardStopLabel: 'Límite estricto (bloquear escrituras sobre presupuesto)',
      advancedTitle: 'Avanzado',
      portLabel: 'Puerto de callback',
      weightedLabel: 'Texto ponderado máximo',
      limitsTitle: 'Límites por solicitud',
      readOnly: 'Los ajustes son de solo lectura',
      settingsSaved: 'Guardado',
      settingsFailed: 'No se pudo guardar',
      disconnectDone: 'Desconectado',
      budgetInvalid: 'Introduce un número igual o mayor que 0'
    }

    const fr = {
      ...en,
      statusConnected: 'Connecté',
      statusNeeded: 'Non connecté',
      statusChecking: 'Vérification',
      statusUnknown: 'Inconnu',
      statusExpired: 'Jeton expiré',
      budgetShort: 'Budget mensuel',
      accountTitle: 'Compte',
      intro: 'Créez une app X, enregistrez l’URL de rappel ci-dessous, collez votre OAuth 2.0 Client ID puis connectez.',
      callbackLabel: 'Adresse de rappel pour X',
      copy: 'Copier',
      copied: 'Adresse de rappel copiée',
      connect: 'Connecter X',
      connectSaved: 'Enregistrez d’abord le Client ID',
      check: 'Vérifier la connexion',
      disconnect: 'Déconnecter',
      disconnectConfirm: 'Supprimer les jetons enregistrés ?',
      disconnectConfirmAction: 'Supprimer',
      cancel: 'Annuler',
      save: 'Enregistrer',
      saving: 'Enregistrement',
      savedLabel: 'Enregistré',
      budgetTitle: 'Coût',
      budgetLabel: 'Budget mensuel (USD)',
      hardStopLabel: 'Arrêt strict (bloquer les écritures au-delà du budget)',
      advancedTitle: 'Avancé',
      portLabel: 'Port de rappel',
      weightedLabel: 'Longueur pondérée maximale',
      limitsTitle: 'Limites par requête',
      readOnly: 'Les paramètres sont en lecture seule',
      settingsSaved: 'Enregistré',
      settingsFailed: 'Impossible d’enregistrer',
      disconnectDone: 'Déconnecté',
      budgetInvalid: 'Saisissez un nombre supérieur ou égal à 0'
    }

    const de = {
      ...en,
      statusConnected: 'Verbunden',
      statusNeeded: 'Nicht verbunden',
      statusChecking: 'Prüfe',
      statusUnknown: 'Unbekannt',
      statusExpired: 'Token abgelaufen',
      budgetShort: 'Monatsbudget',
      accountTitle: 'Konto',
      intro: 'Erstelle eine X-App, trage die Callback-URL unten ein, füge die OAuth 2.0 Client ID hinzu und verbinde.',
      callbackLabel: 'Callback-Adresse für X',
      copy: 'Kopieren',
      copied: 'Callback-Adresse kopiert',
      connect: 'X verbinden',
      connectSaved: 'Zuerst Client ID speichern',
      check: 'Verbindung prüfen',
      disconnect: 'Trennen',
      disconnectConfirm: 'Gespeicherte Tokens löschen?',
      disconnectConfirmAction: 'Löschen',
      cancel: 'Abbrechen',
      save: 'Speichern',
      saving: 'Speichere',
      savedLabel: 'Gespeichert',
      budgetTitle: 'Kosten',
      budgetLabel: 'Monatsbudget (USD)',
      hardStopLabel: 'Hartes Limit (Schreibzugriffe über Budget sperren)',
      advancedTitle: 'Erweitert',
      portLabel: 'Callback-Port',
      weightedLabel: 'Maximale gewichtete Länge',
      limitsTitle: 'Limits pro Abruf',
      readOnly: 'Einstellungen sind schreibgeschützt',
      settingsSaved: 'Gespeichert',
      settingsFailed: 'Speichern fehlgeschlagen',
      disconnectDone: 'Getrennt',
      budgetInvalid: 'Zahl >= 0 eingeben'
    }

    const ru = {
      ...en,
      statusConnected: 'Подключено',
      statusNeeded: 'Не подключено',
      statusChecking: 'Проверка',
      statusUnknown: 'Неизвестно',
      statusExpired: 'Токен истёк',
      budgetShort: 'Месячный бюджет',
      accountTitle: 'Аккаунт',
      intro: 'Создайте приложение X, добавьте указанный адрес обратного вызова, вставьте OAuth 2.0 Client ID и подключитесь.',
      callbackLabel: 'Адрес обратного вызова для X',
      copy: 'Копировать',
      copied: 'Адрес скопирован',
      connect: 'Подключить X',
      connectSaved: 'Сначала сохраните Client ID',
      check: 'Проверить подключение',
      disconnect: 'Отключить',
      disconnectConfirm: 'Удалить сохранённые токены?',
      disconnectConfirmAction: 'Удалить',
      cancel: 'Отмена',
      save: 'Сохранить',
      saving: 'Сохранение',
      savedLabel: 'Сохранено',
      budgetTitle: 'Стоимость',
      budgetLabel: 'Месячный бюджет (USD)',
      hardStopLabel: 'Жёсткий стоп (блокировать запись сверх бюджета)',
      advancedTitle: 'Дополнительно',
      portLabel: 'Порт обратного вызова',
      weightedLabel: 'Макс. взвешенная длина',
      limitsTitle: 'Ограничения на запрос',
      readOnly: 'Настройки доступны только для чтения',
      settingsSaved: 'Сохранено',
      settingsFailed: 'Не удалось сохранить',
      disconnectDone: 'Отключено',
      budgetInvalid: 'Введите число >= 0'
    }

    const pt = {
      ...en,
      statusConnected: 'Conectado',
      statusNeeded: 'Não conectado',
      statusChecking: 'Verificando',
      statusUnknown: 'Desconhecido',
      statusExpired: 'Token expirado',
      budgetShort: 'Orçamento mensal',
      accountTitle: 'Conta',
      intro: 'Crie um app do X, registre o callback abaixo, cole o OAuth 2.0 Client ID e conecte.',
      callbackLabel: 'Endereço de callback para o X',
      copy: 'Copiar',
      copied: 'Endereço de callback copiado',
      connect: 'Conectar X',
      connectSaved: 'Salve o Client ID primeiro',
      check: 'Verificar conexão',
      disconnect: 'Desconectar',
      disconnectConfirm: 'Excluir os tokens salvos?',
      disconnectConfirmAction: 'Excluir',
      cancel: 'Cancelar',
      save: 'Salvar',
      saving: 'Salvando',
      savedLabel: 'Salvo',
      budgetTitle: 'Custo',
      budgetLabel: 'Orçamento mensal (USD)',
      hardStopLabel: 'Bloqueio rígido (impedir gravações acima do orçamento)',
      advancedTitle: 'Avançado',
      portLabel: 'Porta de callback',
      weightedLabel: 'Máximo de texto ponderado',
      limitsTitle: 'Limites por solicitação',
      readOnly: 'Configurações em modo somente leitura',
      settingsSaved: 'Salvo',
      settingsFailed: 'Não foi possível salvar',
      disconnectDone: 'Desconectado',
      budgetInvalid: 'Digite um número maior ou igual a 0'
    }

    const color = {
      primary: 'var(--dsw-alias-label-primary, #111827)',
      secondary: 'var(--dsw-alias-label-secondary, #374151)',
      tertiary: 'var(--dsw-alias-label-tertiary, #4b5563)',
      border: 'var(--dsw-alias-border-secondary, #d1d5db)',
      divider: 'var(--dsw-alias-border-tertiary, #e5e7eb)',
      base: 'var(--dsw-alias-bg-base, #fff)',
      brand: 'var(--dsw-alias-brand-primary, #2563eb)',
      link: 'var(--dsw-alias-link, #2563eb)',
      success: 'var(--dsw-alias-label-success, #15803d)',
      danger: 'var(--dsw-alias-label-danger, #b91c1c)'
    }

    const styles = {
      card: { display: 'grid', gap: 20, maxWidth: 560, color: color.primary },
      status: { margin: 0, fontSize: 12, lineHeight: 1.5, color: color.tertiary, wordBreak: 'keep-all', overflowWrap: 'anywhere' },
      dot: { padding: '0 6px', color: color.tertiary },
      section: { display: 'grid', gap: 10, paddingTop: 16, borderTop: `1px solid ${color.divider}` },
      sectionTitle: { margin: 0, fontSize: 13, fontWeight: 600, lineHeight: 1.5, color: color.primary, wordBreak: 'keep-all' },
      field: { display: 'grid', gap: 4 },
      fieldLabel: { fontSize: 12, fontWeight: 500, lineHeight: 1.5, color: color.secondary, wordBreak: 'keep-all' },
      input: {
        width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 40,
        padding: '8px 10px', borderRadius: 6, border: `1px solid ${color.tertiary}`,
        background: color.base, color: color.primary, fontSize: 14
      },
      number: {
        width: 140, boxSizing: 'border-box', minHeight: 40,
        padding: '8px 10px', borderRadius: 6, border: `1px solid ${color.tertiary}`,
        background: color.base, color: color.primary, fontSize: 14
      },
      copyRow: { display: 'flex', alignItems: 'center', gap: 8 },
      code: {
        flex: '1 1 auto', minWidth: 0, boxSizing: 'border-box', minHeight: 40,
        padding: '8px 10px', borderRadius: 6, border: `1px solid ${color.border}`,
        background: 'transparent', color: color.primary, fontSize: 14,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
      },
      checkboxRow: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 36 },
      checkbox: { width: 16, height: 16, margin: 0 },
      hint: { margin: 0, fontSize: 12, lineHeight: 1.5, color: color.tertiary, wordBreak: 'keep-all', overflowWrap: 'break-word' },
      details: { margin: 0, paddingTop: 16, borderTop: `1px solid ${color.divider}`, fontSize: 12, lineHeight: 1.6 },
      summary: { cursor: 'pointer', fontWeight: 500, fontSize: 12, color: color.secondary, minHeight: 32, width: 'fit-content', lineHeight: '32px', wordBreak: 'keep-all' },
      detailsBody: { display: 'grid', gap: 12, paddingTop: 8 },
      actions: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
      primary: { minHeight: 40, padding: '0 16px', borderRadius: 6, border: '1px solid transparent', background: color.brand, color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' },
      outline: { minHeight: 40, padding: '0 14px', borderRadius: 6, border: `1px solid ${color.secondary}`, background: 'transparent', color: color.primary, fontSize: 14, cursor: 'pointer' },
      secondarySmall: { minHeight: 36, padding: '0 10px', borderRadius: 6, border: `1px solid ${color.border}`, background: 'transparent', color: color.secondary, fontSize: 12, cursor: 'pointer' },
      dangerSmall: { minHeight: 36, padding: '0 10px', borderRadius: 6, border: `1px solid ${color.danger}`, background: 'transparent', color: color.danger, fontSize: 12, cursor: 'pointer' },
      linkButton: { display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 14px', borderRadius: 6, border: `1px solid ${color.secondary}`, color: color.primary, textDecoration: 'none', fontSize: 14 },
      linkDisabled: { display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 14px', borderRadius: 6, border: `1px solid ${color.border}`, color: color.tertiary, textDecoration: 'none', fontSize: 14 },
      success: { margin: 0, fontSize: 12, lineHeight: 1.5, color: color.success, wordBreak: 'keep-all', overflowWrap: 'break-word' },
      danger: { margin: 0, fontSize: 12, lineHeight: 1.5, color: color.danger, wordBreak: 'keep-all', overflowWrap: 'break-word' },
      limits: { margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 4, wordBreak: 'keep-all', overflowWrap: 'break-word' },
      limitKeys: ['limit1', 'limit2', 'limit3', 'limit4', 'limit5', 'limit6', 'limit7', 'limit8']
    }

    function fill(template, vars) {
      return String(template).replace(/\{(\w+)\}/gu, (match, name) => (vars[name] === undefined ? match : String(vars[name])))
    }

    function withDetail(text, error) {
      const detail = String(error?.message ?? '').trim()
      return detail === '' ? text : `${text}: ${detail}`
    }

    function disabledStyle(style, disabled) {
      return disabled ? { ...style, opacity: 0.55, cursor: 'not-allowed' } : style
    }

    function toneStyle(tone) {
      return tone === 'danger' ? styles.danger : styles.success
    }

    function formFromSettings(value) {
      const budget = Number(value?.monthlyBudgetUsd)
      const port = Number(value?.callbackPort)
      const weighted = Number(value?.maxWeighted)
      return {
        clientId: typeof value?.clientId === 'string' ? value.clientId : '',
        monthlyBudgetUsd: Number.isFinite(budget) ? String(budget) : '10',
        hardStop: value?.hardStop === true,
        callbackPort: Number.isFinite(port) ? String(port) : '8787',
        maxWeighted: Number.isFinite(weighted) ? String(weighted) : '280'
      }
    }

    function settingsPatch(form) {
      const budget = Number(form?.monthlyBudgetUsd)
      const port = Number(form?.callbackPort)
      const weighted = Number(form?.maxWeighted)
      return {
        clientId: String(form?.clientId ?? '').trim(),
        monthlyBudgetUsd: Number.isFinite(budget) && budget >= 0 ? budget : 10,
        hardStop: form?.hardStop === true,
        callbackPort: Number.isInteger(port) && port >= 0 && port <= 65535 ? port : 8787,
        maxWeighted: Number.isFinite(weighted) && weighted >= 1 ? Math.trunc(weighted) : 280
      }
    }

    async function readBundleSettings(settings) {
      if (!settings || typeof settings.describe !== 'function') return null
      const response = await settings.describe()
      if (!response?.ok) return null
      const namespaces = Array.isArray(response.value?.namespaces) ? response.value.namespaces : []
      const own = namespaces.find((entry) => String(entry?.ns) === SETTINGS_NS) ??
        namespaces.find((entry) => entry?.value && ('clientId' in entry.value || 'monthlyBudgetUsd' in entry.value))
      if (own === undefined) return null
      return {
        ns: String(own.ns),
        revision: own.revision,
        value: own.value ?? {},
        writable: response.value?.writable !== false
      }
    }

    async function readTokens(credentials) {
      if (!credentials || typeof credentials.resolve !== 'function') {
        return { phase: 'unavailable', connected: false, writable: false }
      }
      try {
        const hit = await credentials.resolve(REF)
        const raw = typeof hit?.value === 'string' ? hit.value : ''
        if (raw === '') return { phase: 'ready', connected: false, writable: true, handle: '', expiresAt: '' }
        const parsed = JSON.parse(raw)
        return {
          phase: 'ready',
          connected: true,
          writable: true,
          handle: typeof parsed?.handle === 'string' ? parsed.handle : '',
          expiresAt: typeof parsed?.expiresAt === 'number' ? new Date(parsed.expiresAt).toISOString() : '',
          expired: typeof parsed?.expiresAt === 'number' ? parsed.expiresAt <= Date.now() : false
        }
      } catch {
        return { phase: 'error', connected: false, writable: false }
      }
    }

    function connectUrl(saved) {
      const port = Number(saved?.callbackPort)
      const clientId = String(saved?.clientId ?? '').trim()
      if (clientId === '' || !Number.isInteger(port) || port <= 0) return ''
      return `http://127.0.0.1:${port}/connect?client_id=${encodeURIComponent(clientId)}`
    }

    async function readServerStatus(fetchImpl = globalThis.fetch) {
      try {
        const response = await fetchImpl(AUTH_STATUS_ROUTE, { cache: 'no-store' })
        if (!response?.ok) return null
        const body = await response.json()
        if (!SERVER_STATES.includes(body?.state)) return null
        const port = Number(body.port)
        return {
          state: body.state,
          port: Number.isInteger(port) ? port : 0,
          callbackUrl: typeof body.callbackUrl === 'string' ? body.callbackUrl : '',
          message: typeof body.message === 'string' ? body.message : ''
        }
      } catch {
        // An older DSH without plugin routes: fall back to the saved port.
        return null
      }
    }

    /**
     * What the account section shows: the callback to register (from the saved
     * port), the connect link (from the port the helper really opened) and at
     * most one problem. `server` is null when the helper's state is unknown.
     */
    function callbackView(saved, server) {
      const raw = Number(saved?.callbackPort)
      const port = Number.isInteger(raw) && raw >= 0 && raw <= 65535 ? raw : DEFAULT_PORT
      const view = { callbackUrl: port > 0 ? `http://127.0.0.1:${port}/callback` : '', connectUrl: '', problem: null, port }
      if (port === 0) return { ...view, problem: { key: 'serverOff', vars: {} } }
      if (server === null || server === undefined) return { ...view, connectUrl: connectUrl({ ...saved, callbackPort: port }) }
      if (server.port !== port) return { ...view, problem: { key: 'restartNeeded', vars: { port } } }
      if (server.state === 'port-in-use') {
        return { ...view, problem: { key: 'portInUse', vars: { port, next: port < 65535 ? port + 1 : port - 1 } } }
      }
      if (server.state === 'error') return { ...view, problem: { key: 'serverError', vars: { message: server.message } } }
      if (server.state === 'off') return { ...view, problem: { key: 'serverOff', vars: {} } }
      return { ...view, connectUrl: connectUrl({ ...saved, callbackPort: server.port }) }
    }

    function CallbackField({ t, view, onCopy }) {
      const problem = view.problem === null
        ? null
        : h('p', { role: 'alert', style: styles.danger }, fill(t(view.problem.key), view.problem.vars))
      if (view.callbackUrl === '') return h('div', { style: styles.field }, problem)
      const next = view.port < 65535 ? view.port + 1 : view.port - 1
      return h('div', { style: styles.field },
        h('label', { htmlFor: 'x-callback-url', style: styles.fieldLabel }, t('callbackLabel')),
        h('div', { style: styles.copyRow },
          h('input', {
            id: 'x-callback-url',
            type: 'text',
            readOnly: true,
            spellCheck: false,
            value: view.callbackUrl,
            onFocus: (event) => event.target.select(),
            style: styles.code
          }),
          h('button', { type: 'button', onClick: onCopy, style: styles.outline }, t('copy'))
        ),
        h('p', { style: styles.hint }, t('callbackHint')),
        h('p', { style: styles.hint }, fill(t('callbackSpare'), { next })),
        problem
      )
    }

    function stateLabel(connection, t) {
      if (connection?.phase === 'checking') return t('statusChecking')
      if (connection?.phase !== 'ready') return t('statusUnknown')
      if (connection?.connected !== true) return t('statusNeeded')
      return t('statusConnected')
    }

    function LoginCard(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => ko[key] ?? key
      const credentials = props.credentials
      const settings = props.settings
      const [connection, setConnection] = React.useState({ phase: 'checking', connected: false })
      const [saved, setSaved] = React.useState(formFromSettings({}))
      const [form, setForm] = React.useState(formFromSettings({}))
      const [settingsWritable, setSettingsWritable] = React.useState(true)
      const [busy, setBusy] = React.useState(null)
      const [message, setMessage] = React.useState(null)
      const [confirming, setConfirming] = React.useState(false)
      const [server, setServer] = React.useState(null)

      const working = busy !== null
      const dirty = JSON.stringify(settingsPatch(form)) !== JSON.stringify(settingsPatch(saved))
      const view = callbackView(saved, server)
      const url = view.connectUrl

      const reload = React.useCallback(async () => {
        const info = await readBundleSettings(settings)
        if (info !== null) {
          setSaved(formFromSettings(info.value))
          setForm((current) => (dirty ? current : formFromSettings(info.value)))
          setSettingsWritable(info.writable)
        }
        setServer(await readServerStatus())
        const tokens = await readTokens(credentials)
        setConnection(tokens)
      }, [credentials, settings])

      React.useEffect(() => {
        let alive = true
        void reload().catch((error) => {
          if (!alive) return
          setConnection({ phase: 'error', connected: false, writable: false })
          setMessage({ tone: 'danger', text: withDetail(t('connectFailed'), error) })
        })
        return () => {
          alive = false
        }
      }, [reload, t])

      const onSave = async () => {
        setBusy('save')
        setMessage(null)
        try {
          if (!settingsWritable) throw new Error(t('readOnly'))
          if (typeof settings?.update !== 'function') throw new Error(t('settingsUnavailable'))
          const latest = await readBundleSettings(settings)
          if (latest === null) throw new Error(t('settingsUnavailable'))
          if (!latest.writable) throw new Error(t('readOnly'))
          const patch = settingsPatch(form)
          const response = await settings.update(latest.ns, patch, latest.revision)
          if (response && response.ok === false) throw new Error(response.error?.message ?? '')
          setSaved(formFromSettings(patch))
          setMessage({ tone: 'success', text: t('settingsSaved') })
        } catch (error) {
          setMessage({ tone: 'danger', text: withDetail(t('settingsFailed'), error) })
        } finally {
          setBusy(null)
        }
      }

      const onCheck = async () => {
        setBusy('check')
        setMessage(null)
        try {
          setServer(await readServerStatus())
          const tokens = await readTokens(credentials)
          setConnection(tokens)
          setMessage(tokens.connected
            ? { tone: 'success', text: tokens.handle === '' ? t('statusConnected') : `@${tokens.handle}` }
            : { tone: 'danger', text: t('statusNeeded') })
        } finally {
          setBusy(null)
        }
      }

      const onCopy = async () => {
        try {
          if (typeof navigator?.clipboard?.writeText !== 'function') throw new Error('clipboard')
          await navigator.clipboard.writeText(view.callbackUrl)
          setMessage({ tone: 'success', text: t('copied') })
        } catch {
          setMessage({ tone: 'danger', text: t('copyFailed') })
        }
      }

      const onDisconnect = async () => {
        if (!confirming) {
          setConfirming(true)
          return
        }
        setBusy('disconnect')
        setMessage(null)
        try {
          if (!credentials || typeof credentials.unset !== 'function') throw new Error(t('credentialsUnavailable'))
          const response = await credentials.unset(REF)
          if (response && response.ok === false) throw new Error(response.message ?? '')
          setConnection({ phase: 'ready', connected: false, writable: true })
          setConfirming(false)
          setMessage({ tone: 'success', text: t('disconnectDone') })
        } catch (error) {
          setMessage({ tone: 'danger', text: withDetail(t('disconnectFailed'), error) })
        } finally {
          setBusy(null)
        }
      }

      const statusText = stateLabel(connection, t)
      const budgetText = `${t('budgetShort')} $${saved.monthlyBudgetUsd}`
      const expires = connection?.expiresAt
        ? new Date(connection.expiresAt).toLocaleString()
        : ''

      return h('div', { style: styles.card },
        h('p', { style: styles.status },
          `X · ${statusText}`,
          connection?.connected && connection.handle ? ` (@${connection.handle})` : '',
          h('span', { style: styles.dot }, '·'),
          budgetText,
          expires ? ` · ${expires}` : ''
        ),

        h('section', { style: styles.section },
          h('h3', { style: styles.sectionTitle }, t('accountTitle')),
          h('p', { style: styles.hint }, t('intro')),
          h('div', { style: styles.field },
            h('label', { htmlFor: 'x-client-id', style: styles.fieldLabel }, t('clientIdLabel')),
            h('input', {
              id: 'x-client-id',
              type: 'text',
              autoComplete: 'off',
              spellCheck: false,
              value: form.clientId,
              placeholder: t('clientIdPlaceholder'),
              disabled: working || !settingsWritable,
              onChange: (event) => setForm((current) => ({ ...current, clientId: event.target.value })),
              style: disabledStyle(styles.input, working || !settingsWritable)
            }),
            h('p', { style: styles.hint }, t('clientIdHint'))
          ),
          h(CallbackField, { t, view, onCopy }),
          h('div', { style: styles.actions },
            h('button', {
              type: 'button',
              onClick: onSave,
              disabled: working || !settingsWritable,
              style: disabledStyle(styles.primary, working || !settingsWritable)
            }, busy === 'save' ? t('saving') : t('save')),
            url === ''
              ? h('span', { style: styles.linkDisabled }, saved.clientId.trim() === '' ? t('connectSaved') : t('connect'))
              : h('a', {
                  href: url,
                  target: '_blank',
                  rel: 'noreferrer',
                  style: styles.linkButton
                }, t('connect')),
            h('button', {
              type: 'button',
              onClick: onCheck,
              disabled: working,
              style: disabledStyle(styles.secondarySmall, working)
            }, t('check')),
            h('button', {
              type: 'button',
              onClick: onDisconnect,
              disabled: working || (connection?.connected !== true && !confirming),
              style: disabledStyle(confirming ? styles.dangerSmall : styles.secondarySmall, working || (connection?.connected !== true && !confirming))
            }, confirming ? t('disconnectConfirmAction') : t('disconnect')),
            confirming
              ? h('button', {
                  type: 'button',
                  onClick: () => setConfirming(false),
                  disabled: working,
                  style: disabledStyle(styles.secondarySmall, working)
                }, t('cancel'))
              : null
          ),
          confirming ? h('p', { style: styles.hint }, t('disconnectConfirm')) : null,
          dirty ? h('p', { style: styles.hint }, t('restartNote')) : null,
          message === null ? null : h('p', {
            role: message.tone === 'danger' ? 'alert' : 'status',
            style: toneStyle(message.tone)
          }, message.text)
        ),

        h('section', { style: styles.section },
          h('h3', { style: styles.sectionTitle }, t('budgetTitle')),
          h('div', { style: styles.field },
            h('label', { htmlFor: 'x-budget', style: styles.fieldLabel }, t('budgetLabel')),
            h('input', {
              id: 'x-budget',
              type: 'number',
              min: 0,
              step: 1,
              inputMode: 'decimal',
              value: form.monthlyBudgetUsd,
              disabled: working || !settingsWritable,
              onChange: (event) => setForm((current) => ({ ...current, monthlyBudgetUsd: event.target.value })),
              style: disabledStyle(styles.number, working || !settingsWritable)
            })
          ),
          h('label', { style: styles.checkboxRow },
            h('input', {
              type: 'checkbox',
              checked: form.hardStop,
              disabled: working || !settingsWritable,
              onChange: (event) => setForm((current) => ({ ...current, hardStop: event.target.checked })),
              style: styles.checkbox
            }),
            t('hardStopLabel')
          ),
          h('p', { style: styles.hint }, t('budgetHint'))
        ),

        h('details', { style: styles.details },
          h('summary', { style: styles.summary }, t('advancedTitle')),
          h('div', { style: styles.detailsBody },
            h('div', { style: styles.field },
              h('label', { htmlFor: 'x-port', style: styles.fieldLabel }, t('portLabel')),
              h('input', {
                id: 'x-port',
                type: 'number',
                min: 0,
                max: 65535,
                step: 1,
                value: form.callbackPort,
                disabled: working || !settingsWritable,
                onChange: (event) => setForm((current) => ({ ...current, callbackPort: event.target.value })),
                style: disabledStyle(styles.number, working || !settingsWritable)
              }),
              h('p', { style: styles.hint }, t('portHint'))
            ),
            h('div', { style: styles.field },
              h('label', { htmlFor: 'x-weighted', style: styles.fieldLabel }, t('weightedLabel')),
              h('input', {
                id: 'x-weighted',
                type: 'number',
                min: 1,
                step: 1,
                value: form.maxWeighted,
                disabled: working || !settingsWritable,
                onChange: (event) => setForm((current) => ({ ...current, maxWeighted: event.target.value })),
                style: disabledStyle(styles.number, working || !settingsWritable)
              }),
              h('p', { style: styles.hint }, t('weightedHint'))
            ),
            h('p', { style: styles.hint }, t('restartNote'))
          )
        ),

        h('details', { style: styles.details },
          h('summary', { style: styles.summary }, t('limitsTitle')),
          h('ul', { style: styles.limits }, styles.limitKeys.map((key) => h('li', { key }, t(key))))
        )
      )
    }

    // 제작자: 이 플러그인 상세 화면과 구성 요소 줄 화면 맨 아래에 DSH Korean 구역과 제작자 이름·연락처를 보여 주고,
    // DSH의 소스 구역에는 이 앱의 저장소·릴리스 주소 줄을 붙인다.
    const MAKER_NS = 'xMaker'
    // 한국어 화면은 한글 이름 뒤에 한자를, 다른 언어 화면은 그 언어로 쓴 이름 뒤에 한글 본명을 둔다.
    const MAKER_LINKS = [
      { label: 'GitHub', text: '@LYNGMN', href: 'https://github.com/LYNGMN' },
      { label: 'X', text: '@LYNGMN', href: 'https://x.com/LYNGMN' },
      { label: 'Bluesky', text: '@dev.youngmin.kr', href: 'https://bsky.app/profile/dev.youngmin.kr' }
    ]
    // DSH Korean: 이 플러그인을 내는 GitHub 단체와 커뮤니티. Discord는 아직 없어 주소 없이 자리만 둔다.
    const COMMUNITY_TITLE = 'DSH Korean'
    const COMMUNITY_LINKS = [
      { label: 'GitHub', text: '@dsh-korean', href: 'https://github.com/dsh-korean' },
      { label: 'Discord' }
    ]
    // 공개 저장소와 지금 버전의 릴리스. 버전을 모르면 릴리스 목록으로 간다.
    const REPO = 'https://github.com/dsh-korean/app-x'
    const sourceLinks = (version) => [
      { key: 'repository', text: 'dsh-korean/app-x', href: REPO },
      version ? { key: 'releases', text: `v${version}`, href: `${REPO}/releases/tag/v${version}` } : { key: 'releases', text: 'dsh-korean/app-x/releases', href: `${REPO}/releases` }
    ]
    const MAKER_TEXT = {
      en: { title: 'Maker', name: 'Name', maker: 'Youngmin Lee (이영민)', source: 'Source', repository: 'Repository', releases: 'Releases' },
      zh: { title: '开发者', name: '名字', maker: '李荣敏 (이영민)', source: '来源', repository: '仓库', releases: '发行版本' },
      ko: { title: '제작자', name: '이름', maker: '이영민 (李榮敏)', source: '소스', repository: '저장소', releases: '릴리스' },
      ja: { title: '制作者', name: '名前', maker: '李栄敏 (이영민)', source: 'ソース', repository: 'リポジトリ', releases: 'リリース' },
      'zh-TW': { title: '開發者', name: '名字', maker: '李榮敏 (이영민)', source: '來源', repository: '儲存庫', releases: '發行版本' },
      es: { title: 'Creador', name: 'Nombre', maker: 'Youngmin Lee (이영민)', source: 'Fuente', repository: 'Repositorio', releases: 'Versiones' },
      fr: { title: 'Auteur', name: 'Nom', maker: 'Youngmin Lee (이영민)', source: 'Source', repository: 'Dépôt', releases: 'Versions' },
      de: { title: 'Ersteller', name: 'Name', maker: 'Youngmin Lee (이영민)', source: 'Quelle', repository: 'Repository', releases: 'Versionen' },
      ru: { title: 'Автор', name: 'Имя', maker: 'Youngmin Lee (이영민)', source: 'Источник', repository: 'Репозиторий', releases: 'Релизы' },
      pt: { title: 'Criador', name: 'Nome', maker: 'Youngmin Lee (이영민)', source: 'Fonte', repository: 'Repositório', releases: 'Versões' }
    }
    // 상세 화면 "소스" 구역과 같은 간격·선·글자 크기를 쓴다.
    const MAKER_STYLE = `
.dshsource-link{display:inline-flex;align-items:center;min-height:44px;color:var(--dsw-alias-link,#2563eb);text-decoration:none;overflow-wrap:anywhere}
.dshsource-link:hover{text-decoration:underline}
.dshsource-link:focus-visible{outline:2px solid var(--dsw-alias-link,#2563eb);outline-offset:2px;border-radius:4px}
.dshmaker{display:flex;flex-direction:column;gap:12px}
.dshmaker-title{margin:0;font-size:14px;line-height:20px;font-weight:500}
.dshmaker-facts{margin:0}
.dshmaker-facts div{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:44px;padding:8px 2px;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.dshmaker-facts dt{flex:none;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.dshmaker-facts dd{min-width:0;margin:0;font-size:13px;line-height:20px;text-align:end;overflow-wrap:anywhere}
.dshmaker-facts a{display:inline-flex;align-items:center;min-height:44px;color:var(--dsw-alias-link,#2563eb);text-decoration:none}
.dshmaker-facts a:hover{text-decoration:underline}
.dshmaker-facts a:focus-visible{outline:2px solid var(--dsw-alias-link,#2563eb);outline-offset:2px;border-radius:4px}
`

    const ownPage = (subject) => (subject?.kind === 'bundle' || subject?.kind === 'row') && subject.pkg?.name === '@dsh-korean/app-x'
    const linkRow = (link) => h(
      'div',
      { key: link.label },
      h('dt', null, link.label),
      h('dd', null, link.href
        ? h('a', { href: link.href, target: '_blank', rel: 'noreferrer', 'aria-label': `${link.label} ${link.text}` }, `${link.text} ↗`)
        : null)
    )

    function CommunitySection({ subject }) {
      if (!ownPage(subject)) return null
      return h(
        'section',
        { className: 'dshmaker', 'data-dsh-community': '' },
        h('h4', { className: 'dshmaker-title' }, COMMUNITY_TITLE),
        h('dl', { className: 'dshmaker-facts' }, COMMUNITY_LINKS.map(linkRow))
      )
    }

    // DSH 소스 구역(코드 소스·현재 버전)에는 플러그인이 줄을 더할 자리가 없어, 그 목록에 포털로 줄을 붙인다.
    // DSH 화면이 바뀌어 소스 구역을 못 찾으면 같은 줄을 따로 그린다.
    function SourceRows({ subject, t }) {
      const pkg = subject?.kind === 'bundle' && subject.pkg?.name === '@dsh-korean/app-x' ? subject.pkg : undefined
      const [target, setTarget] = React.useState(undefined)
      React.useLayoutEffect(() => {
        if (pkg === undefined) return
        const page = [...document.querySelectorAll('[data-plugin-detail]')].find((node) => node.getAttribute('data-plugin-detail') === pkg.name)
        setTarget(page?.querySelector('[data-plugin-source] dl') ?? false)
      }, [pkg?.name, pkg?.version])
      if (pkg === undefined || target === undefined) return null
      const rows = sourceLinks(pkg.version).map((link) => h(
        'div',
        { key: link.key, 'data-dsh-source': link.key },
        h('dt', null, t(link.key)),
        h('dd', null, h('a', { className: 'dshsource-link', href: link.href, target: '_blank', rel: 'noreferrer', 'aria-label': `${t(link.key)} ${link.text}` }, `${link.text} ↗`))
      ))
      if (target) return require('react-dom').createPortal(rows, target)
      return h(
        'section',
        { className: 'dshmaker', 'data-dsh-source-fallback': '' },
        h('h4', { className: 'dshmaker-title' }, t('source')),
        h('dl', { className: 'dshmaker-facts' }, rows)
      )
    }

    function MakerSection({ subject, t }) {
      if (!ownPage(subject)) return null
      return h(
        'section',
        { className: 'dshmaker', 'data-dsh-maker': '' },
        h('h4', { className: 'dshmaker-title' }, t('title')),
        h(
          'dl',
          { className: 'dshmaker-facts' },
          h('div', null, h('dt', null, t('name')), h('dd', null, t('maker'))),
          MAKER_LINKS.map(linkRow)
        )
      )
    }

    function showMaker(ctx) {
      // 슬롯 자리가 없는 DSH에서는 그리지 않는다.
      if (typeof ctx.slots?.inject !== "function" || typeof document === "undefined") return
      ctx.effect(() => ctx.locale.register(MAKER_NS, MAKER_TEXT), 'x: maker dictionaries')
      ctx.effect(() => {
        const style = document.createElement('style')
        style.textContent = MAKER_STYLE
        document.head.append(style)
        return () => style.remove()
      }, 'x: maker styles')
      ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
        name: 'plugins.detail.section',
        id: 'x-source',
        order: 998,
        locale: MAKER_NS
      }, SourceRows))
      ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
        name: 'plugins.detail.section',
        id: 'x-community',
        order: 999
      }, CommunitySection))
      ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
        name: 'plugins.detail.section',
        id: 'x-maker',
        order: 1000,
        locale: MAKER_NS
      }, MakerSection))
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.credentials', 'remote.settings'],
      testing: {
        SourceRows,
        sourceLinks,
        CommunitySection,
        COMMUNITY_LINKS,
        MakerSection,
        MAKER_LINKS,
        formFromSettings,
        settingsPatch,
        readBundleSettings,
        readTokens,
        connectUrl,
        readServerStatus,
        callbackView,
        CallbackField,
        stateLabel,
        LoginCard,
        dictionaries: { ko, en, zh, ja, es, fr, de, ru, pt }
      },
      apply(ctx) {
        showMaker(ctx)
        const t = typeof ctx.locale?.bind === 'function' ? ctx.locale.bind(NS) : (key) => key
        ctx.effect(() => ctx.locale.register(NS, { ko, en, zh, ja, es, fr, de, ru, pt }), 'x: dictionaries')
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: '@dsh-korean/app-x',
          locale: NS,
          inject: () => ({ credentials: ctx.remote.credentials, settings: ctx.remote.settings })
        }, LoginCard))
      }
    }
  }
})
