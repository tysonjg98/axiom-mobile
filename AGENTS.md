# Axiom Mobile – Arbeitsregeln

## Projektkontext

Axiom ist eine offlinefähige, mobile-first Lern-PWA für Mathematik. Lerninhalte werden extern erstellt und als JSON importiert; die App benötigt keine KI-API. Inhalte und Lernstand liegen derzeit lokal im Browser. Das Repository und der aktuelle Stand sind in [README.md](README.md) und [ROADMAP.md](ROADMAP.md) beschrieben.

## Regeln für Änderungen

- Bestehende Lerninhalte und mathematische Aussagen nicht ohne belegbaren Grund ändern.
- Lernfortschritt nicht stillschweigend verwerfen. Ein geänderter Frageninhalt mit derselben ID löscht aktuell absichtlich den zugehörigen Review-Datensatz; diese Verhaltensänderung muss vorab in Oberfläche und Dokumentation sichtbar sein.
- Bestehende Pakete im Format `axiom-pack-v1` weiter importierbar halten. Schema- und Importänderungen zusammen dokumentieren.
- Die App bleibt ohne kostenpflichtige API und soll ohne Netzwerkzugriff nach dem ersten Laden funktionieren.
- Mobilgeräte, Safari/iOS, Tastaturbedienung und barrierearme Beschriftungen bei UI-Änderungen berücksichtigen.
- Keine externen Abhängigkeiten hinzufügen, wenn eine kleine native Lösung genügt.
- Such- und Importfunktionen als reine Funktionen halten, wo praktikabel, damit sie gezielt getestet werden können.
- Keine persönlichen Backups oder lokalen Browserdaten ins Repository aufnehmen.
- Die sichtbare Versionsnummer im App-Kopf bei einem Release aktualisieren und die Service-Worker-Cacheversion mitändern, damit installierte Apps das neue HTML neu laden.

## Tests und Änderungen

Es gibt derzeit keinen deklarierten Test-Runner. Vor dem PR mindestens JavaScript-Syntax und JSON-Dateien validieren. Neue Logik gezielt mit reproduzierbaren Fällen prüfen; bei UI- oder PWA-Änderungen Einschränkungen echter iOS-/Safari- und Offline-Tests im PR benennen.

