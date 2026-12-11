# Wachtwerk-Pro Testbericht

## Ergebnis

- Node-Suite: 23 Tests erfolgreich.
- Android: `testDebugUnitTest assembleDebug` erfolgreich mit JDK 17.
- Docker: App-Container und PostgreSQL-Teststack erfolgreich gebaut und gestartet.
- Live Health: HTTP 200 mit `{ "ok": true, "service": "wachtwerk-pro", "version": "2.2.0" }`.
- `/app` und `main-app.js` enthalten keine Lizenzansicht oder Lizenznavigation.
- Eine nicht angemeldete Stammdatenmutation an `/api/state` liefert HTTP 401,
  nicht einen Lizenzfehler.
- Die frühere Lizenz-Endpunkt-ID liefert keinen Lizenz-JSON-Endpunkt; unbekannte
  API-Pfade fallen im bestehenden SPA-Fallback nicht auf Lizenzlogik zurück.
- Browser-Automation konnte lokal nicht ausgeführt werden, weil weder Chrome noch
  Edge mit der GitHub-Copilot-Browsererweiterung verfügbar war.
