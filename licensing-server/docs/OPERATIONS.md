# Lizenzserver Betrieb

## Voraussetzungen

- Docker Engine und Docker Compose;
- PostgreSQL-Datenbank im separaten Compose-Stack;
- Ed25519-Privatschlüssel als Secret;
- starker Administratorpassworthash;
- separates Activation-API-Token;
- öffentlich erreichbarer HTTPS-Endpunkt.

## Geheimnisse

Die folgenden Werte dürfen nicht in Git, Images oder Datenbank-Logs liegen:

- `LICENSE_SIGNING_PRIVATE_KEY_PEM`
- `LICENSE_ADMIN_PASSWORD_HASH`
- `LICENSE_ACTIVATION_API_TOKEN`
- `LICENSE_DB_PASSWORD`

Die privaten Schlüssel werden beim Deploy über Secret-/Environment-Mechanismus bereitgestellt. Der Public-Key-Endpunkt liefert nur den öffentlichen Schlüssel.

## Start

```sh
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile public up -d --build
docker compose ps
curl -fsS https://lizenz.example/api/health
```

Beim Start werden Migrationen angewendet und der öffentliche Signing-Key in der Datenbank aktualisiert. Es werden keine Demo- oder Seed-Daten angelegt.

## Logs

Container-Logs dürfen keine Signatursignaturen, privaten Schlüssel, Passwörter oder Aktivierungstokens enthalten. Request-IDs werden vom Server an Responses angehängt und in sicherheitsrelevanten Auditaktionen gespeichert.

## Backup

```sh
./scripts/backup.sh
```

Zusätzlich sind verschluesselter Offsite-Transport und Recovery-Tests erforderlich.

## Restore

```sh
./scripts/restore.sh backups/license-server-YYYYMMDD-HHMMSS.sql.gz
```

Ein Restore darf erst auf einer isolierten Testinstanz freigegeben werden.
