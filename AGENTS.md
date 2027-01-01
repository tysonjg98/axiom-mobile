# Axiom Mobile – Arbeitsregeln

## Start eines neuen Chats (Token sparen)

- **Als allererstes** (sowohl in der VM als auch lokal), bevor große Doku-Dateien wie `PROJECT_STATUS.md` oder `CHANGELOG.md` geöffnet werden: falls lokal vorhanden, `python3 tools/session_brief.py` ausführen (oder `HANDOFF.md` direkt lesen), um Stand, aktive Pfade und nächste Schritte kompakt zu übernehmen.
- Vor einem empfohlenen Chat-Wechsel (oder Abschluss eines Arbeitspakets) `HANDOFF.md` kurz aktualisieren, falls sie lokal existiert.

## Projektkontext

Axiom ist eine offlinefähige, mobile-first Lern-PWA für Mathematik. Lerninhalte werden extern erstellt und als JSON importiert; die App benötigt keine KI-API. Inhalte und Lernstand liegen derzeit lokal im Browser. Das Repository und der aktuelle Stand sind in [README.md](README.md) und [PROJECT_STATUS.md](PROJECT_STATUS.md) beschrieben; die RPG-Planung steht in [RPG_ROADMAP.md](RPG_ROADMAP.md). [ROADMAP.md](ROADMAP.md) ist nur noch ein historischer Planungsstand.

## Regeln für Änderungen

- Bestehende Lerninhalte und mathematische Aussagen nicht ohne belegbaren Grund ändern.
- Lernfortschritt nicht stillschweigend verwerfen. Reviews gleicher stabiler Fragen-IDs bleiben bei Ergänzung und Ersetzen erhalten. Reviews dürfen nur entfernt werden, wenn die Frage endgültig gelöscht und von keinem anderen Paket benötigt wird; dies in Oberfläche und Dokumentation erklären.
- Bestehende Pakete im Format `axiom-pack-v1` weiter importierbar halten. Schema- und Importänderungen zusammen dokumentieren.
- Die App bleibt ohne kostenpflichtige API und soll ohne Netzwerkzugriff nach dem ersten Laden funktionieren.
- Mobilgeräte, Safari/iOS, Tastaturbedienung und barrierearme Beschriftungen bei UI-Änderungen berücksichtigen.
- Keine externen Abhängigkeiten hinzufügen, wenn eine kleine native Lösung genügt.
- Such- und Importfunktionen als reine Funktionen halten, wo praktikabel, damit sie gezielt getestet werden können.
- Keine persönlichen Backups oder lokalen Browserdaten ins Repository aufnehmen.
- Die sichtbare Versionsnummer im App-Kopf bei einem Release aktualisieren und die Service-Worker-Cacheversion mitändern, damit installierte Apps das neue HTML neu laden.
- Für jede veröffentlichte App-Version einen Eintrag in [CHANGELOG.md](CHANGELOG.md) mit Datum und nutzerrelevanten Änderungen ergänzen.
- **Hinweis bei langen Chats:** Wenn eine Konversation sehr lang wird (viele Themenwechsel, umfangreiche Tool-Ausgaben oder spürbar voller Kontext), den Nutzer aktiv darauf hinweisen, dass ein neuer Chat (oder `/compact`) sinnvoll ist.

## Regeln für Pixel-Assets

- **Stil- und Qualitätsreferenz:** Bestehende Hero-Sprites (mit Schwert) in `assets/` sind der verbindliche Maßstab für Pixel-Auflösung, Proportionen, Outlines, Schattierung, Blickrichtung und Farbpalette. Keine groben Platzhalter verwenden.
- **Saubere Waffen-Trennung:** Bei Hero-Assets für andere Waffentypen (z. B. Axt, Bogen, Bumerang) darf immer nur die ausgerüstete Waffe sichtbar sein – niemals das Standardschwert zusätzlich einzeichnen.
- **Transparenz & Offline-Cache:** Neue Grafik-Assets immer mit transparentem Hintergrund speichern und in `sw.js` für den Offline-Modus mitcachen.
- **Begleiter-Pipeline (Phase 8, z. B. Astral-Katze):**
  - Als Quellen nur verlustfreie PNGs (`idle_sheet.png`, `walk_sheet.png`) und `evo4_shared_config.json` verwenden; **nicht** `cat-astral-evo4-start-frame.jpg` (verlustbehaftetes JPEG).
  - Vorschau-GIFs strikt als GIF89a im 10-ms-Raster (Frame-Dauern ganzzahlige Vielfache von 10 ms).
  - Jede Animation erhält ein `meta.json` im kanonischen Schema (siehe `Axiom Astral Cat Assets/_index/00_INDEX.md`).
  - Variante B: emissive Effekte (Strahlen, Glühen) als getrennter FX-Layer neben dem Körper-Sheet.
  - Ein Asset gilt erst als `FROZEN`, wenn es im Drive abgelegt ist und jede Datei ein `.sha256`-Sidecar besitzt.
- **Pflicht-Review vor Einbindung:** Jedes neu generierte Asset vor der Integration mit `read_file` visuell gegen das Referenz-Sprite prüfen (Stilbruch, doppelte Waffen oder abgeschnittene Ränder direkt korrigieren). Bei größeren Asset-Serien zuerst ein Probe-Asset erstellen und abstimmen.

## Arbeitsweise in der VM

- Änderungen laufen in der VM jeweils auf einem eigenen Branch (z. B. `feat/…`, `fix/…`, `docs/…`, `chore/…`) mit Tests und werden per Merge bzw. Pull Request nach `main` übernommen; keine direkten Commits auf `main`.
- Ein lokaler Google-Drive-Mount ist nicht nötig und wird in der VM nicht angenommen. Der Drive-Snapshot wird extern von einem Windows-Mirror nach dem Merge auf `main` gezogen; Sync-Skripte (`_tools/`, `*.ps1`) und Drive-Pfade gehören nicht ins Repository.
- Die `.gitignore` schließt Build-Ausgaben, Secrets, lokale Backups und temporäre Entwürfe aus; keine Secrets oder Backups committen.

## Tests und Änderungen

Es gibt keine externen Testabhängigkeiten. Alle Tests laufen mit `node --test tests/*.test.cjs`. Vor dem PR zusätzlich JavaScript-Syntax und JSON-Dateien validieren. Bei UI- oder PWA-Änderungen Einschränkungen echter iOS-/Safari- und Offline-Tests im PR benennen.

