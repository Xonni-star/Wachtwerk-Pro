# Wachtwerk-Pro Lizenzintegrations-Basislinie

## Stand

Der eigenstaendige Lizenzserver befindet sich nicht in diesem Repository. Wachtwerk-Pro enthält ausschließlich die clientseitige Lizenzintegration für Aktivierung, lokale Signaturprüfung, Offline-Auswertung und serverseitige Entitlement-Guards.

## Integrationsarchitektur

- `server/licensing/license-verifier.js` prüft Ed25519-signierte Artefakte und berechnet Ablauf, Widerruf, Offline-Grace und Entitlements.
- `server/licensing/license-store.js` verwaltet die stabile Installations-ID, die lokale Aktivierungsinformation und Prüfprotokolle.
- `server/licensing/license-middleware.js` erzwingt lizenzabhängige Funktionen in Express-Routen.
- `server/index.js` bindet Status-, Aktivierungs-, Bootstrap- und Feature-Guard-Routen ein.
- `public/main-app.js` und `server/views/app.html` stellen die deutsche Lizenzverwaltungsansicht bereit.
- `db/migrations/002_license_integration.sql` enthält nur additive Tabellen für lokalen Lizenzstatus und Verifikationen.

## Datenbank

Die additive Migration legt folgende Wachtwerk-Pro-Tabellen an:

- `license_local_state`: stabile Installations-ID der Wachtwerk-Instanz.
- `license_installations`: Lizenz-ID, KID, signiertes Artefakt, Status, Entitlements, Ablauf und letzter Prüfzeitpunkt.
- `license_verifications`: lokale oder Lizenzserver-nahe Statusprüfungen.

Bestehende Wachtwerk-Tabellen werden durch die Lizenzmigration nicht gelöscht oder verändert.

## API und Berechtigungen

Die Lizenzverwaltungsrouten sind auf `management` und `admin` beschränkt:

- `GET /api/license/status`
- `POST /api/license/activate`

Mutierende Aktivierungsrequests benötigen eine gültige Session, CSRF-Token und erlaubten Origin.

Lizenzpflichtige Entitlements werden zusätzlich zu bestehenden Wachtwerk-Rollen geprüft:

- Dienstplanung
- Mitarbeiterexport
- Berichte
- E-Mail-Versand
- Archiv
- Einstellungen

## Offline-Policy

Die lokale Prüfung akzeptiert ein sieben Tage lang gültiges, signiertes Offline-Artefakt. Nach Ablauf der Offline-Frist oder bei Widerruf/ablaufendem Lizenzartefakt werden lizenzpflichtige Funktionen verweigert.

## Geheimnisse

Wachtwerk-Pro enthält keine privaten Signaturschlüssel oder Lizenzserver-Administration. Konfiguriert werden ausschließlich der externe Lizenzserver-Endpunkt, das Activation-Token für serverseitige Aufrufe und der öffentliche Ed25519-Schlüssel.
