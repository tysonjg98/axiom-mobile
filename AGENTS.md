# Axiom Mobile – Arbeitsregeln

## Start eines neuen Chats (Token sparen)

- **Als Erstes** (VM und lokal): `python3 scripts/session_brief.py` ausführen (zeigt Branch, Version, SW-Cache, Dateigrößen-Warnungen und `HANDOFF.md` kompakt an), **bevor** große Doku-Dateien wie `PROJECT_STATUS.md` oder `CHANGELOG.md` geöffnet werden.
- Vor Abschluss eines Arbeitspakets oder vor einem Chat-Wechsel [HANDOFF.md](HANDOFF.md) kurz aktualisieren (max. ~45 Zeilen).
- Hinweis: Falls lokal eigene ungetrackte Dateien in `tools/` liegen, bleiben sie durch `.gitignore` unberührt; maßgebliche Repo-Skripte liegen unter `scripts/`.

## On-Demand-Kontext (nur bei Bedarf lesen)

| Thema | Datei / Befehl |
| --- | --- |
| Kompaktes Briefing & Stand | `python3 scripts/session_brief.py` bzw. [HANDOFF.md](HANDOFF.md) |
| Pixel-Assets, Hero-Sprites, Phase-8-Begleiter | [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md) (+ Skill `axiom-attack-registry` bei Attacken) |
| Architektur, Modulübersicht, Testliste | [PROJECT_STATUS.md](PROJECT_STATUS.md) |
| RPG-Planung (Phasen 2–8) | [RPG_ROADMAP.md](RPG_ROADMAP.md) ([ROADMAP.md](ROADMAP.md) ist archiviert, Stand `1.2.0`) |
| Paket-/Story-Format & Importregeln | [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md) |
| Supabase / Cloud-Sync | [CLOUD_SYNC_SETUP.md](CLOUD_SYNC_SETUP.md) |
| Historische Release-Notizen | [CHANGELOG.md](CHANGELOG.md) (nur gezielt durchsuchen, ~83 KB) |

## Projektkontext

Axiom ist eine offlinefähige, mobile-first Lern-PWA für Mathematik. Lerninhalte werden extern erstellt und als JSON importiert; die App benötigt keine KI-API. Inhalte und Lernstand liegen primär lokal im Browser (optionaler Offline-First-Cloud-Sync über Supabase, siehe [CLOUD_SYNC_SETUP.md](CLOUD_SYNC_SETUP.md)).

## Regeln für Änderungen

- Bestehende Lerninhalte und mathematische Aussagen nicht ohne belegbaren Grund ändern.
- Lernfortschritt nicht stillschweigend verwerfen. Reviews gleicher stabiler Fragen-IDs bleiben bei Ergänzung und Ersetzen erhalten. Reviews dürfen nur entfernt werden, wenn die Frage endgültig gelöscht und von keinem anderen Paket benötigt wird; dies in Oberfläche und Dokumentation erklären.
- Bestehende Pakete im Format `axiom-pack-v1` weiter importierbar halten. Schema- und Importänderungen zusammen dokumentieren.
- Die App bleibt ohne kostenpflichtige API und funktioniert nach dem ersten Laden ohne Netzwerkzugriff.
- Mobilgeräte, Safari/iOS, Tastaturbedienung und barrierearme Beschriftungen bei UI-Änderungen berücksichtigen.
- Keine externen Abhängigkeiten hinzufügen, wenn eine kleine native Lösung genügt.
- Such- und Importfunktionen als reine Funktionen halten, wo praktikabel, damit sie gezielt getestet werden können.
- Große/verdichtete Dateien (`index.html`, `game/pixel-renderer.js`, `game/cloud-sync.js`, `game/hero-sprites.js`) gezielt per `rg` und Zeilenbereich lesen statt komplett laden. Neue Logik bevorzugt in fokussierte Module unter `game/` auslagern.
- `sw.js`: `ASSETS` bleibt im Format ein Eintrag pro Zeile (`const ASSETS=[` ohne Leerzeichen um `=`, damit alle Tests greifen).
- Keine persönlichen Backups, Secrets oder lokalen Browserdaten ins Repository aufnehmen.
- **Bei App-Releases:** Versionsnummer in `index.html` (`header-version` und `APP_VERSION`) und `README.md` aktualisieren, SW-Cacheversion in `sw.js` erhöhen, Eintrag in [CHANGELOG.md](CHANGELOG.md) und Status in [PROJECT_STATUS.md](PROJECT_STATUS.md) / [HANDOFF.md](HANDOFF.md) nachziehen. Bei reinen Doku-/Tooling-/CI-Änderungen ohne App-Code bleiben App-Version und SW-Cache unverändert.
- **Pixel-Assets / Begleiter:** Vor jeder Grafik- oder Begleiter-Änderung [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md) lesen.
- **Hinweis bei langen Chats:** Wenn eine Konversation sehr lang wird (viele Themenwechsel, umfangreiche Tool-Ausgaben oder voller Kontext), den Nutzer aktiv auf einen neuen Chat (oder `/compact`) hinweisen.

## Arbeitsweise in VM & lokal

- Änderungen laufen jeweils auf einem eigenen Branch (`feat/…`, `fix/…`, `docs/…`, `chore/…`) mit Tests und werden per Merge bzw. Pull Request nach `main` übernommen; keine direkten Commits auf `main`.
- Ein lokaler Google-Drive-Mount wird in der VM nicht angenommen. Der Drive-Snapshot wird extern nach dem Merge auf `main` gezogen; Sync-Skripte (`_tools/`, `*.ps1`) und Drive-Pfade gehören nicht ins Repository.
- Aufgaben sauber abgrenzen: ein Thema pro Branch/PR, keine ungefragten Umformatierungen großer Altdateien (`index.html`).

## Verifikation vor PR/Merge

- Einziger Standardbefehl (lokal und in CI `.github/workflows/ci.yml`): **`python3 scripts/verify.py`**
  - prüft Versionsparität (`index.html`/`README.md`), `sw.js`-`ASSETS` (JSON, Dubletten, Dateien auf Disk), JSON/Webmanifest-Syntax, Python-Syntax, JS/CJS-Syntax (`node --check`) und alle Tests (`node --test tests/*.test.cjs`).
- Keine externen Testabhängigkeiten. Bei UI- oder PWA-Änderungen Einschränkungen echter iOS-/Safari- und Offline-Tests im PR benennen.
