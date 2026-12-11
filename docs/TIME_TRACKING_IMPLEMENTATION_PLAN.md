# Zeiterfassung - Implementierungsstand

Die Implementierung umfasst:

1. Serverautoritative Geräte-, Tag- und Terminalverwaltung.
2. Standard- und sichere NFC-Ausweise.
3. Device- und Tagfreischaltung ohne Lizenzdaten.
4. Idempotente Events, Sync-Batches und Receipt-Verarbeitung.
5. Zeitkorrekturen mit Rollenfreigabe.
6. Zeitkonten und Auswertungen.
7. Android-Offline-Sync mit serverseitiger Bestätigung.
8. CSV- und PDF-Exporte.

## Entfernung der Lizenzabhängigkeit

Alle früheren Lizenz-Feature-Guards, Lizenz-Statusprüfungen und
Lizenznavigation wurden entfernt. Fach- und Gerätesperren werden weiterhin
nur anhand ihrer eigenen Rollen-, Objekt-, Geräte- und Tagzustände geprüft.

Die historische additive Lizenzmigration wird nicht rückwärts entfernt.
