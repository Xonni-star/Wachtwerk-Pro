# Wachtwerk-Pro Lizenzintegration

## Einordnung

Die Lizenzintegration ist in separaten Servermodulen unter `server/licensing/` umgesetzt. Bestehende Rollen und Objektbereiche bleiben davon getrennt.

## Zentrale Prüfschicht

- `server/licensing/license-verifier.js`: Ed25519-Signatur, Canonical-Payload, Ablauf, Widerruf, Offline-Frist und Entitlements.
- `server/licensing/license-store.js`: stabile Installations-ID, lokale Lizenzdaten, Prüfhistorie und Aktivierungsstand.
- `server/licensing/license-middleware.js`: serverseitiger Feature-Guard.

## Additive Datenbankstruktur

Die Datei `db/migrations/002_license_integration.sql` legt ausschließlich neue Tabellen an:

- `license_local_state`
- `license_installations`
- `license_verifications`

Bestehende Wachtwerk-Tabellen werden nicht entfernt oder verändert. Die Migration verwendet `CREATE TABLE IF NOT EXISTS` und `CREATE INDEX IF NOT EXISTS`.

## Aktivierung

`POST /api/license/activate` verlangt eine gültige Session, CSRF-Token, passenden Origin und Rolle `management` oder `admin`. Das signierte Artefakt wird lokal mit dem konfigurierten öffentlichen Ed25519-Schlüssel geprüft und anschließend beim Lizenzserver aktiviert.

## Status und Offline

`GET /api/license/status` versucht eine Lizenzserverprüfung und fällt bei Erreichbarkeitsverlust auf den lokal signierten Zustand zurück. Der lokale Status ist maximal sieben Tage gültig.

Zustände:

- `active`
- `offline`
- `offline_expired`
- `expired`
- `revoked`
- `invalid`
- `unconfigured`

## Entitlements

Serverrouten werden zentral geprüft:

- Dienstplanung: `/api/state`, Antragsentscheidungen
- E-Mail: Matrizenversand und Testmail
- Archiv: `/api/archives`

UI-Ausblendung ersetzt keine serverseitige Prüfung.

## Environment

- `LICENSE_SERVER_URL`
- `LICENSE_SERVER_ACTIVATION_TOKEN`
- `LICENSE_PUBLIC_KEY_PEM`
- `LICENSE_INSTALLATION_ID`
