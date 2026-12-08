# Wachtwerk-Pro Zeiterfassung - Architektur

## Systemgrenzen

Das Zeiterfassungsmodul ist Bestandteil des vorhandenen Wachtwerk-Pro-Monolithen:

- Node.js 22 und Express 5 fuer API, Authentifizierung und Lizenzguards
- PostgreSQL 16 fuer Buchungen, Gerate, Tags, Korrekturen, Zeitkonten und Receipts
- Vanilla-JavaScript-Browseroberflache
- Native Android/Kotlin-App
- Docker Compose und Caddy fuer Betrieb
- AlfaLicensingServer bleibt die externe Lizenzserver-Schnittstelle

Die Zeiterfassung ersetzt nicht die Dienstplanung. `shifts` bleibt die Soll-/Schichtquelle. Gestempelte Ist-Zeit wird in `time_tracking_events` serverseitig gefuehrt.

## Hauptkomponenten

- `server/index.js`: Mount des Routers und bestehende globale Middleware
- `server/time-tracking/time-tracking-router.js`: Zeiterfassungsdomain, API, Scope und Lizenz
- `server/licensing/license-middleware.js`: Entitlement-Guard
- `server/licensing/license-store.js`: lokale Lizenz, Installation und Verifikation
- `db/migrations/003_time_tracking_core.sql`: Kernmodell
- `db/migrations/004_time_tracking_accounts.sql`: effective_time und Zeitkonten
- `public/main-app.js` und `server/views/app.html`: Browseroberflache
- `android/`: native NFC-, Session-, Offline- und Sync-App

## Datenfluss

```text
Android NFC-Lesung
  -> lokale Operation-ID und Payload
  -> Session, CSRF, Geratetoken
  -> serverseitiger Lizenz-/Rollen-/Scope-Check
  -> Tag-/Gerate-/Dienstplanpruefung
  -> Zustandsautomat
  -> time_tracking_events
  -> time_tracking_sync_receipts
  -> Browser-Auswertung/Export
```

Ein Buchungsvorgang wird erst durch ein Server-Receipt bestaetigt. Der Android-Sync-Status ist kein Arbeitszeitnachweis.

## Zustandsmodell

```text
keine Buchung -> check_in -> checked_in
checked_in -> break_start -> on_break
on_break -> break_end -> checked_in
checked_in/on_break -> check_out -> checked_out
```

Ungültige Übergänge werden serverseitig abgewiesen. Die Domain verhindert freie Zustandsnamen aus dem Client.

## Integrationsentscheidungen

- Der State-Patch `/api/state` verwaltet keine Zeiterfassungsbuchungen.
- Mutationen laufen über eigene transaktionale Endpunkte.
- Mitarbeiter-ID wird aus der serverseitigen Session abgeleitet.
- Gerate und Tags werden über den Objektbereich geprüft.
- Korrekturen aendern das Originalevent nicht, sondern setzen nach Freigabe `effective_time`.
- Exportzeilen werden anhand derselben Serverdaten gefiltert.
