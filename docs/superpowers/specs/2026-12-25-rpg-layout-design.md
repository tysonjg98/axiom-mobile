# Axiom Mobile – RPG-Layout-Redesign („Mondschein-Archiv & Kupfer“)

**Datum:** 2026-12-25  
**Zielversion:** `2.35.0` (SW-Cache: `axiom-mobile-2026-12-25-v66`)

## 1. Ziel & Motivation

Axiom Mobile erhält einen durchgängigen, mobilen 16-Bit-RPG-Look, der visuell zu Mira (lavendelfarbenes Haar, blau-goldener Umhang) und den Pixel-Art-Welten passt – ohne generische KI-Standardfarben (kein grelles Navy/Cyan) und ohne bestehende Lernfunktionen, `axiom-pack-v1`-Pakete oder gespeicherte Reviews zu verändern.

## 2. Farbwelt („Mondschein-Archiv & Kupfer“)

Durchgehendes dunkles RPG-Nacht-Theme über alle Ansichten (`Mein Hero`, `Lernen`, Quiz, Weltkarte, Story-Reader, Bosskampf, Lexikon/Grimoire, Einstellungen, Datenverwaltung):

- **Nacht-Canvas & Raster:** `#151624` mit feinem 16×16-px-Raster (`rgba(180, 175, 220, 0.055)`)
- **App-Header & Bottom-Nav:** `#0f101b` mit Kupfer-Trennlinie (`#8c6954`)
- **Haupt-Cards:** Rauchiges Schiefer-Indigo (`#222438`), 2-px-Kupfer-Rahmen (`#8c6954`), äußerer Schattenring (`#0c0d16`) und 4 goldene/ockerfarbene Pixel-Eckverzierungen (`#d9aa64`)
- **Innenflächen / Kacheln / Inputs:** `#1a1c2d` mit Rahmen `#544a63`
- **Typografie (WCAG-AA-Kontrast):** Primärtext `#f2eee6`, Sekundärtext `#b2b0c7`, Akzent-Label `#d9aa64`
- **Primäraktion:** Gedämpftes Arkan-Violett (`#6e5ca8`, Rand `#a799de`, weiße Schrift)
- **Sekundäraktion:** Schiefer-Button (`#2c2f47`, Kupfer-Rand `#8c6954`, `#eeeae2`)
- **Semantische Lernfarben:**
  - Richtig / Fortschritt: gedecktes Smaragdgrün (`#2e7d5e` / `#7ed9b4`)
  - Falsch / Warnung: gedecktes Rubinrot (`#9c3d49` / `#f5a6b0`)
  - XP-Balken: Verlauf `#877bc7` → `#d9aa64`

## 3. Struktur- & Layout-Entscheidungen

### App-Header
- Kompaktes Marken-Badge (`∴`) + `Axiom` + sichtbare Versionsnummer (`v2.35.0`) links, kompakter Status-Chip (`LVL X · Lokal/Offline`) rechts.
- Safe-Area-Insets (`env(safe-area-inset-top/left/right)`) bleiben erhalten.

### Mein Hero (verschlanktes erstes Fenster)
1. **Hero-Bühne (oben in der Haupt-Card):**
   - Interaktives 16:9-Pixel-Canvas (`#hero-pixel-canvas`) mit Mira in der Mitte.
   - 4 klare RPG-Badges: `LVL X` (oben links), Biom/Schauplatz (oben rechts), `STUFE X · ...` (unten links) und interaktiver `Antippen`-Hinweis bzw. Sprechblase (unten rechts).
2. **Hero-Profil & Fortschritt (direkt darunter in der Haupt-Card):**
   - Rang/Titel + Hero-Name + Umbenennen-Button (`✎`).
   - **Keine** Waffen-/Schild-Quick-Pills (`hero-gear-strip` / `hero-look-bar` mit Waffen/Schilden) mehr auf dem ersten Fenster – Ausrüstung wird ausschließlich im Inventar & Shop gewählt.
   - XP-Fortschrittsbalken mit aktuellem XP-Stand und Rest-XP bis zum nächsten Level.
   - 3-Spalten-Statistik-Kacheln: Fällige Wiederholungen, Trefferquote (%) und Richtig / Combo.
   - Lernziel-Zeile, primärer CTA (`Abenteuer fortsetzen`) und **ein** kompakter Button **„Inventar & Shop öffnen“** (mit Münz-Anzeige), der die vollständige Shop- & Inventar-Ansicht öffnet.
3. **Sekundär-Cards darunter (im neuen RPG-Stil):**
   - Tages-Quests, Trophäen-Regal (inkl. 3D-Inspektion), Fähigkeiten.
   - **Kein** Inline-Shop-Block mehr auf dem ersten Fenster (Shop & Inventar werden über den einen Button geöffnet).

### Inventar & Shop-Ansicht (`renderShopPage`)
- Erhält den vollständigen Mondschein-Archiv-&-Kupfer-Look: Münz-Anzeige oben rechts, Inventar-Slots und Item-Zeilen mit Pixel-Icon, Namen, Beschreibung sowie `Aktiv`-Badge bzw. Ocker-Gold-Kauf-Button.

### Bottom-Navigation (3 Tabs)
- `Mein Hero`, `Lernen`, `Einstellungen` mit gestochen scharfen 16×16-Pixel-Art-SVGs (`AxiomPixelIcons`, `shape-rendering="crispEdges"`), mindestens 50 px Touch-Höhe, `aria-current="page"` und hervorgehobenem aktivem Tab im Kupfer-/Ocker-Rahmen.

### Lern- & Einstellungsansichten
- Alle bestehenden Ansichten (`Lernen`-Hub, Quiz, Weltkarte, Story-Reader, Bosskampfarena, Lexikon/Grimoire, Einstellungen, Datenverwaltung) erben die neuen CSS-Design-Tokens und RPG-Card-Rahmen, damit beim Tab-Wechsel kein Hell/Dunkel-Bruch entsteht.

## 4. Ansatz & Abgrenzung

- **Gewählter Ansatz:** Zentrales CSS-Token- & RPG-Komponenten-System in `index.html` + gezielte HTML-Struktur-Anpassung in `game/hero-home.js` + 3 neue 16×16-Pixel-Nav-Icons in `game/pixel-icons.js`.
- **Warum kein externes CSS-Framework / keine PNG-Border-Images:** Keine externen Abhängigkeiten (Regel aus `AGENTS.md`), sofort offline-fähig, 100 % scharf auf Retina-/iOS-Displays und wartbar in den bestehenden Dateien.
- **Unberührt bleiben:** `axiom-pack-v1`-Import/Export, Spaced-Repetition-Reviews, `starter.json`, Audio-Manager, Cloud-Sync, Bosskampf-Regeln und alle bestehenden Hero-Sprites.

## 5. Verifikation & offene Punkte

- `tests/navigation.test.cjs` und `tests/hero-home.test.cjs` werden auf die neuen Header-Versions-, Pixel-Nav- und verschlankten Hero-Screen-Assertions angepasst.
- Pflicht-Checks vor Abschluss: `node --test tests/learning-packages.test.cjs` sowie die komplette Testsuite (`node --test tests/*.test.cjs`), JS-Syntax- und JSON-Validierung.
- Echte iOS-/Safari- und Offline-PWA-Tests können in dieser Umgebung nicht auf physischer Hardware ausgeführt werden und werden im Abschlussbericht klar benannt.
