# X (Twitter)

Lesen Sie Timeline, Erwähnungen, Profile, Threads und aktuelle Suchen auf X (Twitter) in DeepSeek Harness und veröffentlichen Sie Antworten sowie bis zu vier Bilder über Ihre eigene OAuth-2.0-App; die X-API berechnet jeden Abruf.

Kein offizielles Plugin von X oder DeepSeek.

## Verwendung

1. Erstellen Sie unter [console.x.com](https://console.x.com) eine App (**Read and write**, **Native App**).
2. Aktivieren Sie **X (Twitter)** in DSH und tragen Sie die Callback-URL (`http://127.0.0.1:8787/callback`) exakt in der X-App ein.
3. Speichern Sie die **OAuth 2.0 Client ID**, verbinden Sie X und legen Sie ein Monatsbudget fest.
4. Beiträge und Löschungen zeigen vorab immer eine Vorschau samt geschätzten Kosten.

## Einschränkungen

- **Menge & Größe**: Max. 280 gewichtete Zeichen (CJK/Emoji = 2, Links = 23), 4 Bilder je 5 MB, keine Zitate; max. 100 Einträge je Abruf.
- **Abruf-Limits**: X-15-Minuten-Limits ohne automatische Wiederholung; lokaler Kurz-Cache (1–10 Min).
- **Anmeldung & Rechte**: X-Entwicklerkonto und eigene Client ID erforderlich; exakte Callback-URI mit `127.0.0.1` (nicht `localhost`, kein abschließendes `/`).
- **Datenaktualität**: Echtzeit mit kurzem Cache; Suche und Thread-Antworten nur für die letzten 7 Tage.
- **Nicht unterstützt**: Zitat-Posts, Videos, Vollarchiv, Like-/Repost-/Follow-Hinweise, For-You-Feed und DMs.
- **Dienststatus**: X-Preise und Limits können sich jederzeit ändern.
- **Kosten**: Nutzungsabhängig in der X Developer Console (ca. 0.005 USD Lesen, 0.015 USD Post bzw. 0.200 USD mit Link, 0.010 USD Löschen).
- **Datenschutz & Speicherung**: Tokens im DSH-Tresor (`X_OAUTH_TOKENS`) oder `tokens.json` (0600); Ledger unter `~/.dsh/dsh-x` ohne Post-Texte.
- **Region & Sprache**: Verfügbar, wo X zugänglich ist; Oberfläche unterstützt 9 Sprachen.
- **Netzwerk**: Internetzugang und freier lokaler Port (Standard 8787) erforderlich.
