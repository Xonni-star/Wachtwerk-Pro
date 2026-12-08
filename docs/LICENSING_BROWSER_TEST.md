# Browser-Testplan

## Aktueller Umgebungsbefund

Am 8. Dezember 2026 waren keine Chromium-/Edge-Browserinstanzen registriert. Daher konnte kein Live-Seiten-Test ausgeführt werden. Ein Docker-gestützter Start ist wegen des nicht erreichbaren Docker-Daemons ebenfalls nicht möglich.

Bei der Wiederholung am selben Tag war der Docker-Daemon erreichbar und der Browserdienst wurde mit 14/14 Diagnosen aktiviert. Die Live-Tab-Eröffnung wurde dennoch mit `APPROVAL_DENIED` abgewiesen. Die Browser-Smokefälle bleiben bis zur tatsächlichen Browserfreigabe übersprungen.

Nach ausdrücklicher Freigabe wurde am 127.0.0.1:18095 ein Agent-Tab erfolgreich geöffnet.
Beobachtet wurden:

- Anmeldeseite mit Titel `Wachtwerk Pro · Anmeldung`;
- sichtbare Überschrift, E-Mail-Feld und Anmeldebutton;
- `/app` leitete ohne Login zur Anmeldeseite zurück;
- `/api/license/status` lieferte sichtbar `Nicht angemeldet`;
- `/api/health` lieferte sichtbar den Wachtwerk-Pro-Gesundheitsstatus;
- ein Vollseiten-Screenshot wurde erfasst: 1792x909, JPEG, 27778 Bytes.

Ergebnisse: 6 Browserprüfungen erfolgreich, 0 fehlgeschlagen, 3 übersprungen.
Übersprungen wurden Login, post-Login-Lizenznavigation und zusätzliche Viewportgrößen.

## Testfall 1: Lizenzansicht

1. Anmeldung mit einem Administrator- oder Managementkonto.
2. Navigation zu „Lizenz“.
3. Prüfung von Statusanzeige, Installations-ID und Entitlement-Liste.
4. Ohne Lizenzartefakt muss der Status `Nicht aktiviert` beziehungsweise `unconfigured` sichtbar sein.

## Testfall 2: Artefaktaktivierung

1. Ein tatsächlich signiertes JSON-Artefakt aus der Lizenzserver-Adminoberfläche laden.
2. Aktivierung ausführen.
3. Erfolgsmeldung und aktualisierten Status prüfen.
4. Manipuliertes oder falsch signiertes JSON muss mit einer verständlichen Fehlermeldung abgewiesen werden.

## Testfall 3: Entitlement-Guards

1. Feature nicht im Artefakt aktivieren.
2. Entsprechende Serverroute aufrufen.
3. HTTP 403 mit Lizenzstatus und Feature muss bestätigt werden.
4. Nach Aktivierung des Features muss dieselbe Route erlaubt sein.

## Testfall 4: Offline

1. Lizenzserver während laufender Wachtwerk-Sitzung nicht erreichbar machen.
2. Statusprüfung ausführen.
3. Innerhalb von sieben Tagen muss `offline` entstehen.
4. Nach Ablauf muss `offline_expired` entstehen und lizenzpflichtige Funktionen blockieren.

## Testabschluss

Jeder Browser-Test wird erst als bestanden dokumentiert, wenn gerenderter Zustand und Serverantwort übereinstimmen. Dispatch ohne sichtbare Anwendungssicht gilt nicht als erfolgreicher Test.
