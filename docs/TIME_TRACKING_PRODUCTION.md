# Wachtwerk-Pro Zeiterfassung Produktion

## Vor dem Go-Live

- Lizenz mit `time_tracking.enabled` aktivieren
- öffentliche URL und Caddy prüfen
- PostgreSQL-Backups prüfen
- Migration 003 und 004 auf Testinstanz ausführen
- Geräte und Tags registrieren
- reale Gerätehardware auswählen
- Android-App über kontrollierte Distribution ausrollen
- Release-APK signieren
- Offline-Maximaldauer und Schichttoleranzen freigeben

## Nicht vor Produktionsfreigabe

- keine Annahme realer NFC-Sicherheit
- keine Standard-Tag-Nutzung als sicheren Nachweis
- keine ungetestete Hardwareauthentisierung
- kein automatisches Freischalten gesperrter Geräte

## Betrieb

Überwachen:

- Lizenzstatus
- Geräte-last_seen
- Tagstatus
- Challengeverbrauch
- Sync-Konflikte
- Korrekturqueues
- Datenbankmigrationen
- Backup-/Restore-Test

## Aktueller Status

Server, Browser und Android-Build sind implementiert. Echte Produktionsabnahme für NFC, Hardware, Lizenz und reale Android-/Rollenläufe steht aus.
