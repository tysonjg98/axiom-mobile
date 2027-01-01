# Axiom Mobile – Handoff

Kompakter Einstiegspunkt für neue Chats (VM, lokal, Head-Entwickler). Kurz halten (max. ~45 Zeilen); Details stehen in den verlinkten Fachdokumenten.

## Aktueller Stand

- **App-Version:** `2.35.1` (Header, `APP_VERSION`, `README.md`)
- **SW-Cache:** `axiom-mobile-2026-12-25-v69` (`sw.js`, 458 Einträge, 1 Eintrag/Zeile)
- **Letzter App-Release:** Automatischer Cloud-Sync (`v2.35.1`, 25.12.2026); danach Doku-Konsolidierung & Agent-Workflow-Bereinigung
- **Verifikation:** `python3 scripts/verify.py` (CI in `.github/workflows/ci.yml`, 150/150 Node-Tests)

## Nächste sinnvolle Schritte

1. **Gerätetest iPhone/Safari (offen):** `v2.35.1` (automatischer Cloud-Sync bei Fokuswechsel/`online`, iOS-Audio-`GainNode` seit `v2.11.1`, Flugmodus nach SW-Update) auf echtem iPhone prüfen.
2. **Nächstes Feature-Paket:** RPG Phase 2 (kapitelbezogene Lernquests in `game/`) oder Phase 8 (`evo4-sprint-sphere` extern im Drive abschließen/einfrieren, danach App-Integration planen).
3. **Kleinkram bei Gelegenheit:** Lizenzangaben für *Fantasy Orchestral Theme* und *Baby Bear* ergänzen; doppelter `case 'home':` in `index.html` (Z. 164) und ungenutzter Zweig `infinite-hall` in `game/pixel-renderer.js` (Z. 26).

## Bekannte Stolperfallen

- **`index.html` (~248 KB / 266 Z.)** sowie `game/pixel-renderer.js` (~76 KB), `game/cloud-sync.js` (~59 KB), `game/hero-sprites.js` (~52 KB) sind groß/komprimiert → gezielt mit `rg` und Zeilenbereichen arbeiten, nicht komplett laden. Neue Logik bevorzugt in kleine Module unter `game/`.
- **`CHANGELOG.md` (~83 KB) & `PROJECT_STATUS.md` (~30 KB)** nicht pauschal zum Chat-Start lesen, sondern gezielt bei Releases/Architekturfragen.
- **Google Drive ist extern** (in VM nicht gemountet); Asset-Index `Axiom Astral Cat Assets/_index/00_INDEX.md` wird außerhalb des Repos gepflegt.
- **Lokaler `tools/`-Ordner ist in `.gitignore`:** getrackte Helfer liegen in `scripts/` (`session_brief.py`, `verify.py`, `build_public_site.py`).

## Wann welche Datei öffnen?

- Regeln & Invarianten: [AGENTS.md](AGENTS.md)
- Pixel-Assets / Phase-8-Begleiter: [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md)
- Architektur & Modulübersicht: [PROJECT_STATUS.md](PROJECT_STATUS.md)
- RPG-Phasenplan: [RPG_ROADMAP.md](RPG_ROADMAP.md)
- Lernpaket-/Story-Schema: [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md)
- Cloud-Sync / Supabase: [CLOUD_SYNC_SETUP.md](CLOUD_SYNC_SETUP.md)
