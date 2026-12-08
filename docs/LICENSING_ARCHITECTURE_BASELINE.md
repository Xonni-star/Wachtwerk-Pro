# Lizenzierungs-Basislinie für Wachtwerk-Pro

## Stand und Prüfgrundlage

Diese Istaufnahme beschreibt den Repository-Stand am 8. Dezember 2026. Geprüft wurden Projektmanifest, Server, Datenbankschema, Frontend, Docker-/Caddy-Konfiguration, Backup-Skripte, Tests und bestehende Produktionsdokumentation. Es wurden keine Produktivcode-Dateien geändert und keine Live-Installationen oder realen Zugangsdaten verwendet.

## Zusammenfassung

Wachtwerk-Pro ist ein monolithisches Node-/Express-System für Dienstplanung und Einsatzsteuerung. Express, PostgreSQL, statisches Vanilla-JS-Frontend, PDF-Erzeugung und SMTP-Versand werden in einem Docker-Stack betrieben. Eine Lizenz-, Aktivierungs-, Entitlement- oder Mandantenarchitektur ist im aktuellen Repository nicht vorhanden.

## Projektstruktur

| Bereich | Aktueller Stand | Relevante Dateien |
|---|---|---|
| Laufzeit | Node 22, CommonJS, Express 5.1.0 | `package.json:5-17`, `server/index.js:1-11` |
| HTTP/API | Express-Routes für Authentifizierung, Bootstrap, Zustand, Anträge, Admin, Mail und Archive | `server/index.js:167-485` |
| Datenbank | PostgreSQL 16 über `pg`-Pool | `server/index.js:13-17`, `docker-compose.yml:2-13` |
| Fachlogik | Zustandsfilterung und zustandsbasierte Schreiboperationen | `server/state.js:1-309` |
| Authentifizierung | Scrypt, TOTP, Datenbanksessions, CSRF und Originprüfung | `server/index.js:36-148`, `server/totp.js:1-48` |
| Einstellungen | Öffentliche URL und verschlüsselte SMTP-Zugangsdaten | `server/settings.js:1-54` |
| Frontend | Statische HTML-/CSS-/vanilla-JavaScript-Seiten | `public/index.html`, `public/login.js`, `public/main-app.js`, `server/views/app.html` |
| Produktion | Docker Compose, Read-only-App-Container, Caddy und On-Demand-TLS | `docker-compose.yml:1-68`, `docker-compose.prod.yml:1-25`, `Caddyfile:1-18` |
| Betrieb | pg_dump/Restore und Produktionscheck | `scripts/backup.sh:1-8`, `scripts/restore.sh:1-10`, `scripts/prod-check.sh:1-35` |

## Node-/Express-Architektur

`server/index.js` ist der zentrale Composition-Root. Beim Start wird auf PostgreSQL gewartet, `db/schema.sql` ausgeführt, der erste Administrator angelegt und optional Testdaten geladen. Danach startet Express auf `HOST` und `PORT`.

Integration:

- Der PostgreSQL-Pool verwendet `DATABASE_URL`, maximal zehn Verbindungen und einen 30-Sekunden-Leerlauf-Timeout (`server/index.js:13-17`).
- Express setzt den Proxy-Modus, deaktiviert `X-Powered-By`, aktiviert Helmet und begrenzt JSON-Bodies auf 512 KiB (`server/index.js:19-34`).
- Zustände werden über `readState`, `filterStateForUser` und `applyStatePatch` geladen bzw. verändert (`server/index.js:340-362`, `server/state.js:15-48`, `server/state.js:124-309`).
- PDF- und E-Mail-Operationen laufen serverseitig über `server/mail.js`.
- Der Startpfad ist nicht als HTTP-Migrationsdienst getrennt: Migration, Seed und Listener laufen in derselben Node-Prozedur (`server/index.js:491-558`).

## Datenbank und Migrationen

Die Datenbasis ist PostgreSQL 16. Das Schema wird vollständig in `db/schema.sql` definiert und beim Start erneut ausgeführt.

| Tabelle | Zweck | Besonderheit |
|---|---|---|
| `users` | Benutzerkonto, Rolle, Status, Mitarbeiter-/Objektzuordnung | Rollen-CHECK mit fünf Rollen; eindeutige E-Mail-Normalisierung |
| `sessions` | Serverseitige Sitzung | SID-Hash, CSRF-Token, TOTP-Status, Ablaufzeit |
| `audit_log` | Sicherheitsaudit | Wird für Antragsentscheidungen eingesetzt |
| `employees` | Mitarbeiterstammdaten | `data JSONB` plus relationale ID und Nummer |
| `customers` | Kundendaten | `data JSONB` |
| `sites` | Einsatzobjekte | `data JSONB` und optional `customer_id` |
| `shifts` | Dienstplanpositionen | Relationale Objekt-, Datum-, Zeit- und Mitarbeiterfelder plus JSONB |
| `absences` | Abwesenheiten | Relationale Mitarbeiter-/Datumsfelder plus JSONB |
| `requests` | Urlaubs-/Freianträge | Status-CHECK für offen/genehmigt/abgelehnt |
| `coverages` | Vertretungszeiträume | Nutzer-, Objekt- und Datumsbereich |
| `change_log` | Änderungen am Dienstplan | JSONB, Zeit-, Mitarbeiter- und Objektspalten |
| `change_seen` | Gesehen-Stand je Mitarbeiter | Primärschlüssel auf Mitarbeiter-ID |
| `settings` | Firmen-/Anwendungsdaten | JSONB mit separater Secret-Filtration |
| `meta` | Versions- und Dispatch-Status | Optimistic-Concurrency-Wert `version` |
| `schedule_versions` | Gespeicherte Objekt-Monats-Snapshots | Unique `(site_id, month, version)` |
| `server_settings` | Öffentliche URL und verschlüsselte SMTP-Einstellungen | AES-256-GCM-Passwortspeicherung in der Anwendung |

Die wichtigsten Definitionen stehen in `db/schema.sql:1-149`. Zusätzlich enthaltene Datenbankänderungen sind überwiegend `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` und ein Rebuild des Request-Status-CHECKs (`db/schema.sql:69-77`, `db/schema.sql:129-135`).

**Migrationseinschätzung:** Es gibt kein migrationsbasiertes Versionssystem, kein Up-/Down-Verzeichnis und keinen dokumentierten Revertpfad pro Schemaänderung. Das Startskript liest die aktuelle Datei bei jedem Prozessstart (`server/index.js:491-495`). Erweiterungen für Lizenzierung sollten daher in einer separaten Datenbank oder einer expliziten migrationsverfolgten Schemahistorie erfolgen.

## Authentifizierung und Sessions

- Passwörter werden mit Scrypt gehasht. Das Format enthält Parameter, Salt und Hash (`server/index.js:36-49`).
- Der Login prüft aktive Benutzer und begrenzt Anfragen mit 10 Versuchen pro 15 Minuten (`server/index.js:52-58`, `server/index.js:193-214`).
- Nach dem Passwortlogin entsteht eine zufällige SID, ein zufälliges CSRF-Token und eine Ablaufzeit. Die Datenbank speichert nur den SHA-256-Hash der SID (`server/index.js:78-105`).
- Das Session-Cookie ist HttpOnly, SameSite=Lax, pfadgebunden und über `COOKIE_SECURE` auf Secure umstellbar (`server/index.js:200-213`).
- TOTP-Secrets werden pro Benutzer erzeugt bzw. gespeichert. Fünf Fehlversuche sperren 15 Minuten; der erfolgreiche Zeitschritt wird atomar gegen Wiederverwendung geprüft (`server/index.js:232-264`, `server/totp.js:1-48`).
- `requireSession(totpRequired=true)` lehnt abgelaufene/inaktive Sessions oder fehlendes TOTP ab (`server/index.js:116-128`).

## Rollen und Objektberechtigungen

Die Datenbank erlaubt fünf Rollen (`db/schema.sql:1-11`):

| Rolle | Fachlicher Umfang | Serverseitige Durchsetzung |
|---|---|---|
| `management` | Voller Fachbereich und Benutzer-/Einstellungsverwaltung | `server/state.js:78-88`, `server/index.js:272-319` |
| `admin` | Voller Fachbereich und Benutzer-/Einstellungsverwaltung | Dieselben Serverprüfungen wie Management |
| `dispatcher` | Voller Fachbereich; keine aktuelle Berechtigung zur Benutzer-/Einstellungsverwaltung | `scopeFor` meldet Vollzugriff, Admin-Routen verlangen zusätzlich Admin/Management |
| `site_lead` | Zugeordnete Objekte plus aktive Vertretungszeiträume | `scopeFor`, `filterStateForUser`, PATCH-Filter und Archiv-/Antragsprüfung |
| `employee` | Nur verknüpften Mitarbeiterdatensatz, eigene Schichten, Abwesenheiten und Anträge | `filterStateForUser` und eigene PATCH-Behandlung |

Die Scope-Auswertung berücksichtigt feste Objektzuordnungen, temporäre Vertretungen und Schichten (`server/state.js:64-76`). Mitarbeiter erhalten keine fremden Stammdaten oder Anträge; Objektleitung erhält nur die Mitarbeiter der erlaubten Objekte bzw. temporären Vertretungsbereiche (`server/state.js:78-122`). Mutationen werden erneut serverseitig gefiltert; Benutzerlisten dürfen nur durch Admin/Management geschrieben werden (`server/state.js:177-280`).

Risiken:

- Der Frontend-Rollenstand ist UX-Unterstützung, nicht Sicherheitsgrenze; die entscheidenden Prüfungen liegen zusätzlich im Server.
- Neue Lizenz-/Entitlement-Funktionen dürfen nicht nur in der Navigation oder einem unsicheren Clientstatus geprüft werden.
- Ein lizenzabhängiger Betrieb muss ergänzend serverseitige Feature-Entitlements verwenden, nicht nur die sichtbaren Menüpunkte.

## CSRF, Origin, Rate-Limits und Security-Headers

- Jedes mutierende Auth-/Admin-/State-/Mail-/Antragsinterface benötigt über `requireSession(true)` eine gültige TOTP-Sitzung. Mutierende Routen verwenden `requireCsrf` (`server/index.js:130-135`, `server/index.js:286-319`, `server/index.js:351-449`).
- `requireSameOrigin` erlaubt denselben Host oder konfigurierte `PUBLIC_ORIGIN`-/DB-öffentliche-URL und lehnt unpassende Origins ab (`server/index.js:138-148`).
- Der Login-Limiter ist der einzige globale API-Limiter; TOTP hat einen eigenen Sperrzähler. Andere Schreibrouten besitzen keine explizite Ratenbegrenzung.
- Helmet setzt CSP mit `default-src 'self'`, keine Inline-Skripte, kein Frame oder Plugin-Fallback (`server/index.js:28-34`). Caddy ergänzt HSTS, `nosniff` und eine Referrer-Policy (`Caddyfile:13-17`).
- `trust proxy=1` ist für einen einzelnen Caddy-Reverse-Proxy passend; eine veränderte Proxy-Topologie muss geprüft werden.

## API-Struktur

Die API ist aktuell routebasiert und nicht unter einer separaten Service-/Controller-Schicht organisiert.

| Bereich | Verifizierte Endpunkte |
|---|---|
| Betrieb | `GET /api/health`, `GET /api/tls/allow` |
| Authentifizierung | Login, `/api/auth/me`, TOTP-Setup/Verify, Logout |
| Bootstrap/State | `GET /api/bootstrap`, `PATCH /api/state` |
| Administration | Benutzerliste, Servereinstellungen, Testmail |
| Fachoperationen | Antragsentscheidung, Monatsmatrizen, Archivliste |

Die Routefamilien stehen in `server/index.js:167-485`. Kein Lizenz- oder Entitlement-Endpunkt ist vorhanden.

## Docker, Caddy und Produktion

- PostgreSQL verwendet das Volume `pgdata`; App und Datenbank liegen in einem internen Backend-Netzwerk. Caddy verbindet öffentliches und internes Netz (`docker-compose.yml:1-68`).
- Der Datenbankdienst veröffentlicht keinen Host-Port.
- Das Produktionsoverlay setzt Secure-Cookies und Testdaten aus, macht den App-Root read-only, setzt `no-new-privileges`, entfernt Capabilities und begrenzt Container-Logs (`docker-compose.prod.yml:1-25`).
- Caddy fordert On-Demand-TLS nur für die in der Datenbank oder Umgebung konfigurierte Domain an (`Caddyfile:1-18`, `server/index.js:179-190`).
- Pflichtwerte für PostgreSQL, ersten Administrator und SMTP-Verschlüsselungssecret werden durch Compose bzw. Startprüfung verlangt (`docker-compose.yml:2-48`, `server/index.js:497-512`).
- Die Domain-/SMTP-Konfiguration kann serverseitig gespeichert werden; das SMTP-Passwort wird AES-256-GCM mit `SETTINGS_SECRET` verschlüsselt (`server/settings.js:1-54`).

## Backup und Restore

- Backup: `pg_dump --clean --if-exists` im Datenbankcontainer, gzip, Rechte `0600`, 14-Tage-Rotation lokaler Dateien (`scripts/backup.sh:1-8`).
- Restore: gzip-Stream an `psql`, `ON_ERROR_STOP=1`, `--single-transaction`, zusätzliche manuelle Eingabe `JA` (`scripts/restore.sh:1-10`).
- Die Produktionsdokumentation fordert tägliche Backups, verschlüsselte Offsite-Kopien und einen Restore-Test (`docs/PRODUCTION.md:31-45`).
- Eine automatisierte Restore-Regression, ein Offsite-Transport oder eine Recovery-RTO-/RPO-Vorgabe sind im Repository nicht implementiert.

## Frontend und Integrationsoberfläche

Das Frontend ist statisch und ohne Buildprozess ausgeliefert:

- Login/TOTP-Setup verwendet `public/login.js:1-105`.
- Sitzungs-CSRF wird bei Anmeldung, TOTP und Logout weitergereicht.
- Die Hauptanwendung hält den State und einen Versionszähler clientseitig (`public/main-app.js:5-11`, `public/main-app.js:736-746`).
- Mutationen werden debounced via `PATCH /api/state` mit CSRF-Header gespeichert; Konflikte werden über HTTP 409 und Versionsstand behandelt (`public/main-app.js:34-48`).
- Die Hauptnavigation trennt Mitarbeiter- und Personalbereiche visuell; serverseitige Prüfungen bleiben maßgeblich (`server/views/app.html:14-27`, `public/app.css:233-235`).
- Lizenzstatus, Aktivierungsdialog oder Offline-Anzeige existieren nicht.

## Tests und bestehende Abdeckung

Vorhandene Node-Tests liegen in `test/` und werden über `node --test` ausgeführt (`package.json:7-10`).

| Testdatei | Abgedeckte Aspekte |
|---|---|
| `test/state.test.js` | Mitarbeiter bleibt auf eigene Daten beschränkt; Objektleitung erhält eigenen Objektbereich; Secrets werden gefiltert |
| `test/settings.test.js` | SMTP-Konfiguration verlangt zertifikatsgeprüfte TLS-Verbindung außerhalb des lokalen Testports |
| `test/totp.test.js` | Aktiver TOTP-Code wird angenommen; Malformed-Input abgewiesen; Replay-Counter ist ganzzahlig |

Ausweislich `docs/CODE_AUDIT.md:1-95` sind das drei Dateien mit zusammen sechs Node-Testfällen. Live- oder Integrationsergebnisse sind teilweise dokumentiert, insbesondere Compose-Healthcheck und Antragsentscheidung, aber es gibt keine Lizenz-/Crypto-/Key-Rotation-/Offline-Testabdeckung.

Nicht abgedeckt sind insbesondere:

- vollständige HTTP-Middleware-Integration;
- DB-Transaktionen in der Live-Datenbank;
- alle Rollen-/Objektkombinationen;
- globale Ratenbegrenzung außer Login;
- Sitzungsaufbrauchung, Cookie-/Proxy-Konfiguration und CSRF-Regression;
- Lizenzsignatur, Aktivierung, Entitlement, Widerruf und Offline-Gnade;
- Restore auf einer aktuellen Testdatenbank;
- Browser-End-to-End-Tests.

## Audit und Logging

- `audit_log` besitzt Zeit, optionalen Actor, Aktion und JSONB-Detail (`db/schema.sql:24-30`).
- Eine konkrete Nutzung schreibt bei einer erfolgreichen Antragsentscheidung `request_decision` inklusive Request-ID, Mitarbeiter-ID und Entscheidung (`server/index.js:434-438`).
- `change_log` enthält fachliche Planänderungen mit Serverzeit, Benutzernamen und Rolle (`server/state.js:214-225`, `server/state.js:265-267`).
- HTTP-Requests, fehlgeschlagene Logins, Session-Erstellung, Admin-Einstellungen, Lizenzprüfungen und E-Mail-Ergebnisse haben kein einheitliches strukturiertes Audit-Ereignis.
- Die Serverfehlerbehandlung protokolliert Fehler auf der Konsole und gibt an den Client eine allgemeine Fehlermeldung aus (`server/index.js:485-488`).

## Aktuelle Risiken für eine Lizenzierung

1. **Keine Entitlement-Grenze:** Die Anwendung kennt keine Lizenzebene oder Featureliste. Jede Lizenzprüfung wäre derzeit zusätzlich zur Rollenprüfung zu implementieren.
2. **Monolithischer Startpfad:** Schema-Migration, Seed und Listener liegen gemeinsam in `server/index.js`; Lizenzserver und Wachtwerk sollten nicht über denselben Prozess-/DB-Zustand gekoppelt werden.
3. **Unversionierte Migrationen:** `db/schema.sql` bietet keine per-Migration-Down-/Audit-/Replay-Information. Für Lizenzdaten ist eine separate versionierte Migration erforderlich.
4. **Unvollständiges API-Audit:** Lizenzaktionen könnten nicht über bestehende `audit_log`-/Console-Mechanismen zuverlässig nachvollzogen werden.
5. **Nur Login hat explizites Rate-Limit:** Lizenzaktivierung, Statusprüfung und Administrative API benötigen zusätzliche, getrennte Limiter.
6. **Cookie-/Proxy-Sicherheit:** `trust proxy=1` und `COOKIE_SECURE` benötigen bei der Lizenz-Integration dieselbe, dokumentierte Reverse-Proxy- und Origin-Konfiguration.
7. **Offline-Verhalten ist undefiniert:** Im Repository gibt es weder Gnadenfrist noch signiertes Offline-Artefakt noch klaren Fail-Open/Fail-Closed-Betrieb.
8. **Secret-Rotation:** `SETTINGS_SECRET` verschlüsselt SMTP-Passwörter und hat keinen dokumentierten Key-Rotation-/Recovery-Pfad.

## Verifizierte Integrationspunkte

Eine spätere Lizenzierung sollte vorzugsweise an folgenden Stellen eingebunden werden:

- **Start und Runtime:** eigenes Servermodul in `server/licensing/`, nicht in der Datenbankmigration oder im Passwort-/TOTP-Flow.
- **Bootstrap:** ergänzte, serverseitig geprüfte Lizenz-/Featureinformationen in `/api/bootstrap`; keine Lizenzdaten allein aus Clientrequests.
- **Hauptnavigation:** Anzeige und Freischaltung des Lizenzstatus durch serverseitig geprüfte Feature-Entitlements.
- **Admin-Routen:** eigene Lizenz-/Serverstatusroute hinter Admin/Management und separater CSRF-/Origin-Prüfung.
- **Datenbank:** separate Lizenz-/Aktivierungs-/Audit-Tabellen oder besser eine vollständig separate Lizenzserverdatenbank.
- **Deployment:** eigener Lizenzserver und eigener Servicezustand; gemeinsame Secrets oder Datenbanken vermeiden.
- **Backup:** Lizenzkeys, Aktivierungen, Widerrufe und Audit mit dokumentiertem Schlüsselkonto- und Restore-Konzept schützen.
