# Lizenzierungs-Abnahmekatalog

## Implementierungsabnahme

1. Lizenzserver und Wachtwerk-Pro laufen in getrennten Deployment-Einheiten.
2. Keine Wachtwerk-Fachdaten werden zur Lizenzaktivierung übertragen.
3. Lizenzartefakte werden mit Ed25519 signiert und lokal verifiziert.
4. Private Signaturschlüssel sind nicht in Git, Datenbank oder Logs enthalten.
5. Unbekannte KIDs, manipulierte Payloads und falsche Public Keys werden abgewiesen.
6. Widerrufene und abgelaufene Lizenzen erhalten keinen Featurezugriff.
7. Aktivierung ist replay-sicher und setzt eine stabile Installations-ID ein.
8. Offline-Zugriff endet nach sieben Tagen.
9. `/api/state`, Anträge, Mail und Archive verwenden serverseitige Feature-Guards.
10. Die deutsche Wachtwerk-Oberfläche bietet Status, Artefaktaktivierung und Entitlement-Übersicht.
11. Die Wachtwerk-Migration enthält ausschließlich additive CREATE-Operationen.
12. Docker-Build, Live-Start und Browser-Test dürfen erst nach Verfügbarkeit des Docker-Daemons beziehungsweise eines realen Chromium-/Edge-Tabs erfolgen.

## Verifizierte lokale Abnahme

- Gesamtsuite: 19 Tests bestanden.
- Root-Dependency-Audit: 0 Schwachstellen.
- Lizenzserver-Dependency-Audit: 0 Schwachstellen.
- Compose-Konfiguration: erfolgreich.
- Shell-Syntax: erfolgreich.
- JavaScript-Syntax für zentrale Integrationsdateien: erfolgreich.
- Docker-Daemon: nicht erreichbar.
- Browser-Instanzen: keine registriert.
