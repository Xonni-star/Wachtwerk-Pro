# Wachtwerk-Pro Zeiterfassungsrechte

## Rollenmatrix

| Tätigkeit | employee | site_lead | dispatcher | management | admin |
|---|---|---|---|---|---|
| Eigene Ereignisse lesen | Ja | nur eigener Mitarbeiter/Scope | Ja | Ja | Ja |
| Fremde Ereignisse lesen | Nein | nur Objektbereich | Ja | Ja | Ja |
| Eigene Korrektur anlegen | Ja | Ja | Ja | Ja | Ja |
| Korrektur entscheiden | Nein | eigener Objektbereich | Ja | Ja | Ja |
| Geräte verwalten | Nein | Nein | Nein | Ja | Ja |
| Tags verwalten | Nein | Nein | Nein | Ja | Ja |
| Zeitkonten pflegen | Nein | Nein | Nein | Ja | Ja |
| Zeitkonto-Eintrag | Nein | Nein | Ja | Ja | Ja |
| CSV/PDF eigener Daten | Ja | Objektbereich | Ja | Ja | Ja |

## Serverautorität

Die UI blendet Funktionen aus, aber der Server erzwingt jede Berechtigung erneut:

- Session und TOTP
- Lizenzentitlement
- Rolle
- Mitarbeiterbindung
- Objektbereich
- Gerätetoken
- Tagstatus
- Dienstplan

## Mitarbeiter

Mitarbeiter können ihre eigenen Ereignisse und Korrekturwege sehen, aber keine Zeiterfassungszustände manuell über den Browser setzen.
