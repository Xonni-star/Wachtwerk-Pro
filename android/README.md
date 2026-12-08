# Wachtwerk Android – Zeiterfassung

## Modul

Dieses Android-Projekt ist die native NFC-/Offline-Clientimplementierung für Wachtwerk-Pro.

Es enthält:

- TOTP-Anmeldung über dieselben Server-Sessions und CSRF-Werte
- NFC-Tech-Erkennung und Tag-UID-Auswertung
- Standard- und sichere NFC-Tag-Pfade
- einmalige sichere Challenge mit HMAC-SHA256
- Room-basierte Offline-Warteschlange
- WorkManager-Sync
- Operation-ID und serverseitige Receipt-Auswertung

## Voraussetzungen

- Android Studio oder Android SDK
- Android SDK 35
- Mindest-SDK 26
- JDK 17
- ein Server mit aktiviertem Lizenzentitlement `time_tracking`
- ein registriertes Gerät und ein registrierter Tag

Die Android-Projektkonfiguration verwendet Gradle Plugin 8.7.3 und Kotlin 2.1.0. Die Gradle-Version wird vor dem ersten Build durch den lokalen Android-Entwicklungsprozess festgelegt.

## Reproduzierbarer Build

Mit einem konfigurierten Android-SDK und JDK 17:

```sh
cd android
./gradlew assembleDebug
./gradlew testDebugUnitTest
```

Das erzeugte Debug-APK liegt nach einem erfolgreichen Build unter `android/app/build/outputs/apk/debug/app-debug.apk`.

Im Ausführungsnachweis wurde das Debug-APK erfolgreich gebaut und `TagIdentityTest` als Android-JVM-Unittest erfolgreich ausgeführt.

## Konfiguration

In der App werden folgende Werte eingegeben:

- Server-URL mit HTTPS
- Login-E-Mail
- Passwort
- TOTP-Code
- Geräte-ID
- einmaliges Gerätesekret

Das Gerätesekret wird nicht in der Quelltextdatei oder in Screenshots gespeichert. Die Android-App verwendet EncryptedSharedPreferences auf Basis eines Android-MasterKeys. Bei Nichtverfügbarkeit des verschlüsselten Speichers verweigert die App den lokalen Auth-/Gerätespeicherzugriff; es gibt keinen Klartext-Fallback.

## NFC-Test

`NfcHardwareInstrumentationTest` prüft, ob ein echtes NFC-fähiges Testgerät eine aktive Antenne meldet. Ohne echtes Gerät wird der Test übersprungen. Der Test simuliert keinen NFC-Erfolg.

Für reale Abnahme sind erforderlich:

- reales Android-Gerät
- reales Standard-NFC-Tag
- reales sicheres NFC-Tag
- tatsächlicher Geräte- und Tagregistrierungsprozess
- Netzwerkverlust und späterer Sync
- Replay-/Doppelbuchungstest
- Session-/Lizenzablauf

## Abgrenzung

Android-Emulatoren können NFC-UI und Intent-Verarbeitung nicht als reale NFC-Abnahme darstellen. Das Modul dokumentiert diese Grenze; erst ein Android-Gerät mit echter Antenne liefert einen Hardware-Nachweis.
