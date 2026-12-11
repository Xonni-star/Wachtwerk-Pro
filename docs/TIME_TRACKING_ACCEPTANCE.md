# Zeiterfassung - Abnahmekriterien

## Fachverhalten

- Mitarbeiter, Objekte, Rollen und Objektbereiche bleiben serverseitig autoritativ.
- Geräte-, Tag-, Ereignis-, Synchronisations-, Korrektur- und Berichtsendpunkte
  funktionieren ohne Lizenzdaten oder externe Lizenzserveraufrufe.
- Standard-NFC-Tags bleiben für Offline-Buchungen nutzbar.
- Sichere Tags verwenden Challenge und HMAC-Proof.
- Terminal-/Gerätesperren bleiben echte Fach- und Gerätesicherungszustände.
- Keine Gerät-, Tag- oder Zeitkontoaktion darf allein durch Lizenzstatus
  gesperrt werden.

## Abnahmekriterien

- Browser, Server und Android enthalten keine Lizenzansicht oder Lizenznavigation.
- Keine Express-Middleware prüft Lizenzartefakte oder Entitlements.
- Keine Zeiterfassungsroute nutzt einen Lizenz-Feature-Guard.
- Stammdaten- und Fachmutationen werden mit normaler Session, CSRF-, Origin-
  und Rollenprüfung ausgeführt.
- Die historische Lizenzmigration bleibt additive SQL und löscht keine Daten.
- Vorhandene Fachdaten bleiben bei Aktualisierungen erhalten.
