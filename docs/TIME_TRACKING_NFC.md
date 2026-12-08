# Wachtwerk-Pro NFC

## Standard-NFC-Tags

Standard-Tags werden anhand ihrer Tag-ID bzw. UID verwaltet:

- Tag-Typ `standard`
- optional Objektzuordnung
- optional Mitarbeiterbindung
- Status `active`, `suspended`, `disabled`

Die UID ist keine kryptografische Identitaet. Ein Standard-Tag kann kopiert oder ersetzt werden.

## Sichere NFC-Tags

Sichere Tags werden als Typ `secure` verwaltet und erhalten einen serverseitigen Challengeprozess:

1. Gerät und Tag prüfen
2. einmalige Challenge anfordern
3. HMAC-/Secureproof erzeugen
4. Challenge innerhalb von fünf Minuten senden
5. Server verbraucht Challenge einmalig

Wiederverwendung einer Challenge wird abgewiesen.

## Android

Das Android-Modul erkennt NfcA-, IsoDep- und Ndef-Tech-Filter. Es liest die UID und sendet:

- Geräte-ID
- Tag-ID
- Operation-ID
- Sequenz
- Ereignistyp
- Clientzeit
- optional Challenge-ID und Secureproof

## Tatsächlicher Status

Die Android-App wurde auf einem echten Samsung-Gerät installiert und gestartet. Das Gerät meldet NFC-Features via ADB. Es wurde keine reale NFC-Taglesung, keine Challenge-Authentisierung und keine reale Buchung durchgeführt.
