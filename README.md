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

```sh
# DOMAIN in .env setzen, DNS auf den Server zeigen lassen
docker compose --profile public up -d --build
```

Caddy übernimmt TLS. `COOKIE_SECURE=true` setzen, sobald HTTPS aktiv ist.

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

Mailpit: <http://127.0.0.1:8025>. Die App sendet über `SMTP_HOST=mailpit`, `SMTP_PORT=1025`. Für echten Versand SMTP-Zugangsdaten in `.env` setzen und den Stack neu starten.

### Wichtige Grenzen

- Seed-Daten sind synthetisch. Für echte Personendaten `SEED_DEMO=false` setzen und Konten/Stammdaten kontrolliert anlegen.
- Vor Produktivbetrieb: DSGVO-Unterlagen, Backup/Restore-Test, Security-Review, Betriebskonzept.
- Öffentliches Deployment über Caddy ist vorbereitet, aber noch nicht aktiviert.

## Sicherheit

- Keine Secrets im Repository; `.env` ist ignoriert.
- Datenbank nur im internen Docker-Netz, kein Host-Port.
- App läuft als non-root `node`-User.
- Vor echten Personendaten: `docs/PRODUCTION.md` vollständig abarbeiten, DSGVO-Unterlagen und Backup/Restore-Test.
