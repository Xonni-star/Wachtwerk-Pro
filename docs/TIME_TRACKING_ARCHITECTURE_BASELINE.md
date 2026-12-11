# Zeiterfassung - Architekturstand

Wachtwerk-Pro trennt Dienstplan, Stammdaten und Zeiterfassung fachlich:

- `server/time-tracking/time-tracking-router.js` enthält Geräte-, Tag-, Event-
  Korrektur-, Zeitkonto-, Terminal-, Synchronisations- und Berichtsfunktionen.
- PostgreSQL ist die persistente Autorität für Geräte, Tags, Events,
  Korrekturen, Synchronisationsreceipts und Zeitkonten.
- Browsermutationen verwenden Session, CSRF-Token und Same-Origin-Prüfung.
- Terminalmutationen verwenden Gerätekennung und Gerätesekret; Rollen- und
  Objektbindungen werden auf dem Server ausgewertet.
- Android verwendet NFC, lokalen Offline-Sync und serverseitige Receipts.
- Keine Lizenzprüfung, kein Lizenzserveraufruf und kein Entitlement wird
  eingebunden.

## Geräte- und Tagstatus

Gerätezustände wie `active`, `suspended`, `disabled`, Aktivierungsstatus,
Verbindungsstatus und letzte Synchronisation sind Fachzustände. Sie sind nicht
mit einer Lizenzprüfung gekoppelt.

Tagstatus, Mitarbeiterbindung und Objektbindung bleiben serverseitig verwaltet.

## Historische Migration

`db/migrations/002_license_integration.sql` bleibt als additive Historie
erhalten. Die darin angelegten Lizenztabellen sind ungenutzt; keine Fachdaten
werden bei der Entfernung gelöscht oder verändert.
