# Live-Lizenztest AlfaLicensingServer

## Testkonfiguration

- Datum: 2026-12-08
- Isolierter Compose-Stack: `wachtwerk-license-live`
- Loopback-Adresse: `http://127.0.0.1:18097`
- Externe Lizenzserver-URL: `https://alfasecuritysoft.de/lizens/alfa/server`
- Kein Aktivierungstoken gesetzt.
- Kein Public-Key-PEM gesetzt.
- Keine Lizenzaktivierung oder Lizenzfreigabe simuliert.
- Kein Seed-Lizenz-/Demo-Lizenz-Artefakt verwendet.
- Keine echten Secrets, Tokens, KIDs oder Aktivierungsartefakte wurden in Dateien oder Logs abgelegt.

## Health

| Prüfpunkt | Ergebnis |
|---|---|
| `GET http://127.0.0.1:18097/api/health` | HTTP 200, `{"ok":true,"service":"wachtwerk-pro","version":"2.2.0"}` |
| Docker-Appcontainer erreicht externen Lizenzserver | `/` HTTP 200 |
| Docker-Appcontainer erreicht `/api/v1/status` | HTTP 400 mit `Lizenzartefakt fehlt` |

## Public-Key-Abfrage

Die folgenden Pfade wurden live am Lizenzserver geprüft:

| Pfad | Ergebnis |
|---|---|
| `/api/v1/public-key` | HTTP 404 |
| `/api/v1/public-key.pem` | HTTP 404 |
| `/api/v1/publickey` | HTTP 404 |
| `/api/v1/keys/current` | HTTP 404 |
| `/api/v1/key` | HTTP 404 |
| `/api/v1/public.pem` | HTTP 404 |
| `/public-key.pem` | HTTP 404 |
| `/public.pem` | HTTP 404 |
| `/.well-known/license-public-key.pem` | HTTP 404 |

Zusätzlich wurden `/openapi.json`, `/swagger.json`, `/api-docs`, `/api/v1/openapi.json`, `/api/v1/docs`, `/docs` und `/robots.txt` geprüft; sie waren nicht verfügbar. Im ausgelieferten Admin-JavaScript wurde kein öffentlicher Public-Key-Endpunkt gefunden.

**Ergebnis:** Es konnte kein öffentlicher Live-Public-Key-PEM geladen werden. `LICENSE_PUBLIC_KEY_PEM` bleibt deshalb im Teststack leer. Das ist kein Schlüsselmangelfehler und kein erfundenes Ersatzmaterial.

## Lizenzstatus

Authentifizierter lokaler Lizenzstatus:

```json
{
  "installationId": "servergeneriert",
  "license": {
    "status": "unconfigured",
    "entitled": false,
    "entitlements": {},
    "reason": "license_not_activated"
  }
}
```

Die Installation-ID wurde tatsächlich vom lokalen Stack erzeugt. Sie wird hier nicht vollständig wiedergegeben.

| Prüfpunkt | Ergebnis |
|---|---|
| `GET /api/license/status` ohne Browser-Session | HTTP 401 |
| `GET /api/license/status` mit authentifizierter Test-TOTP-Session | HTTP 200, Status `unconfigured` |
| `POST /api/license/activate` ohne Session | HTTP 401 |
| `POST /api/license/activate` mit Session, aber ohne Public-Key-Konfiguration | HTTP 503, Public-Key fehlt |
| Externe `/api/v1/activate`-Probe ohne Artefakt und ohne Secret | HTTP 400, `Lizenzartefakt fehlt` |
| Externe `/api/v1/status`-Probe ohne Artefakt und ohne Secret | HTTP 400, `Lizenzartefakt fehlt` |

## KID und Entitlements

- Kein KID konnte aus einem Lizenzartefakt ermittelt werden.
- Keine Wachtwerk-Lizenz wurde aktiviert.
- `entitlements` ist leer.
- `time_tracking.enabled` ist nicht aktiv.

## Zeiterfassungsrouten

| Prüfpunkt | Ergebnis |
|---|---|
| `GET /api/time-tracking/bootstrap` ohne Session | HTTP 401 |
| `GET /api/time-tracking/terminal/status` mit Dummy-Gerätekennung | HTTP 403, Feature `time_tracking` nicht verfügbar |
| Lizenzstatus für Time Tracking | `unconfigured`, nicht freigegeben |

## Browserlogin

- Browser: `http://127.0.0.1:18097`
- Loginseite: HTTP 200
- Titel: `Wachtwerk Pro · Anmeldung`
- Lokale Browser-Prüfung: Seite rendert E-Mail-, Passwort- und TOTP-Pflichthinweis.
- Ein lokaler Testadministrator konnte das Login-TOTP-Setup real durchlaufen.
- Dieses Ergebnis beweist kein gültiges externes Lizenzartefakt und keine echte Terminals-/NFC-Hardwarefreigabe.

## Ehrliche Schlussbewertung

Der externe Lizenzserver ist aus dem Docker-Appcontainer erreichbar. Seine `/api/v1/status`- und `/api/v1/activate`-Routen antworten mit einem Fehler, wenn kein Lizenzartefakt gesendet wird.

Ein wahrheitsgemäßes Live-Lizenzresultat mit `time_tracking.enabled=true` ist derzeit nicht möglich, weil:

1. kein öffentliches Public-Key-Endpunktpfad gefunden wurde,
2. kein Aktivierungstoken bereitgestellt wurde,
3. kein gültiges Lizenzartefakt mit bekanntem KID bereitgestellt wurde,
4. deshalb keine echte Remote-Aktivierung ausgeführt werden konnte.

Die Zeittracking-Routes bleiben korrekt sperrend. Das isolierte Ergebnis ist ein verifizierter `unconfigured`-/`not entitled`-Zustand, keine erfolgreiche Lizenzfreigabe.
