# Wachtwerk-Pro Zeiterfassungsdatenbank

## Migration 003

`db/migrations/003_time_tracking_core.sql` legt an:

- `time_tracking_devices`
- `time_tracking_tags`
- `time_tracking_tag_challenges`
- `time_tracking_events`
- `time_tracking_event_corrections`
- `time_tracking_sync_receipts`

Wichtige Constraints:

- Geräte-/Tagstatus
- Eventtyp
- Zustandswerte
- eindeutige Operation-ID
- Challenge/Ablauf
- Korrekturstatus
- Sync-Receiptstatus

## Migration 004

`db/migrations/004_time_tracking_accounts.sql`:

- erweitert `time_tracking_events` um `effective_time`
- legt `time_tracking_time_accounts` an
- legt `time_tracking_time_account_entries` an

Die korrigierte Ist-Zeit wird erst nach einer genehmigten Korrektur in `effective_time` eingetragen.

## Beziehungen

- Mitarbeiter -> Zeiterfassungsereignisse
- Objekt -> Gerät, Tag und Ereignis
- Schicht -> Ereignis
- Gerät -> Ereignis
- Tag -> Ereignis
- Originalevent -> Korrektur
- Operation-ID -> Sync-Receipt

## Idempotenz

Jede Operation speichert einen SHA-256-Payload-Fingerprint und eine eindeutige Operation-ID.

Gleiche Operation-ID und gleicher Payload liefern das bestehende Receipt. Gleicher Schlüssel und anderer Payload werden als Konflikt abgewiesen.

## Additive Strategie

Beide Zeiterfassungsmigrationen löschen oder benennen keine bestehenden Tabellen um und entfernen keine Fachdaten.
