# Wachtwerk-Pro Zeiterfassung Installation

## Server

1. `.env` oder Produktionsumgebung konfigurieren.
2. PostgreSQL starten.
3. App starten.
4. Beim Start werden Basisschema und Migrationen ausgeführt.

Migrationen werden numerisch aus `db/migrations/` geladen.

## Lizenz

Vor Produktivbetrieb muss `time_tracking` in den lokalen Entitlements aktiviert sein.

Es werden benötigt:

- öffentlicher Lizenzschlüssel
- Lizenzserver-URL
- Activation-Token
- signiertes Lizenzartefakt

## Geräte

1. Als `management` oder `admin` anmelden.
2. Gerät unter Zeiterfassung registrieren.
3. Objektzuordnung prüfen.
4. einmaliges Registrierungstoken auf dem Gerät hinterlegen.
5. Gerätelogging und App-Version überwachen.

## Tags

1. Standard- oder sicheren Tag-Typ wählen.
2. Tag-ID erfassen.
3. Objektzuordnung prüfen.
4. optionale Mitarbeiterbindung prüfen.
5. Tagstatus aktiv setzen.

## Android

Siehe `docs/TIME_TRACKING_ANDROID.md`.

## Produktionsgrenze

Eine funktionierende Installation beweist keine NFC-Sicherheitsabnahme. Standard- und sichere Tags müssen mit realer Hardware geprüft werden.
