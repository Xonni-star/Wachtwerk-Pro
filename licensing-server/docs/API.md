# Lizenzserver-API

Alle Antworten verwenden JSON. Request-IDs werden als `x-request-id` gesetzt oder übernommen.

## Betrieb

### `GET /api/health`

Prüft Datenbankverbindung und antwortet bei Erreichbarkeit mit HTTP 200.

## Öffentliche Schlüssel

### `GET /api/v1/public-key/:kid`

Gibt Algorithmus und öffentlichen PEM-Schlüssel des aktiven KID zurück.

## Aktivierungs-API

Diese Endpunkte benötigen:

```text
Authorization: Bearer <LICENSE_ACTIVATION_API_TOKEN>
```

Das Aktivierungstoken darf nicht im Browser, in Logs oder im signierten Lizenzartefakt stehen.

### `POST /api/v1/activate`

Eingabe:

```json
{
  "artifact": {},
  "installationId": "installationskennung"
}
```

Prüfungen:

- Ed25519-Signatur;
- bekannter KID;
- Lizenz-ID in der Lizenzdatenbank;
- aktiver Tenant und Lizenzstatus;
- Ablaufdatum;
- nicht widerrufene Aktivierung;
- bekannte Entitlements.

### `POST /api/v1/status`

Eingabe:

```json
{
  "licenseId": "lizenzkennung",
  "installationId": "installationskennung"
}
```

Die Antwort enthält Status, Entitlements, Ablaufdatum und Offline-Grenze.

## Admin-API

Die Admin-API verwendet eine HttpOnly-Session und CSRF-Token.

- `POST /admin/api/login`
- `POST /admin/api/logout`
- `GET /admin/api/me`
- `GET /admin/api/tenants`
- `POST /admin/api/tenants`
- `GET /admin/api/licenses`
- `POST /admin/api/licenses`
- `GET /admin/api/licenses/:id/artifact`
- `POST /admin/api/licenses/:id/revoke`
- `GET /admin/api/audit`

Mutierende Admin-Requests benötigen `X-CSRF-Token`. `Origin` muss dem Host oder der konfigurierten öffentlichen Adresse entsprechen.
