# Wachtwerk-Pro Zeiterfassungs-API

Alle Routen liegen unter `/api/time-tracking` und verwenden Session, TOTP, Lizenz, Rollen und Objekt-Scope. Mutationen benötigen zusätzlich CSRF und erlaubten Origin.

## Bootstrap und Geräte

| Methode | Route | Zweck |
|---|---|---|
| GET | `/bootstrap` | Moduldaten |
| GET | `/devices` | Geräte lesen |
| POST | `/devices` | Gerät registrieren |
| PATCH | `/devices/:id` | Gerät ändern |

## Tags

| Methode | Route | Zweck |
|---|---|---|
| GET | `/tags` | Tags lesen |
| POST | `/tags` | Tag registrieren |
| PATCH | `/tags/:id` | Tag ändern |
| POST | `/nfc/challenge` | sichere NFC-Challenge |

## Buchungen

| Methode | Route | Ereignis |
|---|---|---|
| POST | `/events/check-in` | Dienstbeginn |
| POST | `/events/break-start` | Pausenbeginn |
| POST | `/events/break-end` | Pausenende |
| POST | `/events/check-out` | Dienstende |

Mutationen erfordern:

- `operationId`
- Gerätetoken
- `deviceId`
- `tagId`
- `eventType`
- `clientTime`
- Sequenz optional

Der Mitarbeiter wird aus der Session abgeleitet. Browser oder freie Client-POSTs erzeugen keine manuelle Mitarbeiterbuchung.

## Sync

| Methode | Route | Zweck |
|---|---|---|
| POST | `/sync/batch` | Batch-Offline-Sync |
| GET | `/sync/pending/:clientId` | Client-Syncstatus |

Batch-Antworten enthalten Receipts je `operationId`: accepted, duplicate, conflict oder rejected.

## Korrekturen

| Methode | Route | Zweck |
|---|---|---|
| POST | `/corrections` | Korrektur anfordern |
| POST | `/corrections/:id/decision` | Korrektur entscheiden |

## Zeitkonten

| Methode | Route | Zweck |
|---|---|---|
| GET | `/time-accounts` | Konten lesen |
| PATCH | `/time-accounts/:employeeId` | Kontostamm ändern |
| POST | `/time-accounts/:employeeId/entries` | Periodeneintrag |

## Auswertungen

| Methode | Route | Zweck |
|---|---|---|
| GET | `/reports/daily` | Tagesdaten |
| GET | `/reports/monthly` | Monatsdaten |
| GET | `/reports/dashboard` | Live-Dashboard |
| GET | `/reports/export.csv` | CSV |
| GET | `/reports/export.pdf` | PDF |

CSV/PDF erwarten `from=YYYY-MM-DD&to=YYYY-MM-DD`.
