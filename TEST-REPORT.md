# Wachtwerk-Pro Lizenzintegrations-Testbericht

## Prüfzeit

8. Dezember 2026

## Zusammenfassung

| Bereich | Ergebnis |
|---|---|
| Gesamtsuite | 19 Tests, 19 erfolgreich |
| Lizenzintegrationsprüfung | Ed25519, Ablauf, Widerruf, Offline und additive Migration geprüft |
| Root-NPM-Audit | 0 Schwachstellen |
| Wachtwerk-Docker-Image | Erfolgreich gebaut |
| Wachtwerk-Container-Health | HTTP 200 auf isoliertem Port 18095 |
| Live-Browser | 6 erfolgreich, 0 fehlgeschlagen, 3 übersprungen |
| Screenshot | 1792x909, JPEG, 27778 Bytes |

## Erfolgreiche Prüfungen

- Wachtwerk-Pro-Health antwortete HTTP 200.
- Die Loginseite wurde live gerendert.
- `/app` leitete ohne Session zur Anmeldung zurück.
- `/api/license/status` antwortete ohne Anmeldung mit HTTP-Fehlertext.
- `/api/health` antwortete mit der Wachtwerk-Pro-Version.
- Die additive Lizenzmigration blieb rückwärtsverträglich.
- Post-Login-Navigation wurde nicht ausgeführt.

## Übersprungene Prüfungen

- Automatischer Login.
- Navigation in Lizenz- und Adminbereiche nach Login.
- Änderungen an Stammdaten oder sensiblen Einstellungen.
- Zusätzliche responsive Viewportgrößen.

## Browser-Approval

Der Browserdienst war aktiviert. Nach Freigabe wurde ein Agent-Tab unter `http://127.0.0.1:18095/` erfolgreich geöffnet.
