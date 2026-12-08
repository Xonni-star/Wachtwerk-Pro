# Wachtwerk-Pro Zeiterfassung Administration

## Verwaltungsrollen

Geräte und Tags verwalten nur `management` und `admin`.

Korrekturen entscheiden dürfen `management`, `admin`, `dispatcher` und `site_lead` im eigenen Objektbereich.

## Geräte

Verwalten Sie:

- Name
- Objekt
- Status
- App-Version
- letztes Sichtungsdatum

Bei Verdacht auf Manipulation Gerät auf `suspended` oder `disabled` setzen.

## Tags

Verwalten Sie:

- Tag-ID
- Standard oder sicher
- Objekt
- Mitarbeiterbindung
- Status

Standard-Tags dürfen nicht als kryptografisch sicher dargestellt werden.

## Korrekturen

Eine Korrektur ist ein Antrag mit Grund und angeforderter Zeit.

Nach Genehmigung wird `effective_time` am Originalevent gesetzt. Das Originalevent bleibt als Serverevent erhalten.

## Zeitkonten

Verwalten Sie Monatssoll, Überstundensaldo, Urlaubstage und Stichtag. Periodeneinträge erzeugen nachvollziehbare Soll-/Ist-Saldowerte.

## Auswertungen

CSV und PDF müssen anhand des Objektbereichs des angemeldeten Benutzers gefiltert werden.
