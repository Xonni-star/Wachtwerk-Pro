# Ed25519 Schlüsselrotation

## Aktuelles Modell

Jedes signierte Lizenzartefakt enthält einen KID. Der Lizenzserver hält den privaten Schlüssel nur in der Laufzeitkonfiguration. Der öffentliche PEM-Schlüssel wird aus dem privaten Schlüssel abgeleitet und in `license_signing_keys` gespeichert.

## Neue Key-ID ausstellen

1. Mit `npm run generate-keypair` ein neues Ed25519-Keypaar erzeugen.
2. Den privaten Schlüssel als neues Secret bereitstellen.
3. Eine neue `LICENSE_SIGNING_KEY_ID` verwenden.
4. Lizenzserver neu starten.
5. Migration-/Startbootstrap legt den neuen öffentlichen Schlüssel mit aktivem Status an.
6. Neue Signaturen verwenden die neue Key-ID.
7. Alte Key-ID bis zum Ablauf aller alten Artefakte in der Datenbank behalten.

## Rollback

Beim Rollback wird nicht der private Schlüssel in die Datenbank zurückgeschrieben. Die frühere Environment-/Secret-Konfiguration wird mit früherem KID und privatem Schlüssel bereitgestellt. Alte öffentliche Schlüssel bleiben in `license_signing_keys` verfügbar.

## Widerruf eines Signing-Keys

Ein kompromittierter KID wird in `license_signing_keys.status='zurueckgezogen'` und `retired_at=now()` gesetzt. Der Public-Key-Endpunkt darf diesen KID nicht ausgeben. Alle von diesem Schlüssel signierten Artefakte werden separat behandelt und nicht als gültig akzeptiert.
