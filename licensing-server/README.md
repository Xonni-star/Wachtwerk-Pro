# Wachtwerk Lizenzserver

Der Lizenzserver ist eine eigenstaendige Node-22/Express-5-Anwendung mit PostgreSQL 16. Er verwaltet Tenants, signierte Lizenzen, Entitlements, Aktivierungen, Widerrufe und Auditdaten. Wachtwerk-Pro-Dateien werden durch diesen Unterordner nicht verändert.

## Keine Demo- oder Platzhalterdaten

- Beim Start werden keine Benutzer, Tenants, Lizenzen oder Aktivierungen angelegt.
- Die Datenbank benoetigt einen realen, extern verwalteten Signaturschluessel.
- Der Administrator wird aus Environment-/Secret-Werten geladen.
- API-Aktivierung und Adminoberfläche sind getrennt.

## Lokale Vorbereitung

`.env` wird in diesem Unterordner angelegt und darf nicht committed werden. Signaturschluessel und Administratorpasswort werden über lokale Hilfsprogramme erzeugt:

```sh
cd licensing-server
npm run generate-keypair
npm run hash-password
```

Der private Ed25519-Schluessel wird ausschliesslich in `LICENSE_SIGNING_PRIVATE_KEY_PEM` abgelegt. Der öffentliche Schluessel wird aus dem privaten Schluessel abgeleitet und nicht zusätzlich als Geheimnis gespeichert.

Erforderliche Compose-Werte:

- `LICENSE_DB_PASSWORD`
- `LICENSE_SIGNING_PRIVATE_KEY_PEM`
- `LICENSE_SIGNING_KEY_ID`
- `LICENSE_ADMIN_EMAIL`
- `LICENSE_ADMIN_PASSWORD_HASH`
- `LICENSE_ACTIVATION_API_TOKEN`
- optional `LICENSE_PUBLIC_DOMAIN`

## Start

```sh
cd licensing-server
docker compose up -d --build
curl -fsS http://127.0.0.1:8096/api/health
```

Die Adminoberfläche wird auf `http://127.0.0.1:8096/admin` oder über die konfigurierte öffentliche Adresse bereitgestellt.

Für den Produktiv-Stack:

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile public up -d --build
```

## Signatur und Offline-Regel

Lizenzartefakte werden mit Ed25519 signiert. Der Payload enthält Lizenz-ID, Tenant-ID, Produkt, Edition, Entitlements, Ausstellungs-/Ablaufdatum, KID und eine Offline-Grenze von sieben Tagen. Die Signatur wird bei Aktivierung und Statusprüfung serverseitig verifiziert.

Die Offline-Prüfung darf nicht allein durch Browserdaten freigeschaltet werden. Nach Ablauf der sieben Tage endet der lokale Lizenzstatus mit `offline_expired`.

## Datenmodell

Die erste Migration legt keine Demozeilen an. Enthalten sind Tenants, Lizenzen, Entitlements, Aktivierungen, Signierschlüssel, Widerrufe, Audit und Admin-Sessions.

## Backups

```sh
./scripts/backup.sh
./scripts/restore.sh backups/license-server-YYYYMMDD-HHMMSS.sql.gz
```

Der Restore verlangt eine manuelle Eingabe `JA` und führt SQL in einer Einzelsql-Transaktion aus.
