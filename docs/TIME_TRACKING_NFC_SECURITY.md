# Wachtwerk-Pro NFC-Sicherheit

## Sicherheitsklassen

| Klasse | Eigenschaften | Einsatz |
|---|---|---|
| Standard | UID/ID lesbar, kopierbar | Kennzeichnung; keine Replay-Sicherheit |
| Sicher | Challenge, einmaliger Verbrauch, Geräte-/Tagprüfung | vorgesehener stärkerer Nachweis |

## Servermaßnahmen

- Gerätefreischaltung mit validem Gerätesekret
- Tagstatus und Typprüfung
- Tag-Objekt-/Geräteübereinstimmung
- optional persönliche Tagbindung
- einmalige Challenge mit Ablauf
- einmaliger Challengeverbrauch
- sichere Proofvergleichung
- Operation-ID und Payload-Fingerprint
- serverautoritative Zustandsfolge
- Dienstplan-/Mitarbeiterprüfung

## Standard-Tag-Risiko

Eine kopierte UID kann denselben Buchungsintent auslösen. Der Server kann einen Standard-Tag nicht kryptografisch authentifizieren. Deshalb müssen Standard-Tags als schwächeres Kennzeichen behandelt werden.

## Sichere-Tag-Grenze

Die Implementierung enthält einen generischen Challenge-/Proof-Ablauf. Keine konkrete sichere Chipfamilie, kein Produktionsschlüsselmodell und kein Secure-Element-Zertifikat sind abschließend festgelegt.

## Nicht behauptete Nachweise

Nicht nachgewiesen sind reale RFID-/NFC-Emission, physische Tagkopierbarkeit, Secure-Element-Antwort, Anti-Replay auf Chip-Ebene oder Kollisionen unter realer Hardwarelast.
