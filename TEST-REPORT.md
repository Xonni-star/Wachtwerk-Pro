# Container- und Browser-Testbericht

## Prüfzeit

8. Dezember 2026

## Zusammenfassung

| Bereich | Ergebnis |
|---|---|
| Docker-Daemon | Erfolgreich erreichbar; Engine 29.10.1 |
| Lizenzserver-Image | Erfolgreich gebaut |
| Lizenzserver-Compose | Erfolgreich gestartet |
| Lizenzserver-Health | Erfolgreich; HTTP 200 |
| Lizenzserver-Migration | Erfolgreich; Initialmigration und Signing-Key in PostgreSQL verifiziert |
| Wachtwerk-Image | Erfolgreich gebaut |
| Wachtwerk-Compose | Erfolgreich auf freiem Testport 18095 gestartet |
| Wachtwerk-Health | Erfolgreich; HTTP 200 |
| Wachtwerk-Loginseite | Erfolgreich per HTTP gerendert |
| Wachtwerk-Lizenzmigration | Erfolgreich; additive Tabelle `license_local_state` vorhanden |
| Browser-Aktivierung | Erfolgreich; 14 Diagnosen bestanden |
| Live-Browser-Tab | Erfolgreich unter 127.0.0.1:18095 geöffnet |
| Browser-Screenshot | Erfolgreich erfasst: 1792x909, JPEG, 27778 Bytes |
| Authentifizierung | Nicht durchgeführt; kein Benutzerlogin oder unbekannte/sensitive Zugangsdaten verwendet |

## Erfolgreiche Docker-Prüfungen

### Lizenzserver

Das Image `licensing-server-app` wurde aus `licensing-server/Dockerfile` gebaut. Anschließend liefen:

- `licensing-server-db-1`
- `licensing-server-app-1`

Im isolierten Testbetrieb auf Port 8096 antwortete:

```text
GET http://127.0.0.1:8096/api/health
HTTP 200
{"ok":true,"service":"wachtwerk-license-server","version":"0.1.0","offlineGraceDays":7}
```

Weitere erfolgreiche Prüfungen:

- `GET /api/v1/public-key/container-smoke-key` lieferte Algorithmus `Ed25519` und Public-Key-PEM.
- `GET /admin` lieferte die deutsche Lizenzverwaltung.
- Die Datenbank enthielt die Migration `0001_initial`.
- Die Datenbank enthielt den Test-Signing-Key `container-smoke-key`.
- Beide Lizenzserver-Container waren nach dem Smoke-Start `healthy`.

### Wachtwerk-Pro

Das Image `wachtwerk-license-smoke-app` wurde gebaut. Ein eigener Compose-Projektstack wurde unter Port 18095 gestartet, um den belegten Port 8095 zu umgehen.

```text
GET http://127.0.0.1:18095/api/health
HTTP 200
{"ok":true,"service":"wachtwerk-pro","version":"2.2.0"}
```

Weitere erfolgreiche Prüfungen:

- Die Loginseite lieferte HTTP 200 und die erwartete Wachtwerk-Anmeldeseite.
- `license_local_state` war in der isolierten Wachtwerk-Datenbank vorhanden.
- Datenbank und App-Container waren `healthy`.

## Fehlgeschlagene Setup-/Smoke-Fälle

### 1. Docker-Compose-Pflichtwerte beim ersten Lizenzserver-Build

Der erste Compose-Buildaufruf wurde wegen fehlender temporärer Environment-Werte abgewiesen:

```text
LICENSE_DB_PASSWORD fehlt
LICENSE_SIGNING_PRIVATE_KEY_PEM fehlt
LICENSE_SIGNING_KEY_ID fehlt
LICENSE_ADMIN_EMAIL fehlt
LICENSE_ADMIN_PASSWORD_HASH fehlt
LICENSE_ACTIVATION_API_TOKEN fehlt
```

Dies war ein Testsetupfehler. Der Wiederholungsaufruf mit temporären Testwerten baute das Image erfolgreich.

### 2. Temporärer Scrypt-Hash im Env-File

Der erste Lizenzserver-Containerstart scheiterte in der Anwendungskonfiguration:

```text
LICENSE_ADMIN_PASSWORD_HASH muss ein Scrypt-Hash im erwarteten Format sein
```

Die Ursache war Compose-Interpolation des temporären Hashes aus einer Env-Datei. Der Start wurde anschließend mit direkter Prozessumgebung wiederholt.

### 3. Datenbankpasswort nach Neuinitialisierung

Nach dem Wiederaufbau verwendete der App-Container ein neues Zufallspasswort gegenüber einer bestehenden isolierten Lizenzserver-Test-Volume-Datenbank. Der App-Container meldete:

```text
Error: Datenbank nicht erreichbar
```

Der endgültige Start verwendete dieselben temporären Werte für DB und App. Danach war der Healthcheck HTTP 200.

### 4. Belegter Wachtwerk-Port

Der erste Wachtwerk-Smoke-Stack konnte `127.0.0.1:8095` nicht binden:

```text
Bind for 127.0.0.1:8095 failed: port is already allocated
```

Der Test wurde auf den freien isolierten Host-Port `18095` wiederholt und war erfolgreich.

### 5. Lokaler Testharness

Ein Retry-Harness verwendete versehentlich `spkI` statt `spki` beim Export des öffentlichen Ed25519-Schlüssels:

```text
ERR_INVALID_ARG_VALUE: property 'options.type' is invalid
```

Der Fehler lag im lokalen Testharness und wurde durch Verwendung von `spki` behoben.

## Übersprungene beziehungsweise blockierte Fälle

### Live-Browser

- Der Live-Browser-Smoke wurde nach ausdrücklicher Benutzerfreigabe ausgeführt.
- Browser-Aktivierung: 14 Diagnosen bestanden.
- Chrome ist als kompatible Browserinstanz registriert.
- Agent-Tab `2878639a-6203-423b-911d-f8600234aed0` wurde erfolgreich unter `http://127.0.0.1:18095/` geöffnet.
- Erfolgreiche beobachtbare Prüfungen:
  - Start-/Anmeldeseite geladen; Titel `Wachtwerk Pro · Anmeldung`.
  - Überschrift `Wachtwerk Pro`, Anmeldefeld und Anmeldebutton sichtbar.
  - Geschützte `/app`-URL leitete ohne Anmeldung zur Anmeldeseite zurück.
  - `/api/license/status` antwortete sichtbar mit `{"error":"Nicht angemeldet"}`.
  - `/api/health` antwortete sichtbar mit `{"ok":true,"service":"wachtwerk-pro","version":"2.2.0"}`.
  - Vollseiten-Screenshot des Loginzustands erfasst: 1792x909, JPEG, 27778 Bytes.
- Übersprungen:
  - Login mit Benutzerkonto.
  - Navigation in Lizenz-/Administrationsbereiche nach Login.
  - Zusätzliche Mobile/Tablet-Viewportprüfungen, da der Browserläufer keinen Viewportwechsel bereitstellte.
- Browserergebnisse: 6 erfolgreich, 0 fehlgeschlagen, 3 übersprungen.
- Ein früherer Tab-Eröffnungsversuch vor der Freigabe wurde mit folgendem exakten Fehler abgewiesen:

```text
MCP server 'browser-use': APPROVAL_DENIED
Browser operation was not approved.
```

### Authentifizierung

Keine echten oder unbekannten Zugangsdaten wurden verwendet. Der Lizenzserver- und Wachtwerk-Login wurde nicht automatisiert. Eine Benutzeranmeldung muss direkt im Browser oder auf einer lokal freigegebenen Browseroberfläche erfolgen.

## Aufräumen

Die frühere Lizenzserver-/Wachtwerk-Smokeumgebung wurde bereinigt. Der aktuelle Live-Browser-Smoke-Stack unter Projektname `wachtwerk-live-browser` bleibt auf 127.0.0.1:18095 aktiv, damit die Browseransicht weiterhin beobachtet werden kann.
