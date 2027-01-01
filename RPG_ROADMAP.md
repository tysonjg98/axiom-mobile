# Axiom Lern-RPG – Entwicklungsroadmap

**Stand: 30. Dezember 2026** (App-Version 2.35.1)  
Langfristiges Ziel: Axiom wird zu einem zusammenhängenden Lern-RPG. Das Rollenspiel verstärkt den Lernfluss, ersetzt aber weder das Quiz noch ausführliche mathematische Erklärungen.

## Leitlinien

- Die Pixel-Art ist eigenständig und orientiert sich an einer atmosphärischen 16-Bit-Ästhetik. Keine Celeste-Spielgrafiken oder ungeprüften Drittanbieter-Assets verwenden.
- Lerninhalte, Reviews und Quiz bleiben lokal, offlinefähig und ohne kostenpflichtige APIs nutzbar.
- Importierte `axiom-pack-v1`-Pakete bleiben unverändert kompatibel. Kapitelhierarchien entstehen aus Paketdaten statt aus fest eingebauten Vorlesungsgliederungen.
- Lerninhalte werden nicht hinter Levels, Quests, Gegenständen, Bossen oder Spielerfolgen gesperrt.
- Jede neue Spielschicht wird versioniert, in Backups mitgenommen und gezielt migriert. Bestehende Lernstände bleiben die maßgebliche Datenquelle.
- Mobile Safari, Tastaturbedienung, reduzierte Animationen und ausreichende Touch-Ziele sind bei jeder UI-Phase mitzudenken.

## Phase 0 – Gemeinsames technisches Fundament — umgesetzt

### Ziel

Eine kleine, versionierte RPG-Datenstruktur, die bestehende Axiom-Systeme verbindet und später erweitert werden kann, ohne die funktionierenden Quiz-, Hero- oder Bosskampfdaten zu ersetzen.

### Umgesetzt in 2.4.0

- `game/rpg-state.js` verwaltet das versionierte RPG-Modell und die Migration aus älteren Spielständen und `axiom-backup-v1`-Backups.
- Charakterwerte werden aus dem bisherigen Hero-Fortschritt projiziert. Review-Datensätze der Fragen bleiben unverändert die Quelle für den Lernstand.
- Lernfortschritt wird aus Reviews zu Begriffen und Kapiteln zusammengeführt. Einzelne neu beantwortete Fragen werden mit Antwortauswahl, Lösung, Richtigkeit, Kategorie, Quelle, Zeitpunkt und XP in einer Historie der letzten 500 Antworten festgehalten.
- Bereits vorhandene Review-Zähler werden für die Fortschrittsanzeige genutzt. Ältere individuelle Antwortverläufe lassen sich aus diesen Zählern nicht rekonstruieren und werden nicht künstlich erzeugt.
- Errungenschaften, frei verfügbare Weltorte, aktueller Kartenfokus und Metadaten des lokalen Spielstands sind Teil des RPG-Modells und des vorhandenen Backups.
- `game/pixel-assets.js` und `game/pixel-renderer.js` bilden ein wiederverwendbares Verzeichnis für Figuren, Bosse, Umgebungen und Animationsnamen.
- Die bisherigen Felder `hero`, `reviews`, `activeQuiz` und `battle` bleiben erhalten. Es gibt noch keine getrennten, auswählbaren Spielstand-Slots; das aktuelle Browserprofil enthält weiterhin den lokalen Spielstand.

### Abnahmekriterien für Änderungen am Fundament

- Backups vor und nach Einführung einer neuen RPG-Version lassen sich laden.
- Quiz- und Bossantworten werden pro beantworteter Runde höchstens einmal in XP, Reviews und Antwortverlauf übernommen.
- Fortschritt für Begriff und Kapitel stimmt mit den bestehenden Review-Daten überein.
- Neue Lernpakete aktualisieren Regionen und Orte, ohne bestehende Freischaltungen zurückzunehmen.

## Phase 1 – World Map — umgesetzt

### Ziel

Eine atmosphärische, interaktive Karte, deren Struktur direkt aus Vorlesungen, Hauptkapiteln und Unterkapiteln importierter Lernpakete stammt.

### Umgesetzt in 2.4.0

- Unter „Mein Hero“ gibt es den eigenen Bereich „Weltkarte“.
- Vorlesung → Hauptkapitel → Orte wird aus derselben dynamischen Kapitelhierarchie wie Quiz und Lexikon abgeleitet. Unterkapitel und tiefere Unterteilungen werden als einzelne Orte angeboten.
- Algebra-Kapitel 1–4 erhalten als Ausgangsumgebungen Vergessene Ruinen, Kristallgebirge, Unterirdische Schmiede und Astrale Inseln. Andere Vorlesungen behalten ihre importierten Kapitelbezeichnungen und erhalten eine passende vorhandene Pixel-Art-Umgebung.
- Ein Ort zeigt Fragenzahl, fällige Wiederholungen, Trefferquote und bearbeiteten Anteil. Er bietet direkte Wege zu einer Quizkonfiguration, den passenden Lexikoneinträgen und – sofern Fragen vorhanden sind – einer Bosskampfkonfiguration.
- Die 320×180-Canvas-Karte verwendet lokale Parallax-Hintergründe, Wegpunkte, Partikel und Fortschrittsfarben. Einstellungen für Animationen und `prefers-reduced-motion` werden berücksichtigt.
- Lernfortschritt kann Wegpunkte und Regionen visuell beleben. Er schränkt die Auswahl oder den Zugang zu Lerninhalten nicht ein.
- In Version 2.5.0 ergänzt ein allgemeiner Story-Reader die Orte um extern importierte Visual-Novel-Szenen mit Pausen, Verständnisfragen, Lexikon-/Quizverweisen und einmaligen Belohnungen. Er bildet kein Quest-, Inventar- oder Dungeon-System.

### Abnahmekriterien für Kartenänderungen

- Hinzufügen oder Entfernen eines Pakets aktualisiert Vorlesungen, Kapitel und Orte ohne fest codierte Kapitelbäume.
- Unbearbeitete, bearbeitete, fällige und gefestigte Orte sind unterscheidbar.
- Quiz, Lexikon und Bosskonfiguration öffnen sich mit den Kapiteln des gewählten Orts.
- Karte und Lernaktionen funktionieren nach dem ersten Laden ohne Netzwerkzugriff.

## Phase 2 – Quest-System — teilweise umgesetzt

- **Umgesetzt (2.22.0/2.23.0):** Tages-Quests mit echtem Tagesfortschritt und Münz-Belohnungen (`game/hero-rpg.js`, Anzeige in `game/hero-home.js`). Offen: kapitelbezogene Lernquests und Questketten.

- Optionale Lernziele aus bestehenden Kapiteln und Quizaktivitäten ableiten, etwa „Bearbeite drei fällige Fragen“.
- Questzustände idempotent speichern und nach Quizantworten aktualisieren.
- Belohnungen auf kosmetische oder spielerische Anerkennung beschränken; keine Lerninhalte oder Erklärungen sperren.
- Tägliche Ziele offline zeitlich robust und ohne Serveruhr entwerfen.

## Phase 3 – Skill Tree — geplant

- Skills auf vorhandene Lernkategorien und belastbare Lernsignale abbilden.
- Erst Kompetenzen und Freischaltregeln dokumentieren, dann eine visuelle Skill-Ansicht ergänzen.
- Neue Fähigkeiten dürfen den Schwierigkeitsgrad des Lernstoffs nicht verdeckt erhöhen und müssen verständlich erklärt sein.

## Phase 4 – Nemesis-System für individuelle Wissenslücken — geplant

- Wiederkehrende Fehler zu Begriffen, Kapiteln und Fragetypen aus Antwortverlauf und Reviews erkennen.
- Pro Wissenslücke nachvollziehbar zeigen, welche Antworten die Einstufung ausgelöst haben.
- Gegenbeispiele und Erklärungen aus importierten Inhalten verwenden; keine fachlichen Aussagen durch Heuristiken erfinden.
- Fälligkeit und Wiederholungslogik zunächst im bestehenden Review-Modell belassen.

## Phase 5 – Inventar und Ausrüstung — teilweise umgesetzt

- **Umgesetzt (2.22.0–2.31.0):** Münz-Währung, Abenteurer-Shop (Waffen-Skins, Titel, Bosskampf-Tränke), Inventar und Ausrüstungs-Loadout inkl. sichtbarer Waffe/Schild auf „Mein Hero“, Trophäen-Regal, Grimoire. Offen: tiefere Ausrüstungseffekte und weitere Item-Klassen.

- Zunächst kosmetische Ausrüstung aus lokal verfügbaren Assets entwickeln.
- Inventargegenstände versioniert speichern, migrieren und in Backups integrieren.
- Keine Paywalls, bezahlten APIs oder spielerischen Nachteile für Ausrüstungslosigkeit.

## Phase 6 – Dungeons — geplant

- Bestehende Quiz- und Bosskampfrunden zu optionalen, kapitelbezogenen Lernstrecken zusammenstellen.
- Pausen, App-Neustart, Offlinebetrieb und ausführliche Erklärungen zwischen Räumen unterstützen.
- Keine neuen Fragen oder mathematischen Inhalte ohne importierte Quelle erzeugen.

## Phase 7 – Charakterevolution — geplant

- Die Pixel-Art-Evolution an langfristige Lernaktivität und verständliche Meilensteine koppeln.
- Körperform, Kleidung, Ausrüstung, Aura, Animation und Umgebung als wiederverwendbare Asset-Stufen pflegen.
- Evolution darf den Lernfortschritt nicht zurücksetzen oder fällige Wiederholungen verändern.

## Phase 8 – Pet-/Begleiter-System — Asset-Produktion läuft (noch nicht im App-Code)

- **Erster Begleiter:** Astral-Katze (*Astral Cat*) mit mehreren Entwicklungsstufen (u. a. Evo 4 → Evo 5) und eigenen Animationen (Walk, Sprint, Bite, X-Slash, Level-Up, Extras) sowie Soundeffekten.
- **Vorhandene Roh-Assets (noch nicht im Repo):** Liegen aktuell im Google Drive unter `Axiom Astral Cat Assets` (7 ZIP-Pakete `01-axiom-godot-deploy.zip` bis `07-axiom-concepts-storyboards-part2.zip`, Evolutionsvideo/-Frames `cat-astral-evo4-auf-evo5-evolution.mp4` + Start-/End-Frames, Unterordner `Sounds` sowie `cat-astral-evo4-walk-8f.zip` mit `walk_sheet.png`, `walk_preview.gif`, `walk_rig_full.py` und `cat-astral-evo4-idle-8f.zip` mit `idle_sheet.png`, `idle_preview.gif`, `idle_rig_full.py`) sowie `CAT/dffdv-tiger-roar-loudly-193229.mp3`. Als Pipeline-Quelle gelten nur die verlustfreien PNGs und `evo4_shared_config.json`, nicht `cat-astral-evo4-start-frame.jpg`.
- **Maßgeblicher Asset-Stand:** Das Drive-Verzeichnis `Axiom Astral Cat Assets/_index/00_INDEX.md` ist die einzige Quelle für Dateilisten, Hashes und Freigabestatus; diese Roadmap dupliziert keine Hash-/Dateilisten. Stand 30.12.2026:
  - `evo4-sprint-drill` v1.0 – `APPROVED / FROZEN` (`frozen/evo4-sprint-drill/`)
  - `evo4-sprint-beam` v1.0.1 – `APPROVED / FROZEN` (`frozen/evo4-sprint-beam/`, 26 Frames, Variante B: Körper `158×106` + getrennter emissiver FX-Layer `320×106`)
  - `evo4-sprint-sphere` – `NEXT`
- **Begriffe:** `run` bezeichnet die reine Lauf-Animation (Fortbewegung). `run_1`/`run_2` (sowie `sprint_1`–`sprint_3`) sind dagegen **Attacken-Slots** des Movesets und keine Lauf-Animationen.
- **Drive-Ablage:** vorerst rein 2D (Sprite-Sheets, GIF-Vorschauen, `meta.json`, `.sha256`-Sidecars); keine 3D-/Godot-Projektdaten als Freeze-Artefakte.
- **Integration:** Begleiter-Zustand (freigeschaltete Pets, aktives Pet, Entwicklungsstufe/XP) versioniert in `game/rpg-state.js` und `axiom-backup-v1` speichern; Sprites und Sounds lokal unter `assets/` bzw. `game/audio/` einbinden und in `sw.js` für den Offline-Modus mitcachen.
- **Darstellung & Regeln:** Anzeige neben dem Hero auf der Startseite (`game/hero-home.js`) und optional in der Bossarena (`game/pixel-renderer.js`). Entwicklungen über Lernaktivität freischalten – ohne Lerninhalte zu sperren.
- **Sprite-Sheet-Pipeline & Standards (verbindlich):**
  - Keine fertigen Sprite-Sheets direkt per Bildgenerator erzeugen; Bildgeneratoren nur für ein einzelnes statisches Referenzbild (Seitenansicht rechts auf `#FF00FF`) nutzen.
  - Alle Animationen (`idle`, `walk` 8f/12f, `run` 12f (Lauf-Animation), `*-attack` 24f, `evolution` 36f) prozedural in Python (`Pillow` + `NumPy` + `math`) aus den **zerschnittenen Original-Teilen des Referenzbilds** (mit Keyframe-Bewegungsskizze als Vorlage) riggen, rendern und per QA prüfen (`158 × 106 px`, Bodenlinie `y = 95`, `Image.NEAREST`, Alpha strikt `0` oder `255`, `clipped == 0`, 1-px-Outline `#1C1526`/`#161020`, Export als `*-1row-rgba.png`, `*-1row-magenta.png`, `*-grid-rgba.png`, `*-solo.gif`, `*-keyframes.png`, `*-meta.json`).

## Versions- und Implementierungsstand

| Version | Phasen | Stand |
| --- | --- | --- |
| 2.4.0 | 0 und 1 | RPG-Grundlage und datengetriebene Weltkarte umgesetzt |
| 2.5.0–2.25.0 | 1 (Erweiterung) | Story-Reader, Kapitel-1-Storypaket, Grimoire (2.24.0) |
| 2.22.0–2.31.0 | 2 und 5 (teilweise) | Tages-Quests, Münzen, Shop, Tränke, Inventar/Loadout, Trophäen |
| 2.35.0–2.35.1 | – | Aktueller App-Stand (RPG-Layout „Mondschein-Archiv & Kupfer“, automatischer Cloud-Sync) |
| offen | 3, 4, 6, 7 | Geplant, noch nicht implementiert (Phase 7: nur Sprite-Stufen `lv1`–`lv10` vorhanden) |
| offen | 8 | Assets in Produktion im Drive (siehe `_index/00_INDEX.md`), keine App-Integration |

