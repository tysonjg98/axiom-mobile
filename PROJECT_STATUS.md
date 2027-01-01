# Axiom Mobile – Projektstatus & Technische Bestandsaufnahme

**Stand:** 1. Januar 2027  
**Aktuelle App-Version:** `2.35.1` (25.12.2026; automatischer Cloud-Sync; seither nur Doku-/Tooling-/CI-Commits)  
**Service-Worker-Cache:** `axiom-mobile-2026-12-25-v69` (`sw.js`, 458 Einträge, ein Eintrag pro Zeile)  
**Geprüfter Git-Stand:** `main` @ `9844da9` + Branch `chore/agent-workflow-cleanup`  
**Zweck dieser Datei:** Lebende technische Referenz für die nahtlose Zusammenarbeit zwischen OpenAI Codex, Antigravity und manueller Entwicklung. Diese Datei soll nach jeder größeren Änderung bzw. jedem Release aktualisiert werden.

---

## 1. Projektüberblick & Architektur

Axiom Mobile ist eine offlinefähige, mobile-first Progressive Web App (PWA) für das Mathematikstudium, bereitgestellt über GitHub Pages. Die langfristige Vision ist ein mathematisches Lern-RPG mit eigenständiger, von 16-Bit-Pixel-Art (u. a. Celeste-Atmosphäre) inspirierter Ästhetik – ohne fremde Spielgrafiken, ohne Build-Zwang, ohne externe Laufzeitabhängigkeiten und ohne kostenpflichtige KI-APIs.

### Technische Eckdaten

- **Laufzeitarchitektur:** Reine Browser-Anwendung (HTML, CSS, Vanilla JavaScript, HTML5 Canvas `320×180` mit `imageSmoothingEnabled = false` und `image-rendering: pixelated`). Keine Frameworks, keine Bundler, keine externen CDNs.
- **Lerninhalte:** Extern erstellt (z. B. aus Vorlesungsskripten) und lokal als JSON (`axiom-pack-v1`, `axiom-story-v1`) importiert. Ein eingebettetes Startpaket (`algebra-2-4-v1`, 10 Begriffe, 16 Fragen) liegt bei, wird aber seit v2.15.3 **nicht automatisch importiert** – die App startet leer mit Upload-Button auf „Mein Hero“.
- **Persistenz:** Primär lokal im Browser (`localStorage`) sowie manuell portabel über JSON-Backups (`axiom-backup-v1`). Optionaler Offline-First Cloud-Sync über ein nutzereigenes Supabase-Projekt (`game/cloud-sync.js`, Auth + Postgres + RLS `auth.uid() = user_id`; Einrichtung siehe `CLOUD_SYNC_SETUP.md`). Seit v2.16.0 enthält `game/cloud-sync.js` eine `DEFAULT_CONFIG` mit Projekt-URL und **öffentlichem `sb_publishable_`-Key** – bewusst öffentlich, Schutz ausschließlich über RLS; **kein `service_role`-/`sb_secret_`-Key** im Repository (solche Keys werden von `validateConfig()` abgelehnt). Keine Nutzerdaten im Repository.
- **Deployment:** Automatisierter GitHub-Actions-Workflow (`.github/workflows/publish-pages.yml`), der über `scripts/build_public_site.py` ausschließlich freigegebene App-Dateien, öffentliche Beispielpakete, das Story-Schema und gerenderte Projektdokumente unter `/project-context/` nach GitHub Pages veröffentlicht.

### Dateistruktur (verifiziert am Quellcode)

| Bereich | Dateien | Aufgabe |
| --- | --- | --- |
| **App-Kern & UI** | `index.html` (254.412 Bytes ≈ 248 KB) | Gesamte UI (3 Hauptreiter unten: Mein Hero als Fantasy-RPG-Startseite, Lernen inkl. Lexikon-Schnellzugriff, Einstellungen mit Charakter, Audio, Lernen, Datenverwaltung-Untermenüs), Styles, eingebettetes Startpaket, Quiz-, Spaced-Repetition-, Lexikon-, Import-/Backup- und Bosskampf-Steuerung |
| **PWA & Assets** | `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `starter.json`, `assets/hero/**`, `assets/sprites/hero/**`, `assets/bosses/**`, `assets/effects/weapons/**`, `assets/trophies/**`, `assets/items/**`, `assets/obstacles/**`, `assets/backgrounds/**` | Offline-Caching (`v69` mit gestaffeltem Batch-Precache und `cache: 'reload'` inkl. der 3 kuratierten Audio-MP3s, aller Hero-Sprites für `lv1`–`lv10` inkl. Waffen-Varianten & Combo-Lauf-/Sprint-Sheets, Quiz-, Home-Idle-, 5 Waffen- & 2 Projektil-Animationen, 18 Boss-Sprite-PNGs, 5 Waffen-VFX-PNGs, 12 Trophäen-/Münz-Icons, 25 Item-Icons, 20 Hindernis-PNGs, 201 Parallax-Hintergrund-Layer-PNGs, aller 9 Manifeste sowie aller `game/*.js`-Module inkl. `game/pixel-icons.js`), Web-App-Manifest, App-Icons und externes Startpaket-JSON |
| **RPG- & Spielmodule** | `game/rpg-state.js` | Versioniertes RPG-Datenmodell (`version: 1`), Antwortverlauf (max. 500 Einträge), Begriffs-/Kapitelfortschritt, 6 Errungenschaften, Migration älterer Spielstände |
| | `game/world-map.js` | Datengetriebene Weltkarte (Vorlesung → Hauptkapitel → ein-/ausklappbare Kapitel-Accordions) inkl. Direktstart-Kapitelquiz, Story-Zugang, Erklärungen, Trainingsmodi und eingebetteter Bossarena |
| | `game/pixel-assets.js` | Eigenständige Pixel-Art-Sprites (Hero-Fallback, 4 Story-Figuren, 3 Bosse), 6 Biomes (`ruins`, `frostpeak`, `moonarchive`, `emberfoundry`, `verdant-vale`, `ember-spire`), 24 Story-Schauplätze |
| | `game/pixel-icons.js` | Abhängigkeitsfreie 16×16-Pixel-Art-SVGs (`crispEdges`) für alle 11 Trophäen, Goldmünze und Tränke inkl. Metadaten für das 3D-Trophäen-Inspektions-Overlay |
| | `game/hero-sprites.js` | Sprite-Sheet-Loader & Resolver für Hero (`animation-catalog.json`, `spritesheet-manifest.json`, Stufen `lv1`–`lv10`, Quiz-Reaktionen/-Ergebnisse), Bosse (`bosses-manifest.json`), Waffen/Items/Hindernisse und 3-Layer-Parallax-Hintergründe (`backgrounds-manifest.json`, 4 Jahreszeiten × 4 Tageszeiten + statische Biome) inkl. Fallback-Kette & Preloading |
| | `game/pixel-renderer.js` | 320×180-Canvas-Renderer für Hero-Szene, Quiz-Szene, Bossarena, Weltkarte und Story-Reader inkl. Anker-Flip & prozeduralem Fallback |
| | `game/combat-rules.js` | Deterministische Bosskampfregeln (4 Stufen, Komplexitäts-/Denkzeitmodell, Schaden, Spezialangriff) |
| | `game/boss-ui.js` | Bosskampf-UI-Helfer: Boss-Reaktionen (Sprechblasen), Combo-/Spezial-Status, schwebende Schadens-Popups, Sieges-/Niederlagen-Banner mit XP und gebündelte End-of-Battle-Erklärungen |
| | `game/story-system.js` | Validierung, Legacy-Normalisierung, SemVer-Import und Fortschrittslogik für `axiom-story-v1` |
| | `game/story-ui.js` | Visual-Novel-Oberfläche inkl. Dialoge, Formeln, Referenzen, Verständnisfragen und Schreibmaschineneffekt |
| | `game/story-controller.js` | Adapter zwischen Story-System, Weltkarten-Orten, RPG-Fortschritt und Hero-XP |
| | `game/file-reader.js` | Robuster Dateileser mit `FileReader`-Fallback und iOS-/Dateien-App-Hinweis |
| | `game/audio-manager.js`, `game/audio/*.mp3` | Offline-AudioManager (Web-Audio-`GainNode`-Kanäle für Musik/Effekte/Dialoge auch auf iOS, iOS-Kontext-Wiederherstellung, `MediaElementAudioSourceNode`-/`muted`-Fallback, 3 Wiedergabemodi) |
| | `game/navigation.js` | Reine Navigationsdaten und -helfer (3 Hauptreiter, Lernen-Ansichten, 4 Einstellungskategorien, Legacy-Aliase) |
| | `game/hero-home.js` | Immersive Hero-Startseite: antippbarer Hero mit Sprechblase, Charaktername, Look-Schnellauswahl, zustandsabhängiges „Abenteuer fortsetzen“, Tages-Quests, Abenteurer-Shop, Trophäen-Regal und echte Lernstatistiken |
| | `game/hero-rpg.js` | Reine RPG-Logik für Tages-Quests (echter Tagesfortschritt & Münz-Belohnungen), Abenteurer-Shop (Waffen-Skins, Titel, Bosskampf-Tränke), Ausrüstungs-Loadout und Hero-Interaktionen |
| | `game/learning-world.js` | Kompakter Lernen-Hub (Schnellzugriffe für fällige Wiederholungen, Freies Quiz, pausierte Sitzungen und Zugang zur Weltkarte) sowie reine Projektions- & Bossarena-Helfer |
| | `game/cloud-sync.js` | Optionales Offline-First Cloud-Sync-Modul (Supabase Auth + PostgREST per `fetch()`, deterministischer Merge, Konflikterkennung, Offline-Queue, `service_role`-Key-Blocker) |
| **Beispiele & Schemas** | `examples/axiom-story-example.json`, `examples/algebra-kapitel-1-storypaket.json`, `schemas/axiom-story-v1.schema.json` | Formatbeispiel (1 Story), Kapitel-1-Storypaket (3 Stories, 24 Szenen, 11 Fragen) und JSON-Schema |
| **Deployment, CI & Doku** | `.github/workflows/publish-pages.yml`, `.github/workflows/ci.yml`, `scripts/build_public_site.py`, `scripts/session_brief.py`, `scripts/verify.py`, `AGENTS.md`, `HANDOFF.md`, `docs/ASSET_PIPELINE.md`, `README.md`, `ROADMAP.md`, `RPG_ROADMAP.md`, `LEARNING_PACKAGE_SCHEMA.md`, `CLOUD_SYNC_SETUP.md`, `CHANGELOG.md`, `PROJECT_STATUS.md` | GitHub-Pages-Build, automatisierte PR-/Push-Verifikation, kompaktes Session-Briefing und Projektdokumentation |
| **Tests** | `tests/*.test.cjs` (17 Dateien, 150 Tests) | Abhängigkeitsfreie automatisierte Tests mit `node --test` |

---

## 2. Verifizierter Funktionsstand (Quellcode-Audit)

Die folgende Übersicht trennt strikt zwischen tatsächlich im Quellcode vorhandenen Funktionen und noch offenen Roadmap-Phasen.

### Zusammenfassung nach Funktionsbereich

| Funktionsbereich | Status | Verifizierter Stand im Quellcode |
| --- | --- | --- |
| **Quizze & individuelle Antworterklärungen** | Implementiert | Single- und Multiple-Choice, zufällige Antwortreihenfolge, `option_notes` je Option + Gesamterklärung + Skriptquelle, dynamischer Kapitelbaum mit Checkbox-Hierarchie, Kategorie-/Poolfilter (`all`/`due`/`weak`), gleichmäßige Kapitelverteilung (`balancedQuizQuestions`), Pause/Fortsetzen/Beenden/Wiederholen, persistierte Fragen-Snapshots über Tabwechsel, Reloads und Backups (`index.html`) |
| **Mathematisches Lexikon** | Implementiert | Hierarchische Gruppierung Vorlesung → Hauptkapitel → Unterkapitel → Begriffe mit persistiertem Aufklappzustand (`axiom.lexicon.open.v1`), globale rekursive Unicode-NFD-Volltextsuche (`findConcepts`) mit Kapitelpfad, Detailansicht mit Definition, Intuition, Beispiel, typischem Denkfehler, Quelle und klickbaren `related`-Begriffen. *Offen:* flaches Textmodell, keine typisierten Relationen, kein LaTeX/KaTeX |
| **JSON-Lernpakete & Backups** | Implementiert | Import/Validierung von `axiom-pack-v1` (max. 20 MB, 2.000 Begriffe, 5.000 Fragen), SemVer-Regeln, Modi „Ergänzen“ und „Ersetzen“, Paketlöschung mit Bestätigung und Backup-Hinweis, Besitztracking (`packContents`), Altimport-Migration mit Schutz unzugeordneter Inhalte, Review-Erhalt bei stabilen IDs, vollständiger Backup-Export/-Restore (`axiom-backup-v1`), iOS-`FileReader`-Fallback (`game/file-reader.js`) |
| **Spaced Repetition** | Basis implementiert | Streak-basierte Fälligkeitsleiter `[0, 1, 3, 7, 14, 30, 60]` Tage pro Frage (`index.html`, Zeilen 100 & 146). Falsche Antworten setzen den Streak auf `0` (sofort wieder fällig). Quizfilter für fällige (`due`) und schwache (`weak`) Fragen vorhanden. *Offen:* adaptiveres SRS-Verfahren (z. B. Ease-Faktor) und begriffsorientierte Steuerung |
| **Hero-Entwicklung & XP** | Implementiert | XP-Regeln: `+10` (neu), `+15` (fällige Wiederholung), `+25` (Comeback nach Fehler), `0` (nicht fällige Sofortwiederholung), kein XP-Abzug bei Fehlern. 6 Fähigkeiten (`strength`, `intelligence`, `defense`, `dexterity`, `magic`, `endurance`), Combos, 5 Sprite-Stufen (`lv1`, `lv3`, `lv5`, `lv7`, `lv10`) mit Fallback-Kette, combo-gesteuerte Bewegungsstufen (Gehen/Rennen/Sprinten), 6 Errungenschaften (`AxiomRpgState.achievements`), abschaltbare Animationen; Hintergrundmusik standardmäßig an (`music: true`, Modus `random`, 3 MP3s). *Offen:* langfristige Charakterevolution (Phase 7) |
| **Bosskämpfe** | Implementiert | 3 eigenständige Pixel-Art-Bosse (Frostwächter, Mottenarchivarin, Kupferkoloss), 4 Schwierigkeitsstufen (Anfänger 40 % / 100 LP, Normal 60 % / 150 LP, Schwer 80 % / 200 LP, Legendär 95 % / 300 LP), komplexitätsabhängige Boss-Denkzeit (`AxiomCombat`), Combo- und Skill-Skalierung, Spezialangriff bei 100 %, Multiple-Choice-Support, automatische Pause bei Tab-/Sichtbarkeitswechsel (`visibilitychange`, `pagehide`), verpflichtender Review-Stopp mit vollständigen `option_notes` nach jeder Runde, Backup-Persistenz |
| **Interaktive Weltkarte** | Implementiert | Ableitung von Vorlesungen, Hauptkapiteln und Unterkapiteln aus importierten Paketen (`game/world-map.js`). Algebra-Kapitel 1–4 erhalten die Biomes Vergessene Ruinen, Kristallgebirge, Unterirdische Schmiede und Astrale Inseln; andere Vorlesungen nutzen ihre importierten Namen. 320×180-Canvas mit Parallax, Wegpunkten, Partikeln und Fortschrittsstatus. Ortsdetail zeigt Fragen, fällige Wiederholungen, Trefferquote sowie Storyfortschritt und startet direkt Geschichte, Lexikon, Quiz oder Bosskampf. Keine Inhaltssperren |
| **Mathematische Fantasy-Geschichten** | Implementiert | Import einzelner `axiom-story-v1`-Dateien, eingebetteter `stories` in Lernpaketen und Story-only-Paketen inkl. Legacy-Feldnormalisierung (`game/story-system.js`). Visual-Novel-Reader (`game/story-ui.js`) mit 24 lokalen Hintergrund-Landmarks, 5 Figuren-Sprites, Erzählertexten, Dialogen, mathematischen Erkenntnissen, Unicode-Formeln, Anwendungshinweisen, Quellen, Lexikon-/Quizverweisen, interaktiven Verständnisfragen mit `optionNotes` und Retry, Szenen-Navigation, optionalem Schreibmaschineneffekt, Pause/Fortsetzen, einmaliger XP-Belohnung pro Story-ID sowie direktem Offline-Import des Kapitel-1-Storypakets (3 Stories, 24 Szenen, 11 Fragen) |
| **Tages-Quests** *(RPG Phase 2, teilweise)* | Implementiert | Tages-Quests mit echtem Tagesfortschritt und Münz-Belohnungen (`game/hero-rpg.js`, `game/hero-home.js`, seit 2.22.0). *Offen:* kapitelbezogene Lernquests/Questketten |
| **Münzen, Shop & Tränke** | Implementiert | Münz-Währung (`coins`/`gold`) mit automatischen Belohnungen, Abenteurer-Shop (Waffen-Skins, Titel, Bosskampf-Tränke) seit 2.22.0/2.23.0, erweitert in 2.29.0 |
| **Grimoire** | Implementiert | „Buch der mathematischen Magie“ aus Story-`grimoireEntries` (Validierung in `game/story-system.js`, Schema in `schemas/axiom-story-v1.schema.json`), seit 2.24.0 |
| **Trophäen** | Implementiert | Pixel-Art-Trophäen-Regal (11 Trophäen + Münz-Icon, 2.28.0) mit interaktiver 3D-Inspektion (2.32.0/2.32.1) |
| **Skill Tree** *(RPG Phase 3)* | Nicht implementiert | Derzeit nur flache XP-Fortschrittsbalken für die 6 Fähigkeiten unter „Mein Hero“; kein Skill-Baum und keine Freischaltregeln |
| **Nemesis-System** *(RPG Phase 4)* | Nicht implementiert | Datengrundlage ist über `rpg.answerHistory` (bis zu 500 Antworten inkl. falscher Auswahlen) sowie `rpg.learning` vorbereitet; Analyse-, Zuordnungslogik und UI fehlen noch |
| **Inventar & Ausrüstung** *(RPG Phase 5, teilweise)* | Implementiert (Grundstufe) | Inventar und Ausrüstungs-Loadout (`game/hero-rpg.js`), sichtbare Waffe & Schild auf „Mein Hero“ (2.30.0), eigene Hero-Assets für Axt, Bogen, Bumerang (2.33.0); Inventar wird im Cloud-Sync zusammengeführt. *Offen:* spielmechanische Ausrüstungseffekte |
| **Dungeons** *(RPG Phase 6)* | Nicht implementiert | Noch keine mehrstufigen Lernstrecken/Räume implementiert |
| **Pet-/Begleiter-System** *(RPG Phase 8)* | Geplant (Assets im Drive) | Noch nicht im App-Code; Astral-Katzen-Assets im Google Drive (`Axiom Astral Cat Assets`, Index `_index/00_INDEX.md`). Stand 30.12.2026: `evo4-sprint-drill` v1.0 und `evo4-sprint-beam` v1.0.1 `APPROVED / FROZEN`, `evo4-sprint-sphere` `NEXT`. Spezifikation in [RPG_ROADMAP.md](RPG_ROADMAP.md) |

---

## 3. Datenmodell, Speicherstände & Kompatibilität

### Lokaler Browser-Speicher

- `axiom-mobile-v1`: Vollständiger Anwendungszustand im JSON-Format `axiom-backup-v1`.
- `axiom.lexicon.open.v1`: Liste der aktuell aufgeklappten Vorlesungen und Kapitel im Lexikon.

### Struktur des Hauptzustands (`axiom-backup-v1`)

- **Lerninhalte & Pakete:** `packs`, `packContents`, `suppressedStarter`, `concepts`, `questions`, `stories`.
- **Lernfortschritt:** `reviews` (Map `questionId -> { tries, correct, streak, due }`) bleibt die maßgebliche Quelle für Spaced Repetition und Fortschrittsberechnungen.
- **Laufende Sitzungen:** `activeQuiz` (inkl. Fragen-/Begriffs-/Review-Snapshots), `lastQuizSelection`, `battle` (inkl. Fragen-/Review-Snapshots und pausierter Boss-Denkzeit).
- **Hero & RPG:** `hero` (`xp`, `skills`, `totalCorrect`, `combo`, `bestCombo`, `settings`) sowie `rpg` (`version: 1`, `map`, `learning`, `answerHistory` [max. 500], `historySequence`, `storyProgress`, `storySettings`, `unlocks`, `achievements`, `saves`, `assets`, `character`).

### Kompatibilitätsregeln

- Bestehende `axiom-pack-v1`-Pakete (auch ohne `version`- oder `stories`-Feld) bleiben importierbar.
- Bestehende `axiom-backup-v1`-Dateien aus älteren App-Versionen (ohne `packContents`, `hero`, `rpg`, `stories`, `activeQuiz` oder `battle`) werden beim Laden automatisch migriert, ohne bestehende Reviews zu verlieren.
- Das Story-Format akzeptiert sowohl das kanonische `axiom-story-v1`-Format als auch das dokumentierte Legacy-Erstellungsformat (`subject`, `background_id`, `narration`, `challenge` usw.).

---

## 4. Test-, Build- und Qualitätsstatus

### Automatisierte Tests (Stand 30. Dezember 2026)

Ausführung: `node --test tests/*.test.cjs` — **150 von 150 Tests bestanden** (17 Testdateien, keine externen Abhängigkeiten).

| Testdatei | Tests | Prüfschwerpunkt |
| --- | --- | --- |
| `tests/learning-packages.test.cjs` | 17 | Paket-Import, Ergänzen/Ersetzen/Löschen, SemVer, Altimport-Migration, Backup-Rundlauf, Sync zwischen `starter.json` und eingebetteten Startdaten |
| `tests/chapter-selection.test.cjs` | 5 | Kapitelhierarchie, Filterzählung, ausgewogene kapitelübergreifende Fragenauswahl, SW-Cache |
| `tests/lexicon-hierarchy.test.cjs` | 6 | Vorlesungsgruppierung, Altbegriffe, globale Suche, persistierter Aufklappzustand |
| `tests/quiz-persistence.test.cjs` | 8 | Tabwechsel, Reload-Persistenz, Pause/Fortsetzen, Beenden, Wiederholen, Backup |
| `tests/hero-progression.test.cjs` | 6 | XP-Regeln, Skill-Mapping, Stufenaufstieg, idempotente Wertung, Opt-out-Einstellungen |
| `tests/boss-combat.test.cjs` | 8 | Boss-Stufen, Schadens-/Trefferregeln, Multiple-Choice, Pixel-Renderer, Review-Stopp |
| `tests/rpg-state.test.cjs` | 4 | RPG-Migration, Begriffs-/Kapitelprojektion, begrenzte Antworthistorie, Errungenschaften |
| `tests/world-map.test.cjs` | 6 | Dynamische Regionen/Orte, Biomes, Fortschrittsanzeige, Story-Anbindung |
| `tests/story-system.test.cjs` | 9 | Story-Validierung, idempotenter Import, Versionierung, Szenenfortschritt, einmalige XP |
| `tests/chapter1-story-package.test.cjs` | 3 | Kapitel-1-Storypaket (24 Szenen, 11 Fragen), Legacy-Normalisierung, Pixel-Hintergründe |
| `tests/file-reader.test.cjs` | 3 | `Blob.text`, `FileReader`-Fallback und iOS-Dateien-App-Fehlermeldung |
| `tests/audio-manager.test.cjs` | 20 | AudioManager, Musikbibliothek, iOS-`GainNode`-Lautstärke & Stummschaltung bei 0 %, Kontext-Wiederherstellung, Slider-Persistenz, SW-Audio-Caching |
| `tests/navigation.test.cjs` | 15 | 3-Tab-Navigation, Lern-Hub, 4 Einstellungskategorien, Datenverwaltung, Zustandserhalt bei Quiz/Bosskampf/Story, Safe Areas |
| `tests/hero-home.test.cjs` | 13 | Hero-Startseite, Charaktername (Speichern/Backup/Boss/Story), „Abenteuer fortsetzen“, Sprite-Sheet-Adapter, optionale RPG-Slots |
| `tests/learning-world.test.cjs` | 6 | Zentrale Lernwelt (Reihenfolge Dungeon → Bossarena → Freies Training), dynamische Nicht-Algebra-Kurse, strikte Trennung Story-/Quiz-Fortschritt, Kampfhistorie, Schnellzugänge |
| `tests/cloud-sync.test.cjs` | 6 | Konfigurationsprüfung inkl. `DEFAULT_CONFIG`/`service_role`-Blocker, deterministischer Merge, Konflikterkennung, Offline-Queue, automatischer Sync (App-Start, Fokus, `online`), Zeitstempel-Merge |
| `tests/hero-sprites.test.cjs` | 15 | Hero-Sprite-Manifeste, Level-Tier- & Fehler-Fallback (`lv10 → lv7 → lv1 → prozedural`), Grid-Sampling, Quiz-Reaktionen/Ergebnisse, SW-Asset-Vollständigkeit |

### Offene Tests, Risiken & technische Beobachtungen

1. **Echte iPhone-/Safari- und Offline-Tests stehen noch aus:** Alle Versionen bis `2.35.1` wurden automatisiert in Node geprüft, aber noch nicht abschließend auf einem echten iPhone/iPad per HTTPS-Deployment verifiziert. Insbesondere für **v2.11.1 (iOS-Audio-Lautstärke)** auf einem echten iPhone (Safari + Home-Screen-PWA) gezielt testen:
   - *Identifizierte Fehlerursache (behoben in 2.11.1):* In 2.8.1 umging `preferNativeMusic` auf iOS die Web Audio `GainNode`-Steuerung mit einem rohen `HTMLAudioElement` (`HTMLMediaElement.volume` ist unter iOS Safari schreibgeschützt `1.0`). Zusätzlich verließ `applyVolumes()` die Funktion bei `context === null` vor dem nativen Zweig, setzte `nativePlayer.muted` bei `0 %` nicht und `input`-Events der Slider speicherten nicht sofort.
   - *Auf echtem iPhone prüfen:* Live-Regelung der Musiklautstärke während Wiedergabe und Musikvorschau (inkl. `0 %` = vollständige Stille), getrennte Lautstärkeregelung von Musik/Effekten/Dialogen, Lautstärkeerhalt bei Songwechsel sowie nach App-Wechsel / Sperrbildschirm (`visibilitychange` / `interrupted`) und im Flugmodus nach SW-Update auf `v24`.
2. **Automatisierte Tests in GitHub Actions:** `.github/workflows/ci.yml` führt bei Pull Requests und Pushes auf `main` `python3 scripts/verify.py` aus (Versionsparität, `sw.js`-Checks, JSON/Python/JS-Syntax, 150 Node-Tests). `.github/workflows/publish-pages.yml` baut und deployt weiterhin ausschließlich die statische Site.
3. **Wartbarkeit von `index.html`:** Die Hauptdatei ist 254.412 Bytes (≈ 248 KB) groß und enthält stark verdichtete Einzeiler-Funktionen. Künftige RPG-Phasen sollten weiterhin konsequent als getrennte, testbare Module unter `game/` umgesetzt werden, um Diffs klein und regressionssicher zu halten.
4. **Dokumentations-Drift:**
   - [ROADMAP.md](ROADMAP.md) existiert noch, trägt jetzt einen Archiv-Hinweis (`1.2.0`) und wird nicht mehr fortgeschrieben; maßgeblich sind diese Datei, [HANDOFF.md](HANDOFF.md) und [RPG_ROADMAP.md](RPG_ROADMAP.md).
   - Am 01.01.2027 wurden `AGENTS.md`, `HANDOFF.md`, `docs/ASSET_PIPELINE.md`, `scripts/session_brief.py`, `scripts/verify.py` und diese Datei bereinigt.
5. **Kleinere Code-Auffälligkeiten (unkritisch, bei passender Gelegenheit bereinigbar):**
   - Doppelter `case 'home':` im Click-Handler von `index.html` (Zeile 164).
   - Unbenutzter Zweig `if (k === 'infinite-hall')` in `game/pixel-renderer.js` (Zeile 26), da `storyBackgrounds['library-infinite-hall']` das Landmark `'hall'` nutzt.
   - `rpg.saves.slots` in `game/rpg-state.js` unterstützt strukturell mehrere Spielstand-Slots, die UI nutzt derzeit aber fest nur `'local'`.

---

## 5. Verbindliche Entwicklungs- & Übergaberegeln (Codex ↔ Antigravity)

Ergänzend zu [AGENTS.md](AGENTS.md) und [RPG_ROADMAP.md](RPG_ROADMAP.md) gelten für jede Weiterentwicklung folgende Leitplanken:

- **Keine Neuimplementierung:** Das bestehende Repository ist die alleinige Grundlage; keine unnötigen Architekturwechsel oder externen Laufzeitabhängigkeiten.
- **Daten- & Speicherstandschutz:** Bestehende `localStorage`-Daten, `reviews`, `axiom-pack-v1`-Pakete und `axiom-backup-v1`-Backups müssen kompatibel und migrierbar bleiben.
- **Offline- & Mobile-First:** Keine kostenpflichtigen KI-APIs, kein Netzwerkzwang nach dem Erstladen; iPhone/Safari, Touch-Ziele, reduzierte Animationen und Barrierefreiheit stets mitdenken.
- **Keine Lerninhalte sperren:** RPG-Mechaniken dürfen Quizfragen, Lexikon oder Erklärungen niemals hinter Levels, Quests, Ausrüstung oder Bossen sperren.
- **Datenschutz im öffentlichen Repo:** Keine persönlichen Lernpakete, Skripte oder privaten Backups ins Repository aufnehmen.
- **Branch- & Prüfdisziplin:** Änderungen stets in separaten Branches umsetzen, niemals ungeprüft direkt nach `main`. Vor einem Merge `python3 scripts/verify.py` ausführen (Versionsparität, `sw.js`-Konsistenz, JS/JSON/Python-Syntax, alle Node-Tests).
- **Release-Checkliste (bei App-Änderungen):** Sichtbare Versionsnummer in `index.html` und `README.md` aktualisieren, Service-Worker-Cacheversion in `sw.js` erhöhen, Eintrag in [CHANGELOG.md](CHANGELOG.md) ergänzen und [PROJECT_STATUS.md](PROJECT_STATUS.md) / [HANDOFF.md](HANDOFF.md) aktualisieren.

---

## 6. Empfohlene nächste Schritte

1. **Verifikation & Hygiene (klein, risikoarm):**
   - Echten Geräte- und Offline-Test auf iPhone/Safari für v2.35.1 durchführen (insbesondere automatischer Cloud-Sync bei Fokuswechsel/Hintergrund auf iOS) und Ergebnis hier dokumentieren.
   - Lizenzangaben für *Fantasy Orchestral Theme* und *Baby Bear* ergänzen (bisher ist nur *Getting a Haircut* mit CC BY 4.0 belegt).
   - RLS des Standard-Supabase-Projekts (`DEFAULT_CONFIG`) regelmäßig prüfen.
2. **Nächster geplanter Funktionsausbau (laut [RPG_ROADMAP.md](RPG_ROADMAP.md)):**
   - **Phase 2 – Kapitelbezogene Lernquests:** Über die bestehenden Tages-Quests hinaus optionale Lernziele aus Kapiteln/Fälligkeiten ableiten, idempotent in `state.rpg` speichern und testen.
   - **Phase 8 – Begleiter:** `evo4-sprint-sphere` fertigstellen und einfrieren; danach App-Integration planen.

---

## 7. Änderungsprotokoll dieser Statusdatei

| Datum | Version | Bearbeitet mit | Zusammenfassung |
| --- | --- | --- | --- |
| 2026-12-17 | 2.6.1 | Antigravity | Initiale technische Bestandsaufnahme auf Basis von `main` (`0fff64a`), Quellcode-Audit aller Module und Verifikation aller 66 automatisierten Tests |
| 2026-12-18 | 2.9.0 | Antigravity | Phase 1 Navigation & Einstellungen auf Basis von v2.8.1 (`50a3341`): 3 Hauptreiter, Lernen-Hub, eigenständige Einstellungen über ⚙ (Charakter, Audio inkl. 2.8.1-AudioManager, Lernen, Datenverwaltung), `game/navigation.js`, SW-Cache `v21`, 97/97 Tests |
| 2026-12-18 | 2.10.0 | Antigravity | Phase 2 Hero-Startseite (`feat/hero-home`): immersive Hero-Bühne (`game/hero-home.js`), frei wählbarer Charaktername (Hero/Settings/Boss/Story), zustandsabhängiges „Abenteuer fortsetzen“, Sprite-Sheet-Adapter in `game/pixel-renderer.js`, vorbereitete Slots (Quests, Skill Tree, Ausrüstung), SW-Cache `v22`, 105/105 Tests |
| 2026-12-18 | 2.11.0 | Antigravity | Phase 3 Zentrale Lernwelt (`feat/learning-world`): `game/learning-world.js` (1. Dungeon – Kapitel lernen mit getrenntem Quiz-/Story-Fortschritt, 2. Bossarena mit `rpg.battleHistory`, 3. Freies Training mit Schnellzugängen & Adventure-Mode-Slot), SW-Cache `v23`, 111/111 Tests |
| 2026-12-18 | 2.11.1 | Antigravity | Phase 4 iOS-Audio-Lautstärkefix (`fix/ios-audio-volume`): Web-Audio-`GainNode`-Musikpipeline auch für iOS, iOS-Kontext-Wiederherstellung, `MediaElementAudioSourceNode`-/`muted`-Fallback, 0-%-Stummschaltung, sofortige Slider-Persistenz, SW-Cache `v24`, 115/115 Tests |
| 2026-12-18 | 2.12.0 | Antigravity | Phase 5 Hero-Sprite-Assets & Quiz-Animationen (`feat/hero-quiz-animations`): `game/hero-sprites.js`, kompakte Quiz-Hero-Szene (`from-idle → walk`, `correct-*`, `wrong-*`, `result-*`), Level-Tiers `lv1`–`lv10` mit mehrstufigem Fallback in Startseite/Quiz/Boss/Story, Pages-Whitelist & SW-Cache `v25`, 121/121 Tests |
| 2026-12-18 | 2.12.1–2.12.3 | – (aus CHANGELOG nachgetragen) | Quiz-Ergebnis-Animation, animierter Hero im Lernreiter |
| 2026-12-18 | 2.13.0 | – (aus CHANGELOG nachgetragen) | Vollständige Hero-Sprite-Assets (LV1–LV10 & alle Quiz-Animationen) |
| 2026-12-18 | 2.14.0–2.14.2 | – (aus CHANGELOG nachgetragen) | Optionaler Account & Offline-First Cloud-Sync (`game/cloud-sync.js`), Story-Reader-Animationen & Sticky-Szene |
| 2026-12-18 | 2.15.0–2.15.4 | – (aus CHANGELOG nachgetragen) | Boss-Sprite-Assets & 3-Phasen-Choreografie, getrennte Vorlesungen im Quiz-Konfigurator, **leerer Erststart ohne Auto-Startpaket** (2.15.3), Level-Tier-Fix |
| 2026-12-18 | 2.16.0 | – (aus CHANGELOG nachgetragen) | Vorkonfigurierter Standard-Cloud-Sync (`DEFAULT_CONFIG`, öffentlicher `sb_publishable_`-Key) |
| 2026-12-18 | 2.17.0–2.18.1 | – (aus CHANGELOG nachgetragen) | Kompakter Lernen-Tab, Weltkarte mit Accordions, Bosskampf-Überarbeitung, sticky Quiz-Fenster |
| 2026-12-18 | 2.19.0 | – (aus CHANGELOG nachgetragen) | Datenverwaltung mit Untermenüs; Kapitel-1-Import über „Geschichten importieren“ statt Direkt-Button |
| 2026-12-18 | 2.20.0–2.21.0 | – (aus CHANGELOG nachgetragen) | Einstellungen in der unteren Navigation, Lexikon im Lernen-Tab, schlanker Header |
| 2026-12-18 | 2.22.0–2.23.0 | – (aus CHANGELOG nachgetragen) | Tages-Quests, Abenteurer-Shop, Trophäen-Regal, Münzen & Bosskampf-Tränke |
| 2026-12-19 | 2.24.0 | – (aus CHANGELOG nachgetragen) | Grimoire & Story-Verknüpfung (`grimoireEntries`) |
| 2026-12-19 | 2.25.0 | Antigravity | Magische Fantasy-Überarbeitung Algebra Kapitel 1 (`feat/magical-chapter1-stories`): `examples/algebra-kapitel-1-storypaket.json` v1.1.0 (durchgehender Fantasy-Bogen mit Vexira, Kupferkoloss & Würfelwächter, kuratierte `grimoireEntries`, lokale `audio`-Cues, saubere Trennung Handlung/Grimoire), SW-Cache `v48` |
| 2026-12-19 | 2.26.0 | Antigravity | Waffenspezifische Spezialangriff-Effekte im Bosskampf (`assets/effects/weapons/**` + `game/hero-sprites.js` + `game/pixel-renderer.js` + `index.html` + `sw.js` `v49`) für `blade-standard`, `blade-crystal`, `blade-ember`, `blade-astral` inkl. `default`-Fallback |
| 2026-12-19 | 2.27.0 | Antigravity | Lebendige zufällige Hero-Idle-Animationen auf dem `Mein Hero`-Tab (`assets/hero/home-idle/**` + `game/hero-sprites.js` + `game/pixel-renderer.js` + `game/hero-home.js` + `sw.js` `v50`) inkl. Spazieren, Hinsetzen/Aufspringen, Waffe prüfen, Umsehen, Bereitschaftspose & `animations: false`-Schutz |
| 2026-12-19 | 2.28.0 | Antigravity | Pixel-Art-Trophäen-Regal & Münz-Icon (`assets/trophies/**` + `game/hero-rpg.js` + `game/hero-home.js` + `index.html` + `sw.js` `v51`) inkl. abgedunkelter Silhouette für unverdiente Trophäen sowie `lv3`–`lv10` `walk.png`-Precaching |
| 2026-12-19 | 2.28.1–2.29.4 | – (aus CHANGELOG nachgetragen) | Idle-Fix `lv3`–`lv10`, Shop-Erweiterung, Waffen-Animationen, Projektile, Quiz-Hindernisse, 24-Frame-Laufanimationen, SW-HTTP-Cache-Fix, sichtbarer Spezialangriff |
| 2026-12-19 | 2.30.0–2.31.0 | – (aus CHANGELOG nachgetragen) | Sichtbare Waffe & Schild auf „Mein Hero“, Parallax-Hintergründe mit Jahreszeiten, Biome Smaragdtal & Glutturm |
| 2026-12-19 | 2.32.0–2.32.1 | – (aus CHANGELOG nachgetragen) | 3D-Trophäen-Inspektion, Pixel-Art-SVGs, iOS-/Fokus-Feinschliff |
| 2026-12-19 | 2.33.0–2.34.2 | – (aus CHANGELOG nachgetragen) | Hero-Assets für Axt/Bogen/Bumerang, combo-gesteuerte Bewegungsstufen, Musik standardmäßig an (`random`), nur noch 3 kuratierte MP3s + `LEGACY_MUSIC_ALIASES`, SW-Cache `v65` |
| 2026-12-25 | 2.35.0–2.35.1 | – (aus CHANGELOG nachgetragen) | RPG-Layout „Mondschein-Archiv & Kupfer“, verschlankte Hero-Startseite, Pixel-Bottom-Navigation, SW-Cache `v68`; 2.35.1: automatischer Cloud-Sync bei App-Start/Fokuswechsel/`online`/Änderungen, SW-Cache `v69` |
| 2026-12-31 | 2.35.1 | Antigravity | VM-Konsolidierung (`chore/integrate-v2.35.1-and-docs`): `v2.35.1` + Phase-8-Doku + Doku-Sync, `grimoireEntries` im Story-Schema, `.gitignore`, AGENTS für VM-Betrieb, 150/150 Tests |
| 2027-01-01 | 2.35.1 | Antigravity | Agent-Workflow-Bereinigung (`chore/agent-workflow-cleanup`): `scripts/session_brief.py`, `scripts/verify.py`, `HANDOFF.md`, `docs/ASSET_PIPELINE.md`, schlankes `AGENTS.md`, `sw.js`-`ASSETS` 1 Eintrag/Zeile, `.github/workflows/ci.yml`, `ROADMAP.md`-Archivhinweis, Drift-Korrekturen |
