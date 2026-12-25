# Axiom Mobile – RPG-Layout („Mondschein-Archiv & Kupfer“) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Vollständiger Mobile-First-Layout-Umbau von Axiom Mobile auf das durchgehende RPG-Design „Mondschein-Archiv & Kupfer“ (`v2.35.0`) inklusive verschlanktem Hero-Startscreen, Pixel-Bottom-Nav, Header-Version, Offline-Cache-Update und grünem Test-Set.

**Architecture:** Zentrales CSS-Token- & Kupfer-Rahmen-System (mit goldenen/ockerfarbenen 4-Ecken-Pixelverzierungen) in `index.html`, 3 neue 16×16-Pixel-Art-SVGs für die Bottom-Nav in `game/pixel-icons.js`, gezielte Verschlankung der Hero-Startseite (kein Inline-Shop, keine Waffen-/Schild-Pills, ein „Inventar & Shop öffnen“-Button) in `game/hero-home.js` sowie abgestimmte Tests in `tests/navigation.test.cjs` und `tests/hero-home.test.cjs`.

**Tech Stack:** Vanilla HTML5, CSS3 Custom Properties, ES2020 JavaScript, inline 16×16 Crisp-Edge SVGs, Node.js `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-25-rpg-layout-design.md`

## Global Constraints

- Bestehende Lerninhalte (`starter.json`, `axiom-pack-v1`-Import) und gespeicherte Reviews unverändert erhalten.
- Keine externen Abhängigkeiten hinzufügen; Offline-Fähigkeit nach dem ersten Laden bewahren.
- Mobile-First, Safari/iOS (`env(safe-area-inset-*)`, `-webkit-tap-highlight-color`), Tastaturbedienung (`:focus-visible`, `aria-current="page"`) und `prefers-reduced-motion` strikt beachten.
- Sichtbare Versionsnummer im App-Kopf (`v2.35.0`), `APP_VERSION='2.35.0'`, `APP_RELEASE='25. Dez. 2026'`, SW-Cache `axiom-mobile-2026-12-25-v66` und `CHANGELOG.md` aktualisieren.

## Review Focus

- Kontrast von Text, Formeln, Inputs und Selects auf dunklem Schiefer-Hintergrund (`#222438` / `#1a1c2d`) im Quiz, Lexikon, Story-Reader und in Einstellungen.
- Touch-Zielgrößen (`>= 44px`, Bottom-Nav `>= 50px`) und Safe-Area-Padding auf schmalen iPhone-Viewports (`<= 390px`).
- Rückwärtskompatibilität von `axiom-pack-v1`, `axiom-story-v1` und Backups (keine State-Schema-Änderungen).
- `hero-shop-open`-Flow: Ein Klick auf „Inventar & Shop öffnen“ öffnet die vollständige Shop- & Inventar-Seite inkl. Ausrüsten/Kaufen.
- Alle 25 Item-PNGs aus `items-manifest.json` existieren unter `assets/items/` und sind in `sw.js` gecacht.

---

### Task 1: Verschobene Waffen-/Schild-PNGs wiederherstellen
- **Files:** `assets/items/weapons/*.png` (aus `Neuer Ordner/` zurückkopieren bzw. `git checkout -- assets/items/weapons/`)
- **Verify:** `Test-Path assets/items/weapons/sword-wood.png` → `True`

### Task 2: Pixel-Nav-Icons in `game/pixel-icons.js` ergänzen
- **Files:** `game/pixel-icons.js`
- **Changes:** 3 neue 16×16-Grids `nav-hero`, `nav-learn`, `nav-settings` in `GRIDS` ergänzen (konsistente dunkle Outline `o`, Mondschein-Archiv-&-Kupfer-Palette).
- **Verify:** `node -c game/pixel-icons.js`

### Task 3: Durchgehendes RPG-Theme, Header-Version & Pixel-Bottom-Nav in `index.html`
- **Files:** `index.html`
- **Changes:**
  - `:root` Tokens auf „Mondschein-Archiv & Kupfer“ umstellen (`#151624` Raster-Canvas, `#222438` Cards, `#8c6954` Kupfer-Rahmen, `#d9aa64` Pixel-Ecken, `#6e5ca8` Primär-Violett, `#f2eee6` Primärtext, `#b2b0c7` Sekundärtext).
  - RPG-Card-Rahmen mit 4-Ecken-Pixelverzierungen (`.card::before`), klare dunkle Styling-Regeln für Quiz-Optionen, Lexikon, Story-Reader, Weltkarte, Bosskampf, Einstellungen, Inputs/Selects und Buttons.
  - Header um sichtbare Version (`<small class="header-version">v2.35.0</small>`) erweitern; `APP_VERSION='2.35.0'`, `APP_RELEASE='25. Dez. 2026'`.
  - Bottom-Navigation (`<nav class="nav">`) mit crisp 16×16-Pixel-Art-SVGs für `Mein Hero`, `Lernen`, `Einstellungen` und hervorgehobenem aktivem Tab im Kupfer-/Ocker-Rahmen.
- **Verify:** `node -e` Syntaxcheck auf eingebettetes `<script>` in `index.html`.

### Task 4: Verschlankte Hero-Startseite & Shop-Ansicht in `game/hero-home.js`
- **Files:** `game/hero-home.js`
- **Changes:**
  - Auf `Mein Hero` (`renderPage`): Waffen-/Schild-Quick-Pills (`gearStripHtml`, `lookBarHtml`) und die separate Inline-Shop-Card (`shopEntryHtml`) entfernen.
  - Direkt in der Haupt-Hero-Card nach dem primären CTA (`Abenteuer fortsetzen`) den kompakten Button **„Inventar & Shop öffnen“** (mit `data-action="hero-shop-open"`, Münz-Icon & aktuellem Münz-Stand) einbauen.
  - `renderShopPage` behält alle Inventar-Slots, Kategorien, `Aktiv`-Badges und Gold-Kauf-Buttons im neuen Mondschein-Archiv-&-Kupfer-Look.
- **Verify:** `node -c game/hero-home.js`

### Task 5: Offline-Cache (`sw.js`), `CHANGELOG.md` & Tests aktualisieren
- **Files:** `sw.js`, `CHANGELOG.md`, `tests/navigation.test.cjs`, `tests/hero-home.test.cjs`
- **Changes:**
  - `sw.js`: Cache-Version auf `axiom-mobile-2026-12-25-v66` erhöhen.
  - `CHANGELOG.md`: Eintrag für `2.35.0 — 25. Dezember 2026` ergänzen.
  - `tests/navigation.test.cjs` & `tests/hero-home.test.cjs`: Assertions auf Header-Version `v2.35.0`, Pixel-Nav-SVGs und verschlankten Hero-Screen (ein `Inventar & Shop`-Button, keine Waffen-Pills auf Startseite) aktualisieren.

### Task 6: Verifikation vor Abschluss (`verification-before-completion`)
- `node --test tests/learning-packages.test.cjs`
- `node --test tests/*.test.cjs`
- JS-Syntaxcheck für alle `game/*.js` und `sw.js`
- JSON-Validierung für `starter.json`, `manifest.webmanifest`, `examples/*.json`, `assets/**/*manifest*.json`
