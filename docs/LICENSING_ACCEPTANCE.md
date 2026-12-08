# Wachtwerk-Pro Lizenzintegrations-Abnahme

## Abnahmekriterien

1. Keine Lizenzserverquelltextdateien liegen unter `licensing-server/`.
2. Wachtwerk-Pro enthält ausschließlich Verifikations-, Aktivierungs-, Store-, Guard- und UI-Komponenten.
3. Die additive Migration verändert keine bestehenden Wachtwerk-Fachtabellen.
4. Ed25519-Signaturen werden nur mit dem öffentlichen Schlüssel geprüft.
5. Private Signaturschlüssel und Lizenzserverzugänge werden nicht committed.
6. Aktivierung und Statusprüfung benötigen die bestehende Authentifizierung und Rollenprüfung.
7. Mutierende Lizenzrouten benötigen CSRF- und Originprüfung.
8. Ablauf, Widerruf, manipulierte Payloads und unbekannte KIDs werden abgewiesen.
9. Die Offline-Frist beträgt sieben Tage.
10. Feature-Guards sind serverseitig wirksam und werden nicht nur in der Navigation umgesetzt.
11. Die deutsche Lizenzverwaltungsansicht bietet Status, Aktivierung und Entitlement-Anzeige.
12. Integrationstests decken Signatur, Tampering, Ablauf, Offline und additive Migration ab.

## Verifizierte lokale Ergebnisse

- Gesamtsuite: 19 Tests bestanden.
- Root-Dependency-Audit: 0 Schwachstellen.
- JavaScript-Syntax und Compose-Konfiguration wurden geprüft.
- Docker-Container-Healthcheck und Live-Browser-Smoke wurden separat dokumentiert.
