# Lizenzierungs-Implementierungsplan

## Ziel

Dieser Plan beschreibt die inkrementelle Umsetzung eines separat deploybaren Lizenzservers für Wachtwerk-Pro. Er beginnt mit einer verifizierten Bestandsbasis und führt keine Lizenzlogik in den aktuellen Monolith ein, bevor Datenmodell, Kryptografie, API, Offline-Policy und Abnahmekriterien feststehen.

Die Istbasis ist in `docs/LICENSING_ARCHITECTURE_BASELINE.md` dokumentiert. Die Implementierung nutzt keine gemeinsamen Datenbestände mit Wachtwerk-Pro und übernimmt keine Platzhalter-, Test- oder Schlüsselwerte aus Produktivkonfigurationen.

## Leitentscheidungen

1. Der Lizenzserver ist eine eigene Laufzeit, Datenbank und Deployment-Einheit.
2. Wachtwerk-Pro prüft signierte Lizenzartefakte und Entitlements ausschließlich serverseitig.
3. Signier-/Verifikationsschlüssel werden getrennt verwaltet: private Schlüssel nur beim Lizenzserver, öffentliche Schlüssel oder KID-Referenzen nur bei Wachtwerk-Pro.
4. Bestehende Rollen und Objektbereiche bleiben unabhängig von Lizenzentitlements.
5. Offline-Fähigkeit wird als begrenzte, signaturgeprüfte Gnadenfrist konfiguriert; kein dauerhafter Fail-Open-Zustand.
6. Jede Lizenzänderung erzeugt ein unveränderliches Audit-Ereignis.
7. Datenmigrationen erhalten Versionsstatus und kontrollierte Up-/Rollback-Prozeduren.

## Empfohlene Struktur des Lizenzservers

Der Lizenzserver soll als eigenes Node-22-System mit Express und PostgreSQL aufgebaut werden:

```text
licensing-server/
  package.json
  package-lock.json
  Dockerfile
  docker-compose.yml
  docker-compose.prod.yml
  .env.example
  Caddyfile
  migrations/
    0001_initial.sql
    0002_license_activation.sql
  src/
    app.js
    config.js
    crypto/
      license-signing.js
      key-store.js
    db/
      pool.js
      migrate.js
      audit.js
    middleware/
      auth.js
      csrf.js
      rate-limit.js
      request-id.js
    licensing/
      activate.js
      verify.js
      revoke.js
      entitlements.js
    routes/
      public.js
      activation.js
      admin.js
      health.js
    services/
      license-service.js
      tenant-service.js
      audit-service.js
  test/
    crypto.test.js
    licensing.test.js
    api.test.js
    migration.test.js
  scripts/
    backup.sh
    restore.sh
    rotate-signing-key.sh
  docs/
    API.md
    OPERATIONS.md
    KEY_ROTATION.md
    OFFLINE_POLICY.md
```

Diese Struktur trennt Kryptografie, Datenzugriff, Service-Logik, HTTP-Routing und Betrieb. Sie ist von `server/index.js` zu kopieren oder dorthin einzubetten; keine Lizenzlogik darf in `server/state.js` als implizites Objekt-/Mitarbeiterrecht landen.

## Datenmodell

Die Lizenzserverdatenbank soll mindestens folgende Tabellen enthalten:

| Tabelle | Zweck | Kernfelder |
|---|---|---|
| `tenants` | Lizenzinhaber und Mandantenkennung | ID, Status, Zeitstempel |
| `licenses` | Ausgestellte Produktlizenz | Tenant-ID, Produkt, Edition, Status, Ausstellungszeit, Ablaufzeit |
| `license_entitlements` | Einzelne freigeschaltete Funktionen | Lizenz-ID, Feature-Scope, Wert/Limit, Gültigkeitszeit |
| `license_activations` | Aktivierungen je Installation | Lizenz-ID, Installations-ID, Status, Aktivierungs-/Widerrufszeit |
| `license_signing_keys` | Signatur-Key-Metadaten | KID, Algorithmus, öffentlicher Schlüssel oder Key-Referenz, Status, Gültigkeit |
| `license_revoke_events` | Widerrufe und Sperrzustände | Lizenz-/Aktivierungs-ID, Grundklasse, Zeit, Autor |
| `license_events` | Technische Lizenzereignisse | Typ, Objekt-ID, Request-ID, Ergebnis, Zeit |
| `license_audit_log` | Veränderungsnachweis | Actor, Aktion, Objekt, Vor-/Nachzustand, Zeit |
| `license_import_batches` | Kontrollierte Bestandsmigration | Quelle, Status, Anzahl, Start-/Endzeit |
| `license_import_rows` | Einzelzeilen einer Migration | Batch-ID, Validierungsstatus, Ziel-ID, Fehlercode |

Technische Felder sollten Kennungen, Status, Zeitwerte und relationale Fremdschlüssel verwenden. Signaturpayload und Auditdetails können JSONB enthalten, wenn das Schema klar versioniert und keine Schlüssel oder Geheimnisse darin abgelegt werden.

Keine Änderungen an Wachtwerk-Fachtabellen sind für die Datenmodellphase des Lizenzservers erforderlich.

## Inkrementelle Implementierungsphasen

### Phase 1: Lizenzserver-Basis

Ziel: eigener Start-, Health-, Konfigurations- und Datenbankpfad.

Konkrete Dateien:

- `licensing-server/package.json`
- `licensing-server/src/app.js`
- `licensing-server/src/config.js`
- `licensing-server/src/db/pool.js`
- `licensing-server/src/db/migrate.js`
- `licensing-server/src/routes/health.js`
- `licensing-server/Dockerfile`
- `licensing-server/docker-compose.yml`
- `licensing-server/.env.example`

Abhängigkeiten: PostgreSQL-Treiber, Express und ein Migrationstool nach Auswahl. Keine Abhängigkeit auf `Wachtwerk-Pro/server`.

Vor diesem Schritt anzuhängende Tabellen: für den Lizenzserver keine produktiven Wachtwerk-Tabellen ändern; neue Basisdatenbank mit `tenants` und Migrationmetadaten initialisieren.

Akzeptanz: Healthcheck antwortet nur bei erreichbarer Datenbank mit erfolgreichem Zustand; keine Geheimnisse oder Standardzugänge in Dateien.

### Phase 2: Datenmodell und Migrationen

Ziel: versioniertes Lizenzdatenmodell.

Konkrete Dateien:

- `licensing-server/migrations/0001_initial.sql`
- `licensing-server/migrations/0002_activation.sql`
- `licensing-server/src/db/migrate.js`
- `licensing-server/test/migration.test.js`

Vor diesem Schritt anzuhängende Tabellen: `tenants`, `licenses`, `license_entitlements`, `license_activations`, `license_signing_keys`, `license_revoke_events`, `license_events`, `license_audit_log`, `license_import_batches`, `license_import_rows`.

Akzeptanz: Migration lässt sich wiederholt ausführen, in Vorwärtsrichtung auf einer leeren Datenbank aufbauen und in der Testumgebung kontrolliert zurücksetzen. Pro Migration müssen Abhängigkeiten und Zielversion dokumentiert sein.

### Phase 3: Kryptografie und Schlüsselverwaltung

Ziel: signierte Lizenzartefakte und Widerrufsprüfung.

Konkrete Dateien:

- `licensing-server/src/crypto/license-signing.js`
- `licensing-server/src/crypto/key-store.js`
- `licensing-server/src/licensing/revoke.js`
- `licensing-server/scripts/rotate-signing-key.sh`
- `licensing-server/docs/KEY_ROTATION.md`
- `licensing-server/test/crypto.test.js`

Vor diesem Schritt anzuhängende Tabellen: `license_signing_keys`, `license_revoke_events`, `license_audit_log`.

Empfohlenes kryptografisches Modell:

- signierte Payloadstruktur mit Lizenz-ID, Tenant-ID, Produkt, Edition, Entitlements, Aktivierungs-/Installationsbindung, Ausstellungszeit, Ablaufzeit und Key-ID;
- Standardisiertes Signaturverfahren wie Ed25519 nach Betriebsfreigabe;
- Payload und Signatur bleiben lesbar und durch einen öffentlichen Schlüssel verifizierbar;
- nur KID und öffentliche Schlüssel werden in Wachtwerk-Pro referenziert;
- private Signaturschlüssel werden außerhalb des Git-/Container- und Logpfads verwahrt.

Akzeptanz: manipulierte Payloads, falsche Signaturen, abgelaufene Lizenzen, unbekannte KIDs und doppelte Replay-Daten werden abgewiesen.

### Phase 4: Lizenzserver-API

Ziel: getrennte öffentliche Aktivierungs- und geschützte Verwaltungsfunktionen.

Konkrete Dateien:

- `licensing-server/src/routes/public.js`
- `licensing-server/src/routes/activation.js`
- `licensing-server/src/routes/admin.js`
- `licensing-server/src/middleware/auth.js`
- `licensing-server/src/middleware/rate-limit.js`
- `licensing-server/src/middleware/request-id.js`
- `licensing-server/src/services/license-service.js`
- `licensing-server/src/services/audit-service.js`
- `licensing-server/docs/API.md`

Mindestfunktionen:

- Lizenzmetadaten bzw. öffentliche Schlüssel bereitstellen;
- Aktivierung idempotent verarbeiten;
- Status einer Aktivierung/Lizenz abfragen;
- Widerruf auslösen;
- Lizenz-/Entitlementartefakt ausstellen;
- Lizenzereignisse und Audit logisch abfragen.

Vor diesem Schritt anzuhängende Tabellen: `license_activations`, `license_revoke_events`, `license_events`, `license_audit_log`. Bei separater Identität können API-Actors oder Sessiontabellen hinzukommen; sie werden nicht in `Wachtwerk-Pro` wiederverwendet.

Akzeptanz: Aktivierung ist idempotent, unverifizierte Requests erhalten nur allgemeine Fehlercodes, widerrufene bzw. abgelaufene Lizenzen erhalten deterministische Zustände.

### Phase 5: Wachtwerk-Pro-Integration

Ziel: lokale Signaturprüfung und Entitlementprüfung serverseitig.

Konkrete Dateien:

- `server/licensing/license-store.js`
- `server/licensing/license-verifier.js`
- `server/licensing/license-policy.js`
- `server/licensing/license-audit.js`
- Ergänzungen in `server/index.js`
- Ergänzungen in `public/main-app.js`
- Ergänzungen in `server/views/app.html`
- `db/schema.sql` nur für additive, dokumentierte lokale Lizenzstatus-/Installationsdaten
- `docker-compose.yml`, `docker-compose.prod.yml`, `.env.production.example`

Integrationsregeln:

- Wachtwerk startet mit einem eigenen License-Verifier-Modul und lädt nur öffentliches Schlüsselmaterial bzw. KID-Konfiguration.
- Lizenzstatus und Entitlements werden beim Server-Bootstrap berechnet und `/api/bootstrap` serverseitig ergänzt.
- Mutierende Feature-Routen prüfen Entitlements zusätzlich zur bestehenden Rollenprüfung.
- Die Browser-Oberfläche blendet nur UI-Elemente aus; sie ist keine Berechtigungsgrenze.
- Keine Lizenzdaten oder Aktivierungsidentifikatoren werden an den Lizenzserver zurückgesendet, außer zu einer ausdrücklich erlaubten Aktivierungs-/Statusprüfung.
- Keine Mandanten-, Mitarbeiter- oder Objektstammdaten werden zur Lizenzprüfung übertragen.

Vor diesem Schritt anzuhängende Tabellen in Wachtwerk-Pro:

- optional `license_installations` für Installation-ID und letzte Aktivierungsreferenz;
- optional `license_verifications` für Zeitpunkt, Ergebniscode, Ablauf- und KID-Status;
- optional `license_state_history` für nachvollziehbare Übergänge.

Bestehende `users`, `sessions`, `sites`, `employees`, `requests`, `shifts` oder `settings` werden nicht für Lizenzstatus missbraucht.

Akzeptanz: ein manipulierter oder abgelaufener Lizenzartefakt führt zur freigegebenen Betriebspolicy; Rollen-/Objektberechtigungen bleiben unverändert.

### Phase 6: Deployment und Betrieb

Ziel: separater produktionsreifer Lizenzserver.

Konkrete Dateien:

- `licensing-server/Dockerfile`
- `licensing-server/docker-compose.yml`
- `licensing-server/docker-compose.prod.yml`
- `licensing-server/Caddyfile`
- `licensing-server/scripts/backup.sh`
- `licensing-server/scripts/restore.sh`
- `licensing-server/docs/OPERATIONS.md`
- Ergänzungen in der Wachtwerk-Produktionsdokumentation

Deploymentanforderungen:

- eigene PostgreSQL-Datenbank und eigenständiges internes Netzwerk;
- kein direkter Hostzugriff auf Lizenzserverdatenbank;
- TLS, Security-Headers und getrennte Rate-Limiter;
- Read-only-Anwendungslaufzeit, unprivilegierter Nutzer und begrenzte Containerrechte;
- getrennte Backups für Lizenzdaten und Signaturschlüssel;
- dokumentierte öffentliche Schlüssel-/KID-Update- und Key-Rollback-Prozedur.

Vor diesem Schritt anzuhängende Tabellen: keine neuen Wachtwerk-Tabellen; nur operative Migration-/Deploymentmetadaten in der Lizenzdatenbank.

Akzeptanz: Lizenzserver und Wachtwerk lassen sich unabhängig starten, stoppen, aktualisieren und wiederherstellen.

### Phase 7: Testausbau

Ziel: kryptografische, fachliche, API-, Datenbank- und Offline-Abdeckung.

Konkrete Dateien:

- `licensing-server/test/crypto.test.js`
- `licensing-server/test/licensing.test.js`
- `licensing-server/test/api.test.js`
- `licensing-server/test/migration.test.js`
- `test/licensing.test.js` in Wachtwerk-Pro
- `test/licensing-integration.test.js` in Wachtwerk-Pro
- Ergänzungen in `package.json` und CI-Konfiguration

Erforderliche Tests ohne erfundene Testwerte:

- gültige Signatur wird akzeptiert;
- manipulierte Payloaddaten werden abgewiesen;
- Ablauf- und Widerrufsfälle werden deterministisch behandelt;
- unbekannter oder inaktiver KID wird abgewiesen;
- Aktivierungs-ID und Lizenz-ID sind gegen Replay abgesichert;
- Entitlements werden unabhängig von Wachtwerk-Rollen geprüft;
- Mitarbeiter-/Objekt-Scope bleibt bei Lizenzprüffehlern unverändert;
- Migrationen bestehen auf einer frischen Testdatenbank;
- Backup-/Restore-Test wird mit isomorphem Lizenz-/Auditinhalt durchgeführt;
- öffentliche Schlüssel- und KID-Rotation werden in Vorwärts- und Rollbackrichtung geprüft.

Vor diesem Schritt anzuhängende Tabellen: keine Produktivänderung; ausschließlich temporäre Testdatenbanken und isolierte Test-Schemas.

Akzeptanz: alle relevanten negativen und positiven Fälle laufen reproduzierbar in der CI/Testumgebung.

### Phase 8: Bestandsmigration

Ziel: kontrollierte Übernahme bestehender Lizenz-/Kundendaten.

Konkrete Dateien:

- `licensing-server/src/services/import-service.js`
- `licensing-server/src/routes/admin.js`
- `licensing-server/test/import.test.js`
- `licensing-server/docs/MIGRATION.md`

Vor jedem Import anzuhängende Tabellen: `license_import_batches`, `license_import_rows`, Zieltabellen `tenants`, `licenses`, `license_entitlements`, `license_activations`.

Vorgehen:

1. bestätigte Quelldatenquelle und -bereinigung festlegen;
2. Dry-Run und Schema-/Duplikat-/Referenzprüfung;
3. Import in isolierter Stagingdatenbank;
4. manuelle Freigabe der kontrollierten Batch-ID;
5. Batcheintrag, Zielzeilen und Auditabschluss;
6. Abgleich von Soll/Import/Abweichungen;
7. dokumentierter Sperr- oder Rollbackpfad für fehlerhafte Zeilen.

Akzeptanz: keine stillen Duplikate, keine unbestätigten Lizenzzuordnungen und keine ungeprüften Statuswerte.

### Phase 9: Dokumentation und Abnahme

Ziel: Betriebs- und Übergabefähigkeit.

Konkrete Dateien:

- `licensing-server/docs/API.md`
- `licensing-server/docs/OPERATIONS.md`
- `licensing-server/docs/KEY_ROTATION.md`
- `licensing-server/docs/OFFLINE_POLICY.md`
- `licensing-server/docs/MIGRATION.md`
- `licensing-server/docs/INCIDENT_RESPONSE.md`
- Ergänzungen in `README.md` und `docs/PRODUCTION.md`

Vor diesem Schritt anzuhängende Tabellen: keine neuen Tabellen außer dokumentierten `license_*`-/Importtabellen.

Akzeptanz: API, Betrieb, Recovery, Schlüsselrotation, Offline-Policy und Incident-Prozess sind intern nachvollziehbar und ohne ungeprüfte Annahmen ausführbar.

## Konkrete Abhängigkeiten

Gemeinsame Laufzeitanforderungen:

- Node 22;
- Express 5;
- PostgreSQL;
- ein Migrationstool mit Version-/Checksum-Unterstützung;
- standardisierte HTTP-Ratenbegrenzung;
- strukturierte Logs mit Request-ID;
- Kryptografie über die Node-Standardbibliothek oder eine freigegeben kryptografisch geprüfte Bibliothek;
- Docker Compose für lokale und Produktionsdeployment.

Wachtwerk-Pro behält die bestehenden Abhängigkeiten `express`, `express-rate-limit`, `helmet`, `pg`, `nodemailer`, `pdfkit` und `qrcode` laut `package.json:10-17`. Vor Implementierung sind neue Abhängigkeiten nur für echte Lizenzserver- oder Migrationserfordernisse aufzunehmen und auf bekannte, freigegebene Versionen zu pinnen.

## Sicherheits-Policy

- Private Signatur-/Root-Schlüssel verlassen die Lizenzserver-Umgebung nie.
- Public-/Private-Key-Rollen werden strikt getrennt; keine Test-, Demo- oder Entwicklungskeys in Produktivdateien.
- Alle Management-/Widerrufsaktionen benötigen getrennte Authentifizierung, CSRF, Originprüfung und Ratenbegrenzung.
- Aktivierung und Statusprüfung erhalten eigene, unterschiedliche Rate-Limits.
- Auditdaten erfassen Actor, Aktion, Betroffenen-ID, Zeit, Request-ID, Ergebnis und Key-ID, aber keine Passwörter oder Schlüsselmaterial.
- Fehlermeldungen nennen keine internen Tabellen, Key-Werte oder Tenant-/Lizenzdaten.
- Signierte Payloads enthalten keine passwortähnlichen Geheimnisse oder personenbezogenen Wachtwerk-Stammdaten.
- Der Lizenzserver erhält keine Wachtwerk-Objekt-, Mitarbeiter- oder Schichtdaten.
- Secrets werden nur über eine dokumentierte Secret-Quelle oder Environment-Konfiguration geladen.
- Schlüsselrotation, Backupverschlüsselung und ein Wiederherstellungstest sind vor Produktionsfreigabe erforderlich.

## Offline-Policy

Die Offline-Policy muss vor der Implementierung ausdrücklich freigegeben werden:

- Eine Lizenz wird lokal durch den öffentlichen Schlüssel geprüft.
- Lizenzablauf und Entitlements werden als signierte Zeit-/Featuredaten ausgewertet.
- Die Gnadenzeit ist begrenzt und wird in der Lizenz-/Betriebskonfiguration festgelegt, nicht implizit durch einen stillen Build-Fallback.
- Widerrufe werden beim nächsten erfolgreichen Lizenzkontakt übernommen und innerhalb des freigegebenen Synchronisationsfensters wirksam.
- Nach Ablauf der Offline-Gnadenfrist greift die beschlossene Fail-Closed-Regel für lizenzpflichtige Funktionen.
- Nicht lizenzpflichtige Rollen-/Objekt-/Sicherheitsfunktionen werden durch einen Lizenzserverausfall nicht still verändert.
- Abweichende Systemuhren werden dokumentiert begrenzt und als Sicherheitsproblem behandelt.
- Kein Offline-Modus darf allein im Browser oder durch manipulierbare Locale-/LocalStorage-Daten freigeschaltet werden.

## Abnahmekatalog

1. Lizenzserver besitzt eigene Datenbank, eigenen Prozess, eigenes Netz und eigene Deployment-Konfiguration.
2. Keine Wachtwerk-Mandanten-, Mitarbeiter-, Objekt- oder Schichtdaten verlassen die Wachtwerk-Instanz zur Lizenzprüfung.
3. Signaturprüfung, Ablauf, Entitlements, KID und Widerruf liefern deterministische, serverseitig geprüfte Zustände.
4. Manipulierte, abgelaufene, unbekannte oder widerrufene Lizenzartefakte werden abgewiesen.
5. Aktivierung ist replay-sicher und mehrfaches Wiederholen erzeugt keinen zusätzlichen Aktivierungszustand.
6. Alle Admin-, Aktivierungs- und Widerrufaktionen benötigen Authentifizierung bzw. für Kundenaktivierung eine freigegebene Servicefreigabe und eigene Ratenbegrenzung.
7. CSRF- und Originprüfung funktionieren für mutierende Wachtwerk- und Lizenzserverrouten.
8. Wachtwerk-Rollen und Objektbereiche bleiben von Lizenzentitlements getrennt und bestehen auch bei Lizenzserver-Ausfällen nach der freigegebenen Policy.
9. Das Offline-Verhalten ist dokumentiert, begrenzt und durch lokale Signaturprüfung abgesichert.
10. Schlüsselrotation kann mit Vorwärts- und Rückwärtsakzeptanz in einer Testumgebung verifiziert werden.
11. Lizenzservermigrationen sind versionsgeführt, wiederholbar und kontrolliert zurücksetzbar.
12. Import, Dry-Run, Abweichungsprüfung und Rollback werden in einer Testumgebung reproduziert.
13. Backup und Restore werden für Lizenz-, Aktivierungs-, Widerrufs- und Auditdaten auf einer isolierten Testinstanz getestet.
14. Strukturierte Logs enthalten keine Passwörter, private Schlüssel, vollständigen Lizenzpayload oder Session-SIDs.
15. Keine Platzhalter, echten Zugangsdaten oder erfundenen Testwerte stehen in Repository- oder Produktionskonfiguration.
16. Bestehende Wachtwerk-Tests bleiben grün, und neue Lizenztests decken positive sowie negative Fälle ab.
