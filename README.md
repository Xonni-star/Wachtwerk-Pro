# Wachtwerk Pro – Produktionsversion

Produktionsfundament für die Wachtwerk-Dienstplanung:

- Node 22 + Express 5
- PostgreSQL 16
- Lokale Konten mit scrypt-Passworthashes
- Pflicht-TOTP für alle Konten
- Serverseitige Sessions in PostgreSQL, HttpOnly-Cookie, CSRF-Token
- Security-Header, Login-Rate-Limit
- Selbst gehostete Inter-Variable-Schrift (SIL OFL)
- Docker Compose mit App, PostgreSQL, Mailpit und optionalem Caddy/TLS

## Start

```sh
cp .env.example .env
# .env anpassen: POSTGRES_PASSWORD, ADMIN_PASSWORD, ADMIN_EMAIL
docker compose --profile test up -d --build
```

Danach: <http://127.0.0.1:8095>

Beim ersten Login mit `ADMIN_EMAIL` / `ADMIN_PASSWORD` anmelden. Es erscheint die TOTP-Einrichtung: Secret in der Authenticator-App hinterlegen (oder otpauth-Link öffnen), 6-stelligen Code bestätigen. Ab dann ist der Code bei jeder Anmeldung nötig.

Mailpit (nur Test): <http://127.0.0.1:8025>

## Öffentliches Deployment (später)

Domain und SMTP werden nach dem ersten Login in der App unter
**Einstellungen → Domain & E-Mail-Versand** eingetragen. Es sind keine
Domain- oder SMTP-Werte in `.env` nötig.

```sh
docker compose --profile public -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

DNS der gewünschten Domain auf den Server zeigen lassen, dann die Domain in der
App speichern. Caddy stellt per On-Demand-TLS automatisch das Zertifikat aus.
`COOKIE_SECURE=true` ist im Produktionsprofil bereits gesetzt.

## Status

Die Fachmodule laufen jetzt über API und PostgreSQL:

- Anmeldung mit lokalen Konten und Pflicht-TOTP
- Dienstplanung, Mitarbeiter, Kunden/Objekte, Abwesenheiten, Anträge, Berichte
- Rollen- und Objektbereichsfilter serverseitig
- Änderungsprotokoll und Gelbmarkierungen
- Objekt-Monat-Versionen in PostgreSQL
- PDF-Erzeugung und SMTP-Versand serverseitig (Mailpit im Test)
- Einstellungen, Logo, Rechtstexte

Die Oberfläche entspricht weiterhin dem Wachtwerk-MVP, jetzt ohne `localStorage`-Persistenz und ohne Demo-Kontowechsel.

### Testkonten

- Administrator: `ADMIN_EMAIL` / `ADMIN_PASSWORD` aus `.env`
- Demo-Konten: `u1`–`u5` mit `DEMO_PASSWORD` aus `.env`
- Beim ersten Login wird TOTP eingerichtet.

### E-Mail testen

Mailpit: <http://127.0.0.1:8025>. Im Testprofil sendet die App über `SMTP_HOST=mailpit`, `SMTP_PORT=1025`. Für echten Versand die SMTP-Zugangsdaten in der App unter **Einstellungen → Domain & E-Mail-Versand** eintragen und dort eine Testmail senden. Die Zugangsdaten werden verschlüsselt auf dem Server gespeichert, nicht im Browser.

### Wichtige Grenzen

- Seed-Daten sind synthetisch. Für echte Personendaten `SEED_DEMO=false` setzen und Konten/Stammdaten kontrolliert anlegen.
- Vor Produktivbetrieb: DSGVO-Unterlagen, Backup/Restore-Test, Security-Review, Betriebskonzept.
- Öffentliches Deployment über Caddy ist vorbereitet, aber noch nicht aktiviert.

## Sicherheit

- Keine Secrets im Repository; `.env` ist ignoriert.
- Datenbank nur im internen Docker-Netz, kein Host-Port.
- App läuft als non-root `node`-User.
- Vor echten Personendaten: `docs/PRODUCTION.md` vollständig abarbeiten, DSGVO-Unterlagen und Backup/Restore-Test.
