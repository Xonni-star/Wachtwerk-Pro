# Wachtwerk-Pro Zeiterfassung - Abschlussbericht

## 1. Architektur

Node.js/Express, PostgreSQL, Browser und native Android-App bilden das Modul. Zeiterfassungsdaten werden getrennt vom Dienstplan in eigenen Tabellen geführt.

## 2. Geänderte/neue Dateien

Wichtige neue Dateien:

- `db/migrations/003_time_tracking_core.sql`
- `db/migrations/004_time_tracking_accounts.sql`
- `server/time-tracking/time-tracking-router.js`
- `test/time-tracking.test.js`
- `android/`
- Zeiterfassungsdokumente in `docs/`

## 3. Migrationen

- 003: Geräte, Tags, Challenges, Events, Korrekturen und Sync-Receipts
- 004: effective_time, Zeitkonten und Periodeneinträge

Beide Migrationen sind additiv. Live-Migration und Restore wurden mit PostgreSQL 16 geprüft.

## 4. API-Endpunkte

Geräte, Tags, NFC-Challenges, check-in/pause/check-out, Batch-Sync, Events, Korrekturen, Zeitkonten, Live-Dashboard und CSV/PDF sind implementiert.

## 5. Lizenzintegration

Feature-Key `time_tracking`. Nicht konfiguriertes Entitlement liefert auf geschützten Routen HTTP 403. Die externe AlfaLicensingServer-Schnittstelle bleibt unverändert.

## 6. Android-App-Status

- Kotlin Native App erstellt
- Debug-APK gebaut
- Paket `com.wachtwerk.timetracking`
- Version 1.0.0
- Debug-APK geprüft
- APK auf einem realen Samsung-Gerät installiert
- Appprozess erfolgreich gestartet

## 7. NFC-Varianten

Standard- und secure-Tags sind modelliert. Standard-Tags sind nicht kryptografisch sicher. Sichere Tags verwenden Challenge und einmaligen Verbrauch.

## 8. Sicherheitsmaßnahmen

TOTP, scrypt, Datenbank-Sessions, CSRF, Originprüfung, Helmet, Gerätefreischaltung, Payload-Fingerprint, Operation-ID, Challengeverbrauch, Rollen-/Scopeprüfung und EncryptedSharedPreferences.

## 9. Rollen/Objektbereich

Mitarbeiter sehen eigene Daten. Objektleitung bleibt auf zugewiesene Objekte begrenzt. Management/Admin verwalten Geräte, Tags und Zeitkonten.

## 10. Tatsächliche Testzahlen

- Node-Tests: 18 bestanden, 18 gesamt
- Android-JVM-Test: `TagIdentityTest` bestanden
- Android-Build: `assembleDebug` erfolgreich
- Android-Unittest: `testDebugUnitTest` erfolgreich
- CycloneDX-SBOM: 133 Komponenten

## 11. Browser-Testprotokoll

- Loginseite unter 127.0.0.1 gerendert
- `/app` ohne Session auf `/` zurückgeleitet
- Zeittracking-API ohne Anmeldung lieferte HTTP 401
- Nicht lizenzierte Geräte-API lieferte HTTP 403
- Kein authentifizierter Rollen-/Korrektur-/Exportdurchlauf mit persönlichem Konto ausgeführt

## 12. Android-Testprotokoll

- `SM-S901B`, Android 16 über ADB gesehen
- NFC-Features via ADB gemeldet
- Paket installiert
- Paketversion 1.0.0
- App gestartet und Prozess 7106 nachweisbar
- Keine NFC-Lese-, keine Challenge-, keine Serverbuchungs- und keine Gerätehardwareabnahme ausgeführt

## 13. Screenshots/Artefakte

- APK: `android/app/build/outputs/apk/debug/app-debug.apk`
- APK-SHA-256: `5647e19ac8fde2a5e30b5ff98968b04899f1d805a3c4e7c783dc695a728133d0`
- Android-Screenshot: `docs/screenshots/TIME_TRACKING_ANDROID_HOME.png`
- Screenshot-SHA-256: `9630b350deb7dea6f9e90a61e8d4b66c5d7c1411a16de65b0d55e60fb2215f47`
- CycloneDX-SBOM: `docs/TIME_TRACKING_SBOM.cdx.json`
- Browser-Screenshot vom Login: Live-Image, kein lokale Dateiablage

## 14. Bekannte Einschränkungen

- Keine reale NFC-Taglesung
- Kein sicheres Hardware-Chipmodell
- Keine reale Android-/NFC-End-to-End-Buchung
- Kein authentifizierter Browser-Rollentest
- Kein produktiver Signaturschlüssel für Release-APK

## 15. Offene Punkte

- reale Gerät-/Tagabnahme
- feste sichere NFC-Chipfamilie
- Schichttoleranz/Überlappungsregel
- maximale Offline-Dauer
- zusätzliche Pausen-/Sonderbuchungsarten
- Release-Signatur und Storeauslieferung
- Release-/Produktivlizenzprüfung

## 16. Produktionsstatus

Technisch implementiert und lokal gebaut. Noch nicht produktionsabgenommen. Keine reale NFC-/Hardwarefreigabe, keine Release-Signatur und kein End-to-End-Nachweis behauptet.
