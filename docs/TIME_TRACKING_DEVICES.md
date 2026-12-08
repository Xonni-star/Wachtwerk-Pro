# Wachtwerk-Pro Zeiterfassungsgeräte

## Geräteregister

Die Tabelle `time_tracking_devices` verwaltet:

- stabile Geräte-ID
- Anzeigename
- Objektzuordnung
- Status `active`, `suspended`, `disabled`
- verschlüsseltes Registrierungsekret
- App-Version
- letztes Sichtungsdatum

## Freischaltung

Nur `management` und `admin` dürfen Geräte registrieren oder aendern.

Bei der Registrierung erstellt der Server:

- zufälliges 32-Byte-Gerätetoken
- AES-256-GCM-verschlüsselte Serverspeicherung
- einmalige Rückgabe des Tokens an die Verwaltungsseite

Das Token wird für Event- und Challenge-Endpunkte verlangt. Ohne gültiges Token liefert der Server `401 device_token_required` oder `invalid_device_token`.

## Sperren

Gerate können gesperrt oder deaktiviert werden. Gesperrte Geräte duerfen keine Buchung erzeugen.

## Scope

- Full-Scope-Rollen sehen alle Geräte.
- `site_lead` sieht nur Geräte seines Objektbereichs.
- `employee` erhält kein Geräteverwaltungsrecht.
- Geräte müssen zum Objekt des Dienstplans und Tags passen.
