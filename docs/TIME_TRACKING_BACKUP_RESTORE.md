# Wachtwerk-Pro Zeiterfassung Backup und Restore

## Umfang

Das bestehende PostgreSQL-Dump deckt alle Zeiterfassungstabellen ab:

- `time_tracking_devices`
- `time_tracking_tags`
- `time_tracking_tag_challenges`
- `time_tracking_events`
- `time_tracking_event_corrections`
- `time_tracking_sync_receipts`
- `time_tracking_time_accounts`
- `time_tracking_time_account_entries`

## Backup

```sh
./scripts/backup.sh
```

Das Skript erstellt einen gzip-komprimierten `pg_dump --clean --if-exists`.

## Restore

```sh
./scripts/restore.sh backups/wachtwerk-YYYYMMDD-HHMMSS.sql.gz
```

Der Restore läuft mit `ON_ERROR_STOP=1` und einer Ein-Transaktions-Wiederherstellung.

## Nachweis

Ein Live-Dump/Restore wurde mit den Zeiterfassungstabellen durchgeführt. Migration 004 wurde live ausgeführt und die Zeitkonten-/effective_time-Strukturen waren danach vorhanden.
