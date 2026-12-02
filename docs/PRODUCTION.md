# Produktionsbetrieb – Checkliste

Diese Anleitung beschreibt den letzten Schritt vom getesteten Docker-Stack zum öffentlichen Betrieb.

## 1. Voraussetzungen

- Server in Deutschland/EU mit Docker und Docker Compose
- Domain, DNS-A-Record auf den Server
- Ports 80 und 443 erreichbar
- SMTP-Zugang eines Providers (Host, Port, Benutzer, Passwort, Absender)
- Entscheidung zu DSGVO-Unterlagen (VVT, AVV, Löschkonzept, ggf. DSFA/Betriebsrat)

## 2. Konfiguration

```sh
cp .env.production.example .env
```

Werte ersetzen:

```sh
openssl rand -hex 32     # POSTGRES_PASSWORD
openssl rand -base64 24  # ADMIN_PASSWORD
```

Pflichtwerte:

- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (mindestens 16 Zeichen)
- `POSTGRES_PASSWORD` (mindestens 20 Zeichen)
- `SEED_DEMO=false`
- `COOKIE_SECURE=true`
- `DOMAIN=wachtwerk.deine-firma.de`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`

## 3. Start

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile public up -d --build
```

Caddy holt automatisch ein TLS-Zertifikat für `DOMAIN`.

Danach:

```sh
./scripts/prod-check.sh
```

## 4. Erster Login

- `https://DOMAIN`
- Admin-E-Mail und -Passwort aus `.env`
- TOTP einrichten (QR-Code)
- Danach echte Benutzer und Stammdaten anlegen; keine Demo-Daten.

## 5. Backups

```sh
./scripts/backup.sh
```

Empfohlen: täglicher Cronjob, Aufbewahrung 14 Tage, zusätzlich verschlüsselte Offsite-Kopie.

Restore-Test:

```sh
./scripts/restore.sh backups/wachtwerk-YYYYMMDD-HHMMSS.sql.gz
```

Der Restore ist erst akzeptiert, wenn er auf einer Testinstanz erfolgreich war.

## 6. Updates

```sh
./scripts/backup.sh
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile public up -d --build
curl -fsS https://DOMAIN/api/health
```

## 7. Sicherheits-Check vor Go-Live

- [ ] `SEED_DEMO=false`, keine Demo-Konten
- [ ] starke Passwörter, TOTP für alle Konten
- [ ] `COOKIE_SECURE=true`, HTTPS erzwungen
- [ ] SMTP echt konfiguriert, Testmail angekommen
- [ ] Firewall: nur 22, 80, 443 offen; DB nicht von außen erreichbar
- [ ] Backup und Restore getestet
- [ ] Logs enthalten keine Passwörter/TOTP-Secrets
- [ ] DSGVO: VVT, AVV mit Hoster/Mailprovider, Löschfristen
- [ ] Betriebsrat/§ 87 BetrVG für Änderungsprotokoll geklärt
- [ ] Notfallzugang und Verantwortlichkeiten dokumentiert

## 8. Bewusste Grenzen

- Lokale Konten + TOTP; kein SSO/OIDC
- Kein Mandantenbetrieb
- Keine Lohnabrechnung/Zeiterfassungsterminals
- Backup/Restore und DSGVO-Prozesse sind Betreiberpflichten
