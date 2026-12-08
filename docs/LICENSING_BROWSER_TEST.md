# Wachtwerk-Pro Lizenz-Browser-Test

## Live-Ergebnis

Der Browser-Smoke lief gegen `http://127.0.0.1:18095`:

- Anmeldeseite geladen und sichtbar.
- `/app` leitete ohne Login zur Anmeldung zurück.
- `/api/license/status` lieferte `Nicht angemeldet`.
- `/api/health` lieferte den Wachtwerk-Pro-Gesundheitszustand.
- Screenshot erfasst: 1792x909, JPEG, 27778 Bytes.
- Ergebnisse: 6 erfolgreich, 0 fehlgeschlagen, 3 übersprungen.

## Übersprungene Fälle

- Benutzerlogin.
- Post-Login-Navigation in die Lizenzverwaltung.
- Zusätzliche Mobile-/Tablet-Viewports.

## Geplante Lizenzansicht nach Anmeldung

1. Mit einem Management- oder Administratorkonto anmelden.
2. Navigation zu „Lizenz“ öffnen.
3. Status, Installations-ID und Entitlement-Liste prüfen.
4. Signiertes JSON-Artefakt laden und Aktivierung ausführen.
5. Manipulierte oder falsch signierte Artefakte müssen abgewiesen werden.
6. Nach Ablauf oder Widerruf müssen lizenzpflichtige Funktionen serverseitig verweigert werden.
