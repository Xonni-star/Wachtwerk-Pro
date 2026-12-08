# Verifikation

Stand: 8. Dezember 2026

## Erfolgreich ausgeführte Prüfungen

- `npm install express-rate-limit@8.7.5 --save-exact --ignore-scripts`
- `npm audit --omit=dev`: 0 Schwachstellen.
- `npm test` im Lizenzserver-Stack: ursprünglich 9 Tests bestanden, 0 fehlgeschlagen.
- Gesamtsuite aus Repositorywurzel: 19 Tests bestanden, 0 fehlgeschlagen.
- Root-`npm audit --omit=dev`: 0 Schwachstellen nach festen Updates von `express-rate-limit` und `Nodemailer`.
- `node --check public/app.js`: erfolgreich.
- `node --check src/app.js`: erfolgreich.
- `node --check src/routes/admin.js`: erfolgreich.
- `node --check src/licensing/license-service.js`: erfolgreich.
- `bash -n scripts/backup.sh scripts/restore.sh`: erfolgreich.
- `docker compose -f docker-compose.yml -f docker-compose.prod.yml config`: erfolgreich.
- Initialmigration: ein Test bestätigt versionierte Migration und das Fehlen von `INSERT INTO`.
- Ed25519-Tests: gültige Artefakte, manipulierte Payloads, falsche Public Keys und unbekannte KIDs.
- Offline-/Lizenzpolicy: aktiv, abgelaufen, widerrufen und Offline-Grenze.
- HTTP-API: Health, aktiver Public-Key-Aufruf und fehlendes Activation-Bearer-Token.

## Umgebungsblocker

Der Versuch, `docker compose build app` auszuführen, konnte kein Image erzeugen, weil der Docker-Daemon an `/Users/xonni/.docker/run/docker.sock` nicht erreichbar war:

```text
Cannot connect to the Docker daemon at unix:///Users/xonni/.docker/run/docker.sock.
```

Dieser Befund wird nicht als erfolgreicher Docker-Build dokumentiert. Nach Start des Docker-Daemons ist vor dem Produktivbetrieb zusätzlich ein Start-/Health-/Migrationstest auf einer realen isolierten PostgreSQL-Testdatenbank auszuführen.

## Wiederholung am 8. Dezember 2026

- Lizenzserver-Image erfolgreich gebaut.
- Lizenzserver-Container und Datenbank erfolgreich gestartet.
- `GET /api/health` auf Port 8096 antwortete HTTP 200.
- Public-Key-Endpunkt und Adminseite antworteten erfolgreich.
- Wachtwerk-Image erfolgreich gebaut.
- Wachtwerk-Smoke-Stack wurde wegen eines belegten Ports 8095 auf Port 18095 gestartet.
- `GET /api/health` auf Port 18095 antwortete HTTP 200.
- Browser-Aktivierung bestand 14/14 Diagnosen.
- Nach ausdrücklicher Freigabe wurde ein Live-Browser-Tab erfolgreich geöffnet.
- Loginseite, geschützte `/app`-Weiterleitung, Lizenz-Status-401 und `/api/health` wurden live beobachtet.
- Screenshot erfasst: 1792x909, JPEG, 27778 Bytes.
- Login und post-Login-Navigation wurden übersprungen.
