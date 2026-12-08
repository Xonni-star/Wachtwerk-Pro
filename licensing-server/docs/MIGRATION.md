# Datenbankmigrationen

## Ablauf

`src/db/migrate.js` liest numerisch sortierte SQL-Dateien unter `migrations/`, berechnet den SHA-256-Checksum und schreibt angewendete Versionen in `schema_migrations`.

- Eine bereits angewendete Migration mit verändertem Inhalt wird abgewiesen.
- Jede neue Migration wird in einer Einzelsql-Transaktion ausgeführt.
- Fehler führen zu einem Rollback der Migration.
- Es werden keine Demo-/Seed-Zeilen eingefügt.

## Neue Migration

Eine neue Datei erhält eine höhere Nummer und ist nicht veränderbar, sobald sie angewendet wurde. Beispiel:

```text
migrations/0002_activation.sql
```

Die Migration muss neue Tabellen, Indizes oder CHECK-Constraints vollständig enthalten. Down-SQL ist separat in der Betriebsdokumentation zu verwalten.
