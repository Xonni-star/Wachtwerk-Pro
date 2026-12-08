# Wachtwerk-Pro Zeiterfassung und Lizenz

## Entitlement

Das Modul verwendet den Lizenzfeature-Key:

```text
time_tracking.enabled
```

Der gleiche Local/Remote-Lizenzrahmen wie bei anderen Funktionen wird verwendet.

## Aktivierung

Die vorhandenen Lizenzrouten bleiben zuständig:

- `GET /api/license/status`
- `POST /api/license/activate`

Die Aktivierung wird durch Ed25519-verifizierte Artefakte und die externe AlfaLicensingServer-Schnittstelle ergänzt.

## Guard

Alle Zeiterfassungslese- und Mutationspfade verwenden `requireLicenseFeature('time_tracking', ...)`.

Bei nicht konfigurierter oder nicht aktivierter Lizenz:

- 403 für lizenzgeschützte API-Routen
- keine Browser-/Android-Buchungsfreigabe
- keine Gerät-/Tagverwaltung
- keine Modul-Auswertung

## Offline-Lizenz

Die bestehende lokale Offline-Grace bleibt maximal sieben Tage. Ohne gültigen lokalen Lizenzstatus dürfen keine serverseitigen Buchungen ausgeführt werden.

## Aktueller Nachweis

Ein lokaler API-Aufruf mit nicht konfigurierter Lizenz lieferte:

```text
HTTP 403
feature: time_tracking
licenseStatus: unconfigured
```
