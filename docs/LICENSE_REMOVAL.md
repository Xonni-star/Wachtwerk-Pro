# Wachtwerk-Pro: Entfernung der Lizenzprüfung

Wachtwerk-Pro verwendet keine Lizenzserver-, Lizenzartefakt-, Entitlement- oder
Lizenz-Schlüsselprüfung mehr. Die Auslieferung erfolgt künftig ausschließlich
über Produktversionen.

Die Fachfunktionen - einschließlich Dienstplanung, Stammdaten, Zeiterfassung,
Geräte, NFC-Tags, Auswertungen und Exporte - werden anhand bestehender
Benutzerrollen und Objektbereiche freigegeben. Es gibt keine zusätzliche
lizenzabhängige Sperre.

## Historische Datenbankmigration

`db/migrations/002_license_integration.sql` ist eine additive historische
Migration und wird nicht zurückgerollt. Sie legt folgende Tabellen an:

- `license_local_state`
- `license_installations`
- `license_verifications`

Die Tabellen werden nach der Entfernung nicht verwendet und dürfen nicht
destruktiv geleert oder gelöscht werden. Bestehende Fachdaten und andere
Datenbankmigrationen bleiben unverändert.
