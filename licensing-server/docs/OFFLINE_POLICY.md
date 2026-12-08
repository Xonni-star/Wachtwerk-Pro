# Offline-Policy

## Gültigkeitsregel

Lizenzartefakte enthalten eine feste Offline-Grenze von sieben Tagen. Die lokale Wachtwerk-Integration darf nur innerhalb dieses Fensters signaturgeprüfte Entitlements weiterverwenden.

## Zustände

- `active`: Signatur, Ablauf und Lizenzstatus sind gültig.
- `expired`: Ablaufdatum ist erreicht oder überschritten.
- `revoked`: Lizenz oder Aktivierung wurde widerrufen.
- `offline_expired`: Die letzte serverseitige Prüfung liegt länger als sieben Tage zurück.
- `invalid`: Signatur, Payload oder KID ist nicht gültig.

## Betriebsentscheidung

Lizenzpflichtige Funktionen werden nach Ablauf des Offline-Fensters fail-closed gesperrt. Nicht lizenzpflichtige Sicherheits-, Authentifizierungs- und Objektberechtigungsfunktionen werden durch einen Lizenzserverausfall nicht still verändert.

Die lokale Prüfung darf nicht durch Browser-Storage, Manipulation der Systemuhr oder fehlende Signatur freigeschaltet werden. Systemuhr-Abweichungen werden als Sicherheitsfehler behandelt.
