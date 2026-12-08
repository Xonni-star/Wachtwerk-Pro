# Wachtwerk-Pro Android-App

## Projekt

Das native Projekt liegt in `android/`:

- Kotlin
- AndroidX
- Material 3
- Room
- WorkManager
- OkHttp
- AndroidX Security für EncryptedSharedPreferences
- NFC Android API

Mindest-SDK: 26. Target-/Compile-SDK: 35.

## Hauptklassen

- `MainActivity.kt`: Login, TOTP, NFC-Intent und UI
- `auth/AuthSession.kt`: verschlüsselter Session-/CSRF-/Geratespeicher
- `nfc/NfcReader.kt`: Tag-ID aus NFC-Intent
- `nfc/SecureTagReader.kt`: HMAC-SHA256-Challengeproof
- `api/TimeTrackingApi.kt`: API-Aufrufe
- `offline/OfflineDatabase.kt`: Room-Datenbank
- `offline/SyncQueue.kt`: lokale Warteschlange
- `offline/SyncWorker.kt`: serverseitiger Sync

## Anmeldung

Die App verwendet dieselben Server-Endpunkte wie der Browser:

1. `POST /api/auth/login`
2. `POST /api/auth/totp/verify`
3. CSRF-Token speichern
4. Geräte-ID und Gerätesekret speichern

Bei nicht verfügbarem sicheren Speicher wird kein Klartext-Fallback verwendet.

## NFC-Verhalten

- Standard-Tag: lokale Operation kann offline gespeichert werden.
- Secure-Tag: Challenge muss online angefordert und einmalig verwendet werden.
- NFC-UID allein erzeugt keine sichere Serverfreigabe.
- Keine Buchung gilt vor einem Server-Receipt als bestaetigt.

## Offline-Sync

Room speichert Operation-ID, Payload, Status, Zeit und Fehlercode. Der Sync-Worker verwendet den Batch-Endpunkt und:

- loescht nur serverbestaetigte oder identische Duplicate-Receipts
- markiert fachliche Konflikte
- wiederholt nur HTTP-/Serverfehler

## Build

```sh
cd android
./gradlew assembleDebug
./gradlew testDebugUnitTest
```

Ausgabe: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Tatsächlicher Buildnachweis

- Debug-APK erfolgreich gebaut
- APK-Version `1.0.0`
- `versionCode=1`
- `minSdk=26`
- `targetSdk=35`
- Paket `com.wachtwerk.timetracking`
- Debug-APK durch APK-Schema v2 signiert
- Android-JVM-Test `TagIdentityTest` erfolgreich

## Reales Gerät

ADB zeigte ein angeschlossenes Samsung-Gerät `SM-S901B` mit Android 16. Das Paket `com.wachtwerk.timetracking` ist auf dem Gerät installiert und die App wurde gestartet. Der Prozess war nach dem Start erreichbar.

Dies ist ein ADB-/Installations-/Appstart-Nachweis. Keine NFC-Lese-, Challenge-, Serverbuchungs- oder Hardwareabnahme wurde ausgeführt.
