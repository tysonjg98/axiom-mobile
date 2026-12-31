# Änderungsprotokoll

Wichtige Änderungen pro veröffentlichter Axiom-Version. Versionsnummern folgen `MAJOR.MINOR.PATCH`.

## 2.35.1 — 25. Dezember 2026

### Automatischer Cloud-Sync bei App-Start, Fokuswechsel & nach Spielstandsänderungen

- **Automatischer Abgleich beim Öffnen & Tab-/App-Wechsel (`index.html`):** Angemeldete Geräte gleichen beim App-Start, bei Rückkehr in den Vordergrund (`visibilitychange`, `focus`, `pageshow`), bei Wiederherstellung der Internetverbindung (`online`) sowie alle 60 Sekunden im aktiven Tab automatisch mit Supabase ab. Ausstehende lokale Änderungen werden zudem beim Wechseln in den Hintergrund (`visibilitychange`/`pagehide`) sofort gesendet und nach Änderungen nach 1,5 Sekunden hochgeladen.
- **Zuverlässigere Zeitstempel- & Konfliktbehandlung (`game/cloud-sync.js`, `index.html`):** Nutzt den effektiven Zeitstempel aus Cloud-Metadaten und lokalem Spielstand (`rpg.saves.slots.local.updatedAt`), synchronisiert `localUpdatedAt` nach Pulls/Merges sauber mit und informiert bei einem Hintergrund-Sync-Konflikt direkt per Hinweisbanner.
- **Offline-Cache & Tests (`sw.js`, `tests/cloud-sync.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-25-v69` und ergänzt Tests für automatischen Sync bei App-Start, Fokuswechsel, `online`-Event und Zeitstempel-Merge.

## 2.35.0 — 25. Dezember 2026

### Durchgehendes RPG-Layout („Mondschein-Archiv & Kupfer“) & verschlankte Hero-Startseite

- **Neues RPG-Nacht-Theme (`index.html`):** Durchgängiges Farb- und Rahmensystem im Stil *Mondschein-Archiv & Kupfer* (Tinten-Indigo-Raster-Canvas `#151624`, rauchige Schiefer-Cards `#222438`, Kupfer-Rahmen `#8c6954` mit ockerfarbenen 4-Ecken-Pixelverzierungen `#d9aa64`, gedämpftes Arkan-Violett `#6e5ca8` für Primäraktionen und warmweiße Kontrast-Typografie `#f2eee6`) über alle Ansichten (`Mein Hero`, `Lernen`, Quiz, Weltkarte, Story-Reader, Bosskampf, Lexikon/Grimoire, Einstellungen und Datenverwaltung).
- **Verschlankte Hero-Startseite (`game/hero-home.js`):** Entfernt die Waffen-/Schild-Quick-Pills und den separaten Inline-Shop-Block vom ersten Bildschirm. Im Mittelpunkt stehen nun die interaktive Hero-Bühne (`LVL`, Biom, Stufe, `Antippen`), Name/Rang, XP-Balken, 3-Spalten-Statistiken, der primäre Lern-CTA und **ein** kompakter Button **„Inventar & Shop öffnen“** (mit aktuellem Münzstand); die gesamte Ausrüstungs- und Kauf-Auswahl erfolgt gebündelt im Inventar & Shop.
- **Pixel-Bottom-Navigation & Header-Version (`index.html`, `game/pixel-icons.js`):** Ergänzt gestochen scharfe 16×16-Pixel-Art-SVGs (`nav-hero`, `nav-learn`, `nav-settings`) für die 3-Tab-Bottom-Navigation mit hervorgehobenem aktivem Tab im Kupfer-/Ocker-Rahmen sowie die sichtbare Versionsnummer (`v2.35.0`) direkt im App-Kopf.
- **Offline-Cache & Tests (`sw.js`, `tests/navigation.test.cjs`, `tests/hero-home.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-25-v68`, stellt alle 13 Waffen-/Schild-PNGs unter `assets/items/weapons/` sicher und prüft das neue RPG-Layout inkl. Barrierefreiheit automatisiert ab.

## 2.34.2 — 19. Dezember 2026

### Synthetische Musik-Tracks entfernt (nur noch 3 kuratierte Soundtracks)

- **Musikbibliothek bereinigt (`game/audio-manager.js`, `game/audio/`, `index.html`):** Entfernt die 9 synthetischen/generierten Stücke (*Weltkarte*, *Vergessene Ruinen*, *Kristallgebirge*, *Unterirdische Schmiede*, *Astrale Inseln*, *Geschichte*, *Bosskampf*, *Sieg*, *Niederlage*) vollständig aus der Musikauswahl, der Zufallswiedergabe und dem Ordner `game/audio/`. Es verbleiben ausschließlich die 3 echten Titel: *Fantasy Orchestral Theme*, *Getting a Haircut* (Purrple Cat) und *Baby Bear*.
- **Abwärtskompatibilität für bestehende Storys & Backups:** Alle bisherigen Szenen- und Regions-IDs (`world-map`, `region-*`, `story`, `boss`, `victory`, `defeat`) bleiben über `LEGACY_MUSIC_ALIASES` für importierte `axiom-story-v1`-Geschichten und Alt-Backups gültig und spielen sauber einen der 3 verbleibenden Soundtracks ab.
- **Offline-Cache & Tests (`sw.js`, `tests/audio-manager.test.cjs`):** Entfernt die 9 gelöschten MP3s aus dem Service-Worker-Cache (`axiom-mobile-2026-12-19-v65`, 458 Assets) und passt die Audio-Tests entsprechend an.

## 2.34.1 — 19. Dezember 2026

### Hintergrundmusik standardmäßig aktiv im Zufallsmodus

- **Standardmäßig Musik im Zufallsmodus (`game/audio-manager.js`, `index.html`):** Aktiviert die Hintergrundmusik ab dem ersten Öffnen der App standardmäßig (`music: true`, `musicMode: 'random'`). `attemptAutoStart()` startet beim Laden automatisch einen zufälligen Soundtrack (sofern der Browser Autoplay erlaubt); auf iOS Safari und restriktiven Browsern startet die Zufallswiedergabe nahtlos mit der allerersten Berührung oder Tasteneingabe (`pointerdown`, `touchend`, `click`, `keydown`).
- **Ausschalten über Einstellungen & einmalige Migration (`index.html`):** Bestehende lokale Spielstände mit der bisherigen Standard-Voreinstellung (`music: false`, `musicMode: 'auto'`) werden einmalig (`axiom.audio.default-random.v1`) auf Zufallsmusik umgestellt. Sobald die Hintergrundmusik unter **Einstellungen → Audio** deaktiviert wird, stoppt sie sofort und bleibt über Neustarts hinweg dauerhaft ausgeschaltet; explizite Backups werden ebenfalls respektiert.
- **Offline-Cache & Tests (`sw.js`, `tests/audio-manager.test.cjs`, `tests/learning-packages.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v64` und ergänzt Tests für Zufalls-Standardstart, `attemptAutoStart()`, einmalige Migration sowie dauerhaftes Ausschalten über die Einstellungen.

## 2.34.0 — 19. Dezember 2026

### Combo-gesteuerte Bewegungsstufen im Quiz (Gehen, Rennen, Sprinten) für alle Hero-Level

- **40 neue 24-Frame-Lauf- & Sprint-Spritesheets (`lv1`, `lv3`, `lv5`, `lv7`, `lv10` + Waffen-Varianten Axt/Bogen/Bumerang):** Jede einzelne Entwicklungsstufe des Helden besitzt nun abgestufte 24-Frame-Animationen für alle drei Geschwindigkeiten im exakten 16-Bit-Pixel-Stil der bestehenden Assets (mit sauberer Waffen-Trennung ohne doppeltes Schwert):
  - **Gehen (`walk`, Combo 0–2, 16 fps):** Ruhiger, gleichmäßiger Schritt und dezentes Mitschwingen.
  - **Rennen (`run`, ab Combo 3, 20 fps):** Höhere Schrittfrequenz, leichte Vorwärtsneigung, nach hinten wehende Haare und Umhang, dynamischeres Abfedern und feiner Bodenstaub.
  - **Sprinten (`sprint`, ab Combo 5, 24 fps):** Stark nach vorne gelehnte Haltung, explosive Sprung-/Flugphase, weit nach hinten flatternde Haare und Umhang, Staubwolken an den Füßen und Pixel-Speed-Streaks.
- **Quiz-Integration & Parallax-Tempo (`game/hero-sprites.js`, `game/pixel-renderer.js`, `index.html`):** Verknüpft die aktuelle Quiz-Combo (`0–2`, `3–4`, `5+`) direkt über `locomotionForCombo()` mit den passenden Hero-Animationen, beschleunigt das 3-Layer-Parallax-Scrolling (1,0× / 1,35× / 1,75×) samt Staub- & Speed-Partikeln und zeigt die aktive Geschwindigkeitsstufe in der Quiz-Hero-Leiste (`data-quiz-speed`).
- **Offline-Cache & Tests (`sw.js`, `tests/hero-sprites.test.cjs`):** Cacht alle 40 neuen Lauf-/Sprint-PNGs offline unter `axiom-mobile-2026-12-19-v63` und prüft alle 5 Hero-Stufen, Waffen-Varianten und Combo-Schwellen automatisiert ab.

## 2.33.0 — 19. Dezember 2026

### Eigene Hero-Pixel-Art-Assets für Axt, Bogen & Bumerang (kein doppeltes Schwert)

- **42 neue waffenspezifische Hero-Spritesheets (`assets/hero/weapons/{axe,bow,boomerang}/` & `assets/sprites/hero/lv{3,5,7,10}/`):** Ersetzt das eingebrannte Schwert vollständig durch die jeweils ausgerüstete Waffe im exakten 16-Bit-Stil und mit den unveränderten Proportionen der bestehenden Schwert-Assets (bestehende Schwert-Assets bleiben komplett unverändert).
- **Waffentypisches Trage- & Idle-Verhalten:**
  - **Axt (`axe`):** Kräftig gehalten und über die Schulter geschultert inkl. eigener Idle-Bewegung (`weapon-check.png`: Axt schultern, abstützen & Klingen-Glint).
  - **Bogen (`bow`):** Sauber in der vorderen Hand mit klar sichtbarer gespannter Sehne inkl. eigener Idle-Bewegung (`weapon-check.png`: Sehne anziehen, anvisieren & entspannen).
  - **Bumerang (`boomerang`):** Griffbereit in der Wurfhand inkl. eigener Idle-Bewegung (`weapon-check.png`: leicht hochwerfen, in der Luft drehen & mit Funken fangen).
  - Alle allgemeinen Idle-Bewegungen (`idle`, 24-Frame-`walk`, `look-around`, `sit-jump`, `ready-pose`) sowie alle Evolutionsstufen (`lv3`, `lv5`, `lv7`, `lv10` `idle` & 24-Frame-`walk`) tragen ausschließlich die gewählte Waffe ohne doppeltes Schwert.
- **Renderer-, Loader- & Offline-Integration (`game/hero-sprites.js`, `game/pixel-renderer.js`, `game/hero-home.js`, `sw.js`):** Löst waffenspezifische Hero-Sprites automatisch über `weaponType`/`weaponId` auf, unterdrückt bei geladenem nativen Waffen-Sprite das zusätzliche 32×32-Hand-Overlay (Schild-Overlay und Offline-Fallback bleiben erhalten) und cacht alle 42 neuen PNGs unter `axiom-mobile-2026-12-19-v62`.

## 2.32.1 — 19. Dezember 2026

### Feinschliff: iOS-Safari-Kompatibilität, Fokus-Barrierefreiheit & Boss-Canvas-Lesbarkeit

- **3D-Trophäen-Overlay für iOS Safari & Tastatur (`index.html`):** Ergänzt `-webkit-transform` und `-webkit-backface-visibility: hidden` gegen 3D-Compositing-Flackern, einen Farbfallback vor `color-mix()` für ältere iOS-Safari-Versionen, `overflow-y: auto` inkl. Safe-Area-Padding auf dem Backdrop sowie ein 44×44-px-Schließen-Ziel. Beim Öffnen springt der Fokus sauber in das Overlay, beim Schließen (`Schließen`, `Escape` oder Backdrop) kehrt der Fokus zur auslösenden Trophäe zurück; die Inspektions-Bühne lässt sich jetzt auch per Tastatur (`Enter`/`Leertaste`) aktivieren und deaktiviert bei `animations: false` bzw. `prefers-reduced-motion` die 3D-Neigung samt `touch-action: manipulation`.
- **Bosskampf-Canvas-Schadenszahlen bei `320×180` (`game/pixel-renderer.js`):** Versieht schwebende Canvas-Schadenszahlen mit abgedunkelter Hintergrund-Kapsel, 4-seitiger Pixel-Kontur, sicherem Rand-Clamping (`[26..294]`) sowie klarer Farbcodierung (Korallrot `#ff9e9e` bei Treffern gegen den Hero, Mint `#9cf7d8` bzw. Gold `#fff099` bei Treffern gegen den Boss).
- **Offline-Cache & Tests (`sw.js`, `tests/hero-home.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v61`, prüft den vollständigen Public-Build (`385` Assets inkl. `game/pixel-icons.js` und 201 Parallax-Layern, 0 fehlende/geleakte Dateien) und ergänzt automatisierte Tests für Fokus-Rückkehr, `trophy-inspect`-Stummschaltung, reduzierte Bewegung und Canvas-Kontrast.

## 2.32.0 — 19. Dezember 2026

### Interaktive 3D-Trophäen-Inspektion, Pixel-Art-SVGs & waffenspezifische Spezialangriff-Effekte

- **Crisp Pixel-Art-SVG-Modul (`game/pixel-icons.js`):** Liefert 16×16-Pixel-Art-SVGs mit `shape-rendering="crispEdges"` ohne externe Abhängigkeiten für alle 11 Trophäen (inkl. Wissens-Pokal, Boss-Krone, Combo-Flamme, Mathe-Foliant, Diamant-Schild), die Axiom-Goldmünze sowie Heil- und Fokustrank (jetzt direkt im Shop und in den Bosskampf-Trank-Buttons sichtbar).
- **Fancy Trophäen-Regal & 3D-Inspektions-Overlay (`game/hero-home.js`, `game/audio-manager.js`, `index.html`):** Freigeschaltete Trophäen schweben dezent im Regal und erhalten einen Gold-/Licht-Shimmer, während unverdiente Trophäen matt und abgedunkelt bleiben. Ein Tipp/Klick auf eine Trophäe öffnet ein kompaktes Inspektions-Overlay mit großer 3D-Ansicht (`rotateY`-Drehung + interaktives Neigen/Drehen per Touch oder Maus), Funkel-/Konfetti-Ausbruch, Licht-Sweep, optionalem Glanz-Soundeffekt (`trophy-inspect`), Motiv/Seltenheit, Freischalt-Bedingung und Freischalt-Datum (mit vollständigem `animations: false`- und `prefers-reduced-motion`-Schutz).
- **Waffenspezifische Spezialangriff-Effekte & Canvas-Trefferfeedback (`game/pixel-renderer.js`):** Ergänzt `resolveWeaponSpecialStyle` mit sechs eigenständigen prozeduralen 16-Bit-Effekten für alle Waffen im Spiel (`rune-wave`, `frost-lance`, `ember-cleave`, `astral-beam`, `arrow-volley`, `whirl-vortex`) sowie einem Canvas-Treffer-Flash und schwebenden Pixel-Schadenszahlen direkt in der Bosskampfarena.
- **Offline-Cache & Tests (`sw.js`, `tests/hero-home.test.cjs`, `tests/boss-combat.test.cjs`):** Cacht `game/pixel-icons.js` offline (`axiom-mobile-2026-12-19-v60`) und sichert Pixel-Art-SVGs, 3D-Trophäen-Inspektion, Freischalt-Datum, reduzierte Bewegungen und alle waffenspezifischen Spezialangriff-Stile per Test ab.

## 2.31.0 — 19. Dezember 2026

### Parallax-Hintergründe, Jahreszeiten & neue Biome (Smaragdtal & Glutturm)

- **Neue Biome & Metadaten (`game/pixel-assets.js`, `game/world-map.js`, `game/hero-home.js`, `game/learning-world.js`, `game/audio-manager.js`):** Registriert die neuen Welten `verdant-vale` (*Smaragdtal*) und `ember-spire` (*Glutturm*) mit passenden Farbpaletten, Wetter, Weltkarten-Stationen (Kapitel 5 & 6 bzw. Weltkarten-Rotation), Dungeon-Umgebungen, Audio-Zuordnung und Hindernis-Zuordnung. Alle 4 bestehenden Basis-Biome (`ruins`, `frostpeak`, `moonarchive`, `emberfoundry`) bleiben unverändert kompatibel.
- **3-Layer-Parallax-Loader & saisonale Tageszeiten (`game/hero-sprites.js`, `game/pixel-renderer.js`, `index.html`):** Bindet [`assets/backgrounds/backgrounds-manifest.json`](assets/backgrounds/backgrounds-manifest.json) sowie alle nahtlosen `320×180`-Parallax-Ebenen (`far`, `mid`, `ground` mit Geschwindigkeiten `0.15 / 0.45 / 1.0`) ein. Die 4 Basis-Biome passen sich automatisch an aktuelle Jahreszeit (`spring`, `summer`, `autumn`, `winter`) und Tageszeit (`morning`, `noon`, `evening`, `night`) an; `verdant-vale` und `ember-spire` nutzen ihre dedizierten 3-Layer-Biome. Im Quiz scrollen die Layer nahtlos beim Laufen des Helden, auf „Mein Hero“, Weltkarte und Arena driftet der ferne Hintergrund dezent – mit sauberem Fallback auf die prozeduralen Kulissen und voller Unterstützung für `prefers-reduced-motion` / `animations: false`.
- **Offline-Cache, Pages-Build & Tests (`sw.js`, `scripts/build_public_site.py`, `tests/*.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v59` (inkl. `backgrounds-manifest.json`, 201 Parallax-Layer-PNGs und gestaffeltem Batch-Precache für zuverlässige iOS-Safari-Installation), ergänzt `backgrounds-manifest.json` in der Pages-Whitelist und erweitert die Tests um Biom-Registrierung, Jahres-/Tageszeit-Auflösung und Parallax-Rendering in Quiz, Mein Hero und Weltkarte.

## 2.30.0 — 19. Dezember 2026

### Ausgerüstete Waffe & Schild sichtbar in der Hand auf „Mein Hero“

- **Waffen- & Schild-Übergabe in die Hero-Startseite (`index.html`, `game/hero-home.js`, `game/hero-sprites.js`, `game/hero-rpg.js`):** `heroPage()` übergibt nun `weaponId`, `weaponType`, `shieldId` und `hasShield` über `AxiomHeroRpg.equippedWeapon` / `equippedShield` an `mountPixelCanvas`; `AxiomHeroSprites` lädt die zugehörigen Pixel-Art-Item-Icons vor (`resolveItemIcon`, `preloadItemIcons`).
- **Synchrones Waffen-Overlay im Idle & beim Umhergehen (`game/pixel-renderer.js`):** Rendert die ausgerüstete Waffe (u. a. Bogen, Axt, Bumerang, Stab sowie freigeschaltete Spezial-Schwerter und Schilde) pixel-scharf direkt in der Hand des Helden – inklusive prozeduralem Pixel-Art-Fallback für Stab/Offline-Modus – und bewegt sie synchron mit der Atembewegung (`idle`), dem Spazier-Rhythmus (`walk`) und Posen mit. `prefers-reduced-motion` und `animations: false` bleiben respektiert.
- **Offline-Cache & Tests (`sw.js`, `tests/hero-sprites.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v58` und ergänzt Tests für Schwert, Bogen, Axt, Bumerang, Stab, Schild, synchrone Idle-Bewegung und die Live-Übergabe aus `heroPage()`.

## 2.29.4 — 19. Dezember 2026

### Sichtbarer & spürbarer Spezialangriff im Bosskampf

- **Spezialangriff-Choreografie & Energie-Effekte (`game/pixel-renderer.js`):** Trennt den Helden-Spezialangriff (`kind === 'special'`) in `resolveArenaChoreography` visuell klar von normalen Angriffen: goldene Auflade-Aura am Startplatz (`specialCharge`), schneller Energie-Dash mit Lichtstrahl (`slashBeam`), 1,35× vergrößertes waffenspezifisches Spezial-VFX samt markantem Pixel-Art-Slash-Bogen, Schockwellenring, 24 großen Funken (auch als vollwertiger Fallback ohne geladenes Spezial-PNG), stärkerem Boss-Treffer-Shake und kurzem Arena-Flash (`screenFlash`).
- **Deutliches Spezial-UI-Feedback & Priorisierung (`game/boss-ui.js`, `index.html`):** Zeigt beim ausgelösten Spezialangriff das hervorgehobene Schadens-Popup `⚡ SPEZIAL! KRIT! −XX LP`, ein goldenes `⚡ SPEZIALANGRIFF!`-Banner über der Arena, einen stärkeren Doppel-Screen-Shake (`.is-special-shaking`), goldenes Arena-Leuchten und einen intensiveren `is-crit`-Flash. Hero-Spezialangriffe werden in derselben Runde gegenüber Boss-Reaktionen priorisiert.
- **Offline-Cache & Tests (`sw.js`, `tests/boss-combat.test.cjs`):** Erhöht den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v57` und ergänzt automatisierte Tests für Spezial-Choreografie, Flash-/Banner-/Popup-Feedback und Priorisierung.

## 2.29.3 — 19. Dezember 2026

### Fix: Service-Worker-Update umgeht GitHub-Pages-HTTP-Cache & flüssige 60-FPS-Canvas-Schleife

- **Frische Assets bei jedem SW-Update (`sw.js`, `index.html`):** Behebt ein GitHub-Pages-Caching-Problem (`max-age=600`), bei dem `caches.addAll()` aktualisierte PNGs und Manifeste mit gleichem Dateinamen (z. B. `lv*/walk.png`, `home-walk.png`, `spritesheet-manifest.json`) aus dem 10-Minuten-HTTP-Browser-Cache in den neuen Service-Worker-Cache übernahm. `sw.js` (`axiom-mobile-2026-12-19-v56`) lädt jetzt beim Installieren alle `ASSETS` mit `{ cache: 'reload' }` frisch vom Server, liest bei `fetch` gezielt aus dem aktiven Versions-Cache und wird mit `{ updateViaCache: 'none' }` registriert.
- **Flüssige 60-FPS-Render-Schleife (`game/pixel-renderer.js`):** Reduziert die Frame-Drosselung in `mount()` von `42 ms` (~23 FPS) auf `16 ms` (~60 FPS), sodass die neuen 24-Frame-Laufanimationen (16 fps) exakt so weich und gleichmäßig laufen wie in der lokalen Vorschau.

## 2.29.2 — 19. Dezember 2026

### Aktualisierte 24-Frame-Laufanimationen & überarbeitete Pixel-Art-Assets

- **24-Frame-Laufanimationen (`assets/sprites/hero/lv{3,5,7,10}/walk.png`, `assets/hero/home-idle/home-walk.png`):** Aktualisiert alle Stufen-Laufanimationen (`lv3`, `lv5`, `lv7`, `lv10`) sowie das Home-Idle-Spazieren (`home-walk`) auf flüssige `4×6`-Spritesheets mit 24 Frames bei 16 fps inklusive aktualisiertem [`spritesheet-manifest.json`](assets/sprites/hero/spritesheet-manifest.json) und [`home-idle-manifest.json`](assets/hero/home-idle/home-idle-manifest.json).
- **Überarbeitete Einzelgrafiken:** Aktualisiert das Pixel-Art-Icon für den Arkanring (`assets/items/accessories/ring-arcane.png`) sowie die Treffer-Animation des Arkanen Tors (`assets/obstacles/arcane-gate/hit_hero.png`).
- **Offline-Cache (`sw.js`):** Erhöht die Service-Worker-Cacheversion auf `axiom-mobile-2026-12-19-v55`, damit installierte iPhone-PWAs die neuen Spritesheets und Manifeste zuverlässig neu laden.

## 2.29.1 — 19. Dezember 2026

### Fix: Quiz-Hindernis-Annäherung, Treffer-Bewegung & flüssige Animationen

- **Zeitbasis-Fix für Quiz & Bossarena (`game/pixel-renderer.js`):** Trennt den `requestAnimationFrame`-Takt (`homeNow`) sauber von `Date.now()`-Timestamps (`quizAnim.startedAt`, `action.at`), sodass `elapsedMs` im Live-Canvas nicht mehr auf `0` hängen bleibt und Sprite-Frames im Quiz und in der Bossarena flüssig durchlaufen.
- **Lebendige Hindernis-Choreografie im Quiz (`resolveQuizAdventureChoreography`):**
  - **Offene Frage (`from-idle`):** Das Hindernis kommt kontinuierlich von rechts (`296 px` → `198 px`) auf den Helden zu und schwebt danach lebendig weiter; der Held wechselt nach dem Aufbruch flüssig in den `walk`-Loop (auch auf `lv3`–`lv10`).
  - **Richtige Antwort (Nahkampf & Fernkampf):** Der Held fängt/zerstört das herankommende Hindernis (`smash` / `bomb` → `cleared`), feiert kurz und geht danach flüssig in die Weiterlauf-Animation (`walk`) über, während die Trümmer aus dem Bild scrollen.
  - **Falsche Antwort (mit/ohne Schild):** Das Hindernis rückt sichtbar zum Helden vor (`218 px` → `146 px`), löst den Treffer bzw. den Schildblock (`action-shield-block`) aus und prallt danach flüssig in den `idle`-Loop zurück, ohne auf einem Frame einzufrieren.
- **Offline-Cache & Tests (`sw.js`, `tests/hero-sprites.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v54` und sichert alle drei Quiz-Szenarien (offene Frage, Nah-/Fernkampf-Treffer, falsche Antwort mit/ohne Schild sowie Live-`mount()`-Frame-Fortschritt) per Test ab.

## 2.29.0 — 19. Dezember 2026

### Shop-Erweiterung, Waffen-Animationen, Projektile & Quiz-Hindernisse

- **Vollständiger Item-Shop & Inventar-Slots (`game/hero-rpg.js`, `game/rpg-state.js`, `game/hero-home.js`, `index.html`):** Integriert alle 25 Pixel-Art-Items aus [`items-manifest.json`](assets/items/items-manifest.json) (Schwerter, Äxte, Bögen, Bumerangs, Schilde, Mäntel, Roben/Rüstungen, Hüte/Stirnreife, Ringe, Amulette und Talismane) mit ausbalancierten Münzpreisen und echten `32×32`-Pixel-Art-Icons im Shop, im Inventar-Slot-Grid und in einer kompakten Ausrüstungsleiste direkt bei „Mein Hero“. Alle bisherigen Klingen-Skins (`blade-standard`–`blade-astral`), Käufe, Backups und Cloud-Sync-Spielstände bleiben 100 % kompatibel.
- **Waffen-Animationen & Projektile im Quiz und Bosskampf (`game/hero-sprites.js`, `game/pixel-renderer.js`, `index.html`):** Bindet alle 5 Waffentyp-Animationen (`attack-sword-thrust`, `attack-axe-smash`, `attack-bow-shot`, `attack-boomerang-throw`, `action-shield-block`) sowie die beiden Projektile (`projectile-arrow`, `projectile-boomerang-spin`) ein – inkl. Fernkampf-Flugbahn (Pfeil geradeaus, Bumerang hin & zurück), visueller Schildparade bei ausgerüstetem Schild und sauberem Fallback auf die bisherigen Hero-Animationen.
- **Quiz-Hindernisse im Adventure-Stil (`game/hero-sprites.js`, `game/pixel-renderer.js`, `index.html`):** Platziert passend zum Biome ein Hindernis aus [`obstacles-manifest.json`](assets/obstacles/obstacles-manifest.json) (`rune-stone`, `crystal-barrier`, `magma-totem`, `arcane-gate`) in der sticky Hero-Szene im Quiz. Richtige Antworten lassen den Hero mit seiner Waffe angreifen und das Hindernis über `smash` / `bomb` → `cleared` aus dem Weg räumen; falsche Antworten lassen das Hindernis `hit_hero` auslösen (mit Schildblock-Effekt bei ausgerüstetem Schild). `prefers-reduced-motion` und reduzierte Animationen werden vollständig respektiert.
- **Offline-Cache, Pages-Build & Tests (`sw.js`, `scripts/build_public_site.py`, `tests/*.test.cjs`):** Cacht alle 54 neuen Item-, Waffen-, Projektil- und Hindernis-Dateien offline (`axiom-mobile-2026-12-19-v53`), ergänzt `items-manifest.json` und `obstacles-manifest.json` in der Pages-Whitelist und sichert Item-Katalog, Inventar-/Slot-Logik, Waffen-Fallback und Quiz-Hindernis-Choreografie automatisiert per Test ab.

## 2.28.1 — 19. Dezember 2026

### Fix: Hero-Home-Idle auf allen Level-Stufen (`lv3`–`lv10`) & nach Antippen

- **Alle Level-Stufen lebendig animiert (`game/pixel-renderer.js`):** Behebt das Problem, dass Helden ab Level 3 (`lv3`, `lv5`, `lv7`, `lv10`) auf „Mein Hero“ im Idle fast nur stillstanden. Beim Spazieren (`walk-left`, `walk-right`) und Umschauen (`look-around`) wird jetzt die echte Stufen-Laufanimation (`walk.png`) mit deutlicherer Laufstrecke (`38 px`) genutzt; `sit-jump` spielt `special` (2×), `weapon-check` spielt `attack` (2×) und `ready-pose` spielt `victory` (2×).
- **Automatisches Zurückkehren nach Tap-/Quiz-Pose:** Nach dem Antippen des Heroes (`hero-tap`) oder nach einem Quiz-Übergang wird `sceneEffect` nun ab Frame 0 abgespielt und nach 1,4 s automatisch auf `idle` zurückgesetzt, statt die Idle-Schleife dauerhaft zu blockieren. Außerdem startet die erste Idle-Aktion nun bereits nach ~1,1 s statt erst nach 3,2–5,6 s.
- **Offline-Cache & Tests (`sw.js`, `tests/hero-sprites.test.cjs`):** Aktualisiert den Service-Worker-Cache auf `axiom-mobile-2026-12-19-v52` und ergänzt automatisierte Tests für Level-7-Home-Idle-Animationen sowie die Erholung nach einer Tap-Pose.

## 2.28.0 — 19. Dezember 2026

### Pixel-Art-Trophäen & Münz-Icon im Trophäen-Regal (`Mein Hero`)

- **11 Pixel-Art-Trophäen & Goldmünze (`assets/trophies/`):** Ergänzt detailreiche 32×32-Pixel-Art-Icons mit transparentem Hintergrund im einheitlichen Retro-Stil samt [`trophies-manifest.json`](assets/trophies/trophies-manifest.json) für alle 11 Meilensteine (u. a. Goldener Sternen-Orden, Blitz-Siegel, Combo-Flamme, Antiker Mathe-Foliant, Goldener Wissens-Pokal, Aufstiegs-Krone, Diamant-Schild, Kristall des Wachstums, Gekreuzte Sieger-Klingen, Frostwächter-/Boss-Meisterkrone, Quest-Medaille) sowie das Axiom-Münz-Icon (`coin.png`).
- **Trophäen-Regal & Silhouette-Effekt (`game/hero-rpg.js`, `game/hero-home.js`, `index.html`):** Bindet die pixel-scharfen Grafiken (`image-rendering: pixelated`) ins Trophäen-Regal und in die Münz-Badges ein; noch unverdiente Trophäen erscheinen als abgedunkelte Silhouette (`filter: brightness(0) opacity(0.25)`), bis sie freigeschaltet werden.
- **Offline-Caching & Tests (`sw.js`, `scripts/build_public_site.py`, `tests/hero-home.test.cjs`, `tests/hero-sprites.test.cjs`):** Cacht alle 12 Trophäen-/Münz-PNGs, das Trophäen-Manifest sowie die 4 neuen `walk.png`-Laufanimationen (`lv3`–`lv10`) offline (`axiom-mobile-2026-12-19-v51`) und prüft Assets, Silhouetten-CSS und Manifeste automatisiert per Test.

## 2.27.0 — 19. Dezember 2026

### Lebendige Idle-Animationen auf dem „Mein Hero“-Tab

- **5 neue Hero-Idle-Spritesheets (`assets/hero/home-idle/`):** Ergänzt transparente 16-Bit-Spritesheets im exakten Stil, Maßstab (`55 px`) und der Palette des Heroes samt [`home-idle-manifest.json`](assets/hero/home-idle/home-idle-manifest.json): **Spazieren nach links/rechts** (`home-walk.png`, 6 Frames), **Kurz hinsetzen & wieder aufspringen** (`home-sit-jump.png`, 8 Frames), **Waffe schultern/prüfen** (`home-weapon-check.png`, 6 Frames mit Klingen-Glanz), **Wachsam umsehen** (`home-look-around.png`, 6 Frames) und **Kurze Sieges-/Bereitschaftspose** (`home-ready-pose.png`, 6 Frames).
- **Zufällige Idle-Choreografie (`game/pixel-renderer.js`, `game/hero-sprites.js`, `game/hero-home.js`):** Löst auf dem `Mein Hero`-Tab alle paar Sekunden (3,2–5,6 s Pause, ohne direkte Wiederholung) zufällig eine der Idle-Bewegungen aus – inklusive sanftem Umhergehen auf dem Podest, flüssiger Rückkehr in die Basis-Idle-Pose, Stufen-Unterstützung für `lv1`–`lv10` sowie striktem Respektieren von `animations: false` und `prefers-reduced-motion`.
- **Offline-Caching & Tests (`sw.js`, `scripts/build_public_site.py`, `tests/hero-sprites.test.cjs`):** Cacht alle neuen Idle-Spritesheets und das Manifest offline (`axiom-mobile-2026-12-19-v50`), ergänzt die Pages-Whitelist und sichert alle 5 Animationen, die Choreografie und den `animations: false`-Schutz per Test ab.

## 2.26.0 — 19. Dezember 2026

### Waffenspezifische Spezialangriff-Effekte im Bosskampf

- **Pixel-Art-Effekt-Assets (`assets/effects/weapons/`):** Ergänzt 5 transparente 16-Bit-Effekt-Spritesheets (`576×72`, je 6 Frames à `96×72`) samt [`weapon-effects-manifest.json`](assets/effects/weapons/weapon-effects-manifest.json) für alle ausgerüstbaren Shop-Waffen: **Klinge der Ruinen** (`blade-standard`: smaragd-türkiser Runen-Energiehieb), **Kristallklinge** (`blade-crystal`: eisblaue Kristall-Frostsalve), **Glutklinge** (`blade-ember`: lodernde Feuer-Glutwelle), **Astralklinge** (`blade-astral`: violett-goldener Sternenstrahl & Kosmos-Blitz) sowie einen universellen **Fallback-Effekt** (`default`).
- **Bosskampf-Integration (`game/hero-sprites.js`, `game/pixel-renderer.js`, `index.html`):** Übergibt die aktuell ausgerüstete Waffe (`AxiomHeroRpg.equippedWeapon`) an die Bossarena, lädt das zugehörige Effekt-Spritesheet vor und spielt beim Auslösen von **„Spezialangriff“** automatisch die passende Pixel-Art-Effektanimation am Boss-Trefferpunkt ab (inkl. sicherem Fallback auf `default.png` bzw. prozedurale Funken im Offline- oder Reduced-Motion-Modus).
- **Offline-Caching & Tests (`sw.js`, `scripts/build_public_site.py`, `tests/hero-sprites.test.cjs`):** Cacht alle neuen Waffen-Effekt-Assets offline über den Service Worker (`axiom-mobile-2026-12-19-v49`), ergänzt die Pages-Whitelist und sichert Auflösung, Rendering und Fallbacks automatisiert per Test ab.

## 2.25.0 — 19. Dezember 2026

### Magische Fantasy-Überarbeitung: Algebra Kapitel 1 (Storypaket v1.1.0)

- **Durchgehender Fantasy-Handlungsbogen (`examples/algebra-kapitel-1-storypaket.json`):** Überarbeitet alle drei Kapitel-1-Geschichten (`1.1 Konstruierbarkeit mit Zirkel und Lineal`, `1.2 Algebraische Körpererweiterungen`, `1.3 Einfache Körpererweiterungen`, 24 Szenen, 11 Verständnisfragen) mit magischen Artefakten (Silberzirkel von Solis, Makelloses Lineal von Vael, Schale der Stille), wiederkehrender Gegenspielerin (**Vexira, die Mottenarchivarin**), dem **Kupferkoloss** am Schmelztiegel, dem tragischen **Würfelwächter** und spürbarer Heldenentwicklung von den Ruinen von Aurelia bis zum Pass ins Kristallgebirge.
- **Saubere Trennung von Abenteuer und Grimoire:** Atmosphärische, spannungsgeladene `narratorText`- und `dialogues`-Texte ohne Vorlesungssprache bei vollständig erhaltenen klausurrelevanten Inhalten in `mathematicalExplanation`, `formulas`, `application`, `source`, `lexiconRefs` und `quizRefs` – ergänzt um kuratierte `grimoireEntries` für zentrale Sätze (u. a. Quadratwurzeltürme, Gradformel/Zweierpotenzen, Minimalpolynom, Quadratur des Kreises, `K[X]/(f)`, Irreduzibilität, Kronecker, Unmöglichkeit der Würfelverdopplung) sowie lokale Szenen-`audio`-Cues.
- **Abwärtskompatible Versionierung & Updates:** Erhöht Paket- und Story-Versionen auf `1.1.0` bei unveränderten stabilen Story-, Szenen- und Fragen-IDs, sodass bestehende Spielstände und Fortschritte nahtlos erhalten bleiben.
- Aktualisiert Tests (`tests/chapter1-story-package.test.cjs` u. a.), Appversion (`2.25.0`), Service-Worker-Cache (`axiom-mobile-2026-12-19-v48`), `README.md` und `PROJECT_STATUS.md`.

## 2.24.0 — 19. Dezember 2026

### Grimoire (Buch der mathematischen Magie) & Story-Verknüpfung

- **Grimoire-Datenmodell & Kompatibilität (`game/story-system.js`, `game/rpg-state.js`, `game/story-controller.js`, `game/cloud-sync.js`):** Erweitert Story-Szenen optional um `grimoireEntries` (Titel, Formel, Satz/Aussage, Beweisidee, Beispiel, typischer Denkfehler, Quelle, `conceptId`) und extrahiert zusätzlich automatisch Grimoire-Einträge aus bestehenden `lexiconRefs`, `mathematicalExplanation` und `formulas`. Bestehende `axiom-story-v1`-Dateien bleiben ohne Änderung 100 % importierbar. Entdeckte Einträge werden idempotent in `state.rpg.grimoire.entries` gespeichert und bei Backup/Restore sowie Cloud-Sync-Merge erhalten.
- **Story-Reader-Integration (`game/story-ui.js`, `index.html`):** Zeigt in Szenen mit mathematischen Erkenntnissen eine kompakte Grimoire-Leiste (**„Ins Grimoire eintragen“ / „Im Grimoire öffnen“**), die auf Tipp sauber auf dem iPhone Definition/Satz, Formel, Beweisidee, Beispiel und typischen Denkfehler aufklappt – ohne den Story-Lesefluss zu überladen.
- **Grimoire-Ansicht im Lexikon & Schnellzugang auf Mein Hero (`index.html`, `game/hero-home.js`):** Ergänzt im **Lexikon** die Ansicht **✦ Grimoire** (durchsuchbare Sammlung aller im Abenteuer entdeckten Sätze, Runen/Begriffe und Formeln mit Direktlinks zu Lexikon und Geschichte) sowie einen `✦ Grimoire`-Schnellzugriff auf `Mein Hero`. **Alle Lexikon-Begriffe bleiben unter „Alle Begriffe“ jederzeit frei zugänglich.**
- Aktualisiert Tests (`tests/story-system.test.cjs`, `tests/learning-packages.test.cjs` u. a.), Appversion (`2.24.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v47`), `README.md` und `PROJECT_STATUS.md`.

## 2.23.0 — 18. Dezember 2026

### Münz-Währung (`coins`), automatische Münz-Belohnungen, Bosskampf-Tränke & erweiterte Trophäen-Logik

- **Münz-Währung & Speicherstand (`index.html`, `game/rpg-state.js`, `game/hero-rpg.js`, `game/cloud-sync.js`):** Erweitert `validHero` und `AxiomRpgState` abwärtskompatibel um `hero.coins` sowie synchronisierte `rpg.economy.coins`/`gold`, `rpg.inventory`, `rpg.loadout`, `rpg.dailyQuests.totalClaimed` und `rpg.achievements` (inkl. Cloud-Sync-Merge). Bestehende Backups ohne diese Felder erhalten sichere Standardwerte.
- **Automatische Münz-Belohnungen:** Vergibt Münzen für richtige Quiz- und Bosskampf-Antworten (`+3` bzw. `+5 🪙` bei fälligen Wiederholungen/Comebacks), Combo-Boni (`+2`/`+4`/`+6 🪙` ab Combo ×3/×5/×10), abgeschlossene Tages-Quests (`+25`/`+35`/`+45 🪙`) und besiegte Bosse (`+20`/`+35`/`+55`/`+85 🪙` je nach Schwierigkeit, einmalig pro Kampf-ID, sichtbar im Quiz-Feedback und Bosskampf-Siegesbanner).
- **Shop- & Trank-Mechanik (`game/hero-rpg.js`, `index.html`):** Reine Funktion `useBattlePotion` für Heiltrank (`+35 LP`) und Fokustrank (`+50 % Spezial`) im aktiven Bosskampf (inkl. Voll-Schutz und Inventar-Verbrauch) sowie Kauf mit Münz-Abzug und Doppelkauf-Schutz für Skins und Titel.
- **Erweiterte Trophäen-Meilensteine (`game/rpg-state.js`):** Schaltet alle 11 Meilensteine automatisch und dauerhaft frei, darunter **Erster Sieg**, **Boss-Bezwinger** (jeden Boss besiegt), **10er-Combo**, **50 Richtige**, **100 Richtige** und **Tages-Quest-Meister** (3 Tages-Quests).
- Aktualisiert Tests (`tests/learning-packages.test.cjs`, `tests/hero-home.test.cjs` u. a.), Appversion (`2.23.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v46`), `README.md` und `PROJECT_STATUS.md`.

## 2.22.0 — 18. Dezember 2026

### Mein Hero: Interaktion, Look-Schnellauswahl, Tages-Quests, Abenteurer-Shop & Trophäen-Regal

- **Doppelte Kapitel-Übersicht entfernt (`game/hero-home.js`):** Entfernt `chaptersMarkup` („Dein Training / Deine Lernbereiche“) von `Mein Hero`, während der zentrale Einstiegs-Button (**Abenteuer fortsetzen** bzw. **Lade hier die JSON-Datei hoch** im leeren Zustand) erhalten bleibt.
- **Mit dem Hero interagieren & Look-Schnellauswahl (`game/hero-home.js`, `game/hero-rpg.js`, `index.html`):** Beim Antippen der Hero-Szene (`data-action="hero-tap"`) reagiert die Figur mit Pose/Animation und kontextbezogener Sprechblase (XP bis zum nächsten Level, nächster Boss, fällige Wiederholungen, fertige Tages-Quests oder Motivationsspruch). Direkt beim Hero bietet eine kompakte Schnellauswahl-Leiste den sofortigen Wechsel freigeschalteter Waffen-Skins und Titel.
- **Tages-Quests (`game/hero-rpg.js`, `game/rpg-state.js`):** Zeigt 3 kompakte Tages-Quests aus dem echten Lern- und Kampfverlauf (*5 Fragen richtig beantworten*, *5er-Combo erreichen*, *1 Boss besiegen*) mit Fortschrittsbalken und Button zum Einsammeln der Münz-Belohnung (`rpg.economy.gold`).
- **Abenteurer-Shop & Trophäen-Regal (`game/hero-home.js`, `game/hero-rpg.js`, `index.html`):** Fügt auf `Mein Hero` den Zugang zum übersichtlichen **Abenteurer-Shop** (Unteransicht für Waffen-Skins, Titel und im Bosskampf einsetzbare Tränke) sowie das kompakte **Trophäen-Regal** (6 Errungenschaften als visuelle Trophäen-Kacheln) hinzu. Bestehende Backups bleiben über `rpg.loadout` und `rpg.dailyQuests` vollständig abwärtskompatibel.
- Aktualisiert Tests (`tests/hero-home.test.cjs`, `tests/navigation.test.cjs`, `tests/hero-progression.test.cjs`, `tests/learning-packages.test.cjs` u. a.), Appversion (`2.22.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v45` inkl. `./game/hero-rpg.js`), `README.md` und `PROJECT_STATUS.md`.

## 2.21.0 — 18. Dezember 2026

### Schlanker App-Header (Brand-Streifen) & Versionsanzeige in den Einstellungen

- **Schlanker Brand-Header (`index.html`):** Reduziert das vertikale Header-Padding (`calc(8px + env(safe-area-inset-top))` mit Safe-Area-Unterstützung), verkleinert Logo & Titel kompakt auf `∴ Axiom` links und zeigt rechts ein dezentes Status-Badge mit aktuellem Helden-Level und `Lokal`/`Offline`-Status (`#header-status`). Zahnrad und Versionsnummer wurden aus dem Header entfernt.
- **Versionsnummer & Release-Stand in den Einstellungen (`index.html`):** Zeigt `VERSION 2.21.0` und den Release-Stand (`18. Dez. 2026`) sauber in einer eigenen **Über Axiom**-Karte ganz unten in der Einstellungsübersicht an.
- Aktualisiert Tests (`tests/navigation.test.cjs`, `tests/audio-manager.test.cjs`, `tests/hero-progression.test.cjs`, `tests/learning-packages.test.cjs` u. a.), Appversion (`2.21.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v44`), `README.md` und `PROJECT_STATUS.md`.

## 2.20.0 — 18. Dezember 2026

### Navigation: Einstellungen in der unteren Leiste & Lexikon im Lernen-Tab

- **Untere Navigationsleiste (`.nav`, `game/navigation.js`, `index.html`):** Ersetzt den Tab „Lexikon“ in der unteren Navigationsleiste durch **„Einstellungen“** (Reihenfolge: *Mein Hero* · *Lernen* · *Einstellungen*) für direkten Daumenzugriff auf dem iPhone. Das redundante Zahnrad-Icon im Header entfällt, sodass es keinerlei doppelten Active-State- oder `aria-current`-Konflikt mehr gibt.
- **Lexikon als kompakter Schnellzugriff im „Lernen“-Tab (`game/learning-world.js`, `index.html`):** Integriert **Lexikon** mit Begriffsanzahl direkt im Lernen-Tab (`data-action="lexicon-open"`). Im Lexikon führt oben ein klarer **„← Lernen“**-Button zurück zum Lernen-Hub; alle bestehenden Zugänge aus Quiz (`Begriff nachlesen`), Story und Weltkarte bleiben vollständig erhalten.
- Aktualisiert Tests (`tests/navigation.test.cjs`, `tests/audio-manager.test.cjs`, `tests/quiz-persistence.test.cjs`, `tests/learning-packages.test.cjs` u. a.), Appversion (`2.20.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v43`), `README.md` und `PROJECT_STATUS.md`.

## 2.19.0 — 18. Dezember 2026

### Einstellungen › Datenverwaltung: Klare Untermenü-Struktur & aufgeräumte Import-Ansichten

- **Untermenü-Übersicht statt langer Liste (`game/navigation.js`, `index.html`):** **Einstellungen › Datenverwaltung** zeigt nun 5 übersichtliche Menü-Karten mit Pfeil (`Lernpaket importieren`, `Geschichten importieren`, `Installierte Lernpakete`, `Backup & Wiederherstellung`, `Account & Cloud-Sync`) inkl. aktuellem Status bzw. Anzahl. Jede Unteransicht bietet oben einen klaren **„← Datenverwaltung“**-Zurück-Button.
- **„Lernpaket importieren“ aufgeräumt:** Entfernt den verwirrenden Button „Kapitel-1-Geschichten direkt importieren“. Solange noch keine Lernpakete geladen sind, wird die Auswahl „Ergänzen vs. Ersetzen“ ausgeblendet; bei vorhandenen Paketen erklärt ein kompakter Hinweis in einfacher Sprache den Unterschied beider Modi.
- **„Geschichten importieren“ als eigene Unteransicht:** Bündelt den Story-JSON-Import, die Liste aller importierten Geschichten und optional ausklappbare Beispielgeschichten sauber in einer eigenen Unterseite.
- Aktualisiert Tests (`tests/learning-packages.test.cjs`, `tests/navigation.test.cjs`, `tests/chapter1-story-package.test.cjs`, `tests/cloud-sync.test.cjs` u. a.), Appversion (`2.19.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v42`), `README.md` und `PROJECT_STATUS.md`.

## 2.18.1 — 18. Dezember 2026

### Quiz-RPG-Fenster wieder sticky & sichtbare Vorwärtsbewegung beim Überlegen (alle Level-Stufen)

- **Sticky Quiz-RPG-Fenster (`index.html`):** Fixiert `.quiz-hero-stage.is-sticky` im aktiven Quiz wieder mit `position: sticky` oben am Bildschirm, damit die Hero-Szene beim Runterscrollen zu langen Fragen und Antwortoptionen jederzeit sichtbar bleibt.
- **Sichtbare Vorwärtsbewegung beim Überlegen (`game/pixel-renderer.js`):** Verstärkt den laufenden Parallax-/Bodenpfad inkl. Staubpartikeln während des Überlegens (`from-idle` / `walk`) und ergänzt für höhere Evolutionsstufen (`lv3`–`lv10`), die noch kein eigenes `walk.png` besitzen, eine dynamische Laufbewegung (Schritt-Bounce & leichtes Schwingen), sodass der Hero auf allen Leveln sichtbar vorwärts läuft.
- Aktualisiert Tests (`tests/hero-sprites.test.cjs` u. a.), Appversion (`2.18.1`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v41`), `README.md` und `PROJECT_STATUS.md`.

## 2.18.0 — 18. Dezember 2026

### Bosskampf-Überarbeitung: Sticky-Arena, lesbare Optionen, Sofort-Ablauf, Fancy-Effekte & gebündelte Auswertung

- **Sticky Bosskampf-Arena (`index.html`):** Fixiert die Bosskampf-Szene inkl. Lebenspunktebalken, Spezialleiste und Combo-Badge während des aktiven Kampfes oben am Bildschirm (`position: sticky` mit `safe-area-inset-top`), damit der Kampf beim Scrollen und Antworten jederzeit sichtbar bleibt. Auf dem Auswertungsbildschirm am Kampfende löst sich die Fixierung wieder für volle Lesefläche.
- **Lesbare Antwort-Optionen (A–D):** Gestaltet Einzel- und Mehrfachauswahl-Antworten im Bosskampf analog zum normalen Quiz als saubere, linksbündige, vollbreite Options-Karten mit klar getrenntem Buchstaben-Badge und Antworttext.
- **Sofortiger Kampfverlauf ohne Timer-Warten:** Nach Auswahl einer Antwort bricht die verbleibende Boss-Denkzeit sofort ab und der Kampf springt nahtlos zur nächsten Frage (bei falscher Antwort führt der Boss seinen Gegenzug unmittelbar aus). Während des Kampfes werden keine Einzelerklärungen mehr dazwischengeschoben.
- **Gebündelte Erklärungen & Sieges-/Niederlagen-Banner am Kampfende (`game/boss-ui.js`):** Alle im Kampf beantworteten Fragen werden gesammelt und am Kampfende unter einem klaren Sieges-/Niederlagen-Banner mit verdienten XP (`+X XP`), Trefferquote und LP-Endstand gebündelt mit eigener Antwort, richtiger Lösung, vollständiger Erklärung, Quelle und allen Antwortoptionen angezeigt.
- **Fancy-Effekte (barrierearm & `prefers-reduced-motion`-konform):** Schwebende Schadenszahlen (`−X LP`, `KRIT!`), kurzer Arena-Shake & Treffer-Flash, visuelle Spezial-Fortschrittsleiste mit Leucht-/Pulsier-Effekt bei 100 %, hervorgehobenes Combo-Badge ab Combo ×2/×3 sowie kurze Boss-Reaktionen als Sprechblase (z. B. bei `< 50 % LP`, Spezialangriff oder Combo-Serie).
- Aktualisiert Tests (`tests/boss-combat.test.cjs` u. a.), Appversion (`2.18.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v40` inkl. `./game/boss-ui.js`), `README.md` und `PROJECT_STATUS.md`.

## 2.17.0 — 18. Dezember 2026

### Kompakter Lernen-Tab, mitscrollendes RPG-Fenster, Weltkarte mit Accordion-Kapiteln & Direktstart

- **Leerer Erststart & `localStorage`-Fallback gehärtet:** Leere, Whitespace- oder literale `"null"`/`"undefined"`-Einträge im `localStorage` starten zuverlässig mit einem sauberen leeren Zustand (ohne Auto-Import des Startpakets und ohne Fehlermeldungsbanner) und zeigen auf `Mein Hero` den direkten Upload-Button **„Lade hier die JSON-Datei hoch“**.
- **Tab „Lernen“ kompakt ohne Dopplungen (`game/learning-world.js`):** Reduziert den Lernen-Tab auf kompakte Schnellzugriffe (**Fällige Wiederholungen starten**, **Freies Quiz**, ggf. **Laufendes Quiz fortsetzen** / **Bosskampf fortsetzen** / **Geschichte fortsetzen** sowie **Falsch beantwortete**) plus einen klaren Einstieg zur **Weltkarte** – ohne doppelte Dungeon- oder Bossarena-Ansicht.
- **Mitscrollendes RPG-Fenster im Quiz (`index.html`):** Entfernt `position: sticky` (`.quiz-hero-stage.is-sticky`), sodass die Hero-Szene im Quiz auf dem iPhone natürlich mit dem Seiteninhalt mitscrollt.
- **Weltkarte als Zentrale für vertiefende & spielerische Modi (`game/world-map.js`):** Verlegt Kurs-/Regionen-/Kapitel-Übersichten, mathematische Erklärungen, Geschichten, Trainingsmodi und die vollständige Bossarena (inkl. Kampfergebnissen) gebündelt in die Weltkarte. Die Kapitel-Orte auf der Weltkarte sind nun barrierefrei ein- und ausklappbar (Accordion/Toggle mit `aria-expanded`/`aria-controls`) und trennen Quiz- und Story-Fortschritt weiterhin strikt.
- **Direktstart beim Kapitelquiz (`index.html`):** Ein Klick auf **„Kapitelquiz starten“** (oder **„Fällige wiederholen“**) bei einem Kapitel auf der Weltkarte sowie **„Fällige Wiederholungen starten“** im Lernen-Tab startet das Quiz direkt ohne Umweg über den Quiz-Konfigurationsbildschirm (inkl. Vorlesungs-Scoping bei überlappenden Kapitelnummern und Schutzabfrage bei bereits laufendem Quiz).
- Aktualisiert Tests (`tests/learning-world.test.cjs`, `tests/world-map.test.cjs`, `tests/navigation.test.cjs`, `tests/hero-sprites.test.cjs`, `tests/learning-packages.test.cjs` u. a.), Appversion (`2.17.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v39`), `README.md` und `PROJECT_STATUS.md`.

## 2.16.0 — 18. Dezember 2026

### Vorkonfigurierter Standard-Cloud-Sync (Supabase)

- Hinterlegt die öffentliche Standard-Supabase-Verbindung (`https://dlgamamdhpweomaopwhz.supabase.co` + öffentlicher `sb_publishable_`-Key, kein `service_role`-Key) direkt als `DEFAULT_CONFIG` in `game/cloud-sync.js`.
- In **Einstellungen (⚙) → Datenverwaltung → Account & Cloud-Sync** stehen **E-Mail**, **Passwort**, **Anmelden**, **Registrieren** und **Magic-Link** nun sofort auf iPhone, iPad und PC bereit, ohne URL oder Key manuell eintippen zu müssen. Eine eigene Supabase-Verbindung bleibt optional unter „Erweitert: Eigene Supabase-Verbindung“ konfigurierbar.
- Offline-First-Verhalten, lokale Spielstände und volle Nutzbarkeit ohne Account bleiben unverändert erhalten.
- Aktualisiert Tests (`tests/cloud-sync.test.cjs`), Appversion (`2.16.0`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v38`), `README.md` und `PROJECT_STATUS.md`.

## 2.15.4 — 18. Dezember 2026

### Bugfix: Korrektes Hero-Level-Tier im Quiz (lv3–lv10)

- Behebt in `game/hero-sprites.js` (`resolveCandidates`), dass Quiz-spezifische Animations-IDs (`from-idle`, `correct-*`, `wrong-*`, `result-*`) bei höherstufigen Helden (`lv3`, `lv5`, `lv7`, `lv10`) immer auf die Level-1-Sprites aus `animation-catalog.json` zurückgefallen sind.
- Entwickelte Heldenstufen behalten nun im gesamten Quiz (Fragenstart, richtige/falsche Antwort mit 3× Loop und Ergebnis mit 5× Loop) sowie in Story und Arena konsistent ihre jeweilige Evolutionsstufe (`lv3`–`lv10`), während Level-1–2-Helden weiterhin alle 16 Basis-/Katalog-Animationen nutzen und Offline-Fallbacks erhalten bleiben.
- Übergibt das aktuelle Hero-Level an `preloadQuizAnimations(level)` in `game/hero-sprites.js` und `index.html`, damit die passenden Tier-Assets sofort vorgeladen werden.
- Ergänzt Level-7-Quiz-Verifikationstests in `tests/hero-sprites.test.cjs`, hebt die Appversion auf `2.15.4` und den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v37`.

## 2.15.3 — 18. Dezember 2026

### Leerer Erststart ohne Auto-Startpaket & direkter JSON-Upload-Button

- Startet bei leerem `localStorage` nun ohne automatischen Import des eingebetteten Startpakets (`questions.length === 0`).
- Zeigt im leeren Zustand auf dem Startscreen (`Mein Hero`, `game/hero-home.js`) den prominenten Button **„Lade hier die JSON-Datei hoch“** (`data-action="hero-import"`), der direkt den Datei-Dialog für den JSON-Import öffnet. Nach dem Hochladen eines Lernpakets mit Fragen bleibt die Ansicht direkt auf `Mein Hero`, der Upload-Button verschwindet und der reguläre Lern-Einstieg (**„Abenteuer fortsetzen“**) erscheint.
- Aktualisiert den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v36`, damit bestehende Installationen das geänderte `index.html` und `game/hero-home.js` zuverlässig neu laden, ergänzt einen automatisierten Test in `tests/learning-packages.test.cjs` und hebt die Appversion auf `2.15.3`.

## 2.15.2 — 18. Dezember 2026

### Bugfix: Vorlesungen im Quiz-Konfigurator sauber getrennt

- Behebt die Schlüsselkollision (`num:1.1`, `num:1.2`, …) im Quiz-Konfigurator (`learn()` in `index.html`) bei mehreren Vorlesungen mit gleicher Kapitelnummerierung (z. B. „Algebra“ und „Numerische Mathematik“).
- Gruppiert den Kapitelbaum über die neuen reinen Funktionen `buildQuizCourseTree`, `quizChapterKey`, `resolveSelectedChapterKeys` und `questionsForChapterKeys` analog zum Lexikon nach **Vorlesung → Hauptkapitel → Unterkapitel** mit eindeutigen vorlesungsbezogenen Schlüsseln, DOM-IDs und `data-chapter-values`.
- Erhält „Gesamtes Skript“, `indeterminate`-Zustände, Fragenzähler für Kategorie-/Poolfilter sowie volle Abwärtskompatibilität zu bestehenden `lastQuizSelection`-Einträgen und Backups.
- Ergänzt automatisierte Tests für zwei parallele Vorlesungen mit gleicher Kapitelnummerierung in `tests/chapter-selection.test.cjs`, hebt die Appversion auf `2.15.2`, den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v35` und aktualisiert `README.md` sowie `PROJECT_STATUS.md`.

## 2.15.1 — 18. Dezember 2026

### Bosskampf: 3-Phasen-Angriffs-Choreografie

- Ergänzt in `game/pixel-renderer.js` (`resolveArenaChoreography`) eine zeitbasierte 3-Phasen-Nahkampf-Choreografie (1,3 s Gesamtdauer über `action.at`):
  1. **Annäherung (`approach`, 380 ms):** Der Angreifer bewegt sich flüssig bis direkt vor den Gegner (Hero nutzt `walk`, Boss gleitet/springt dynamisch auf den Hero zu).
  2. **Direkter Schlag (`strike`, 540 ms):** Direkt am Gegner spielt der Angreifer `attack`/`special`, während der Verteidiger gleichzeitig `hit` (oder `defeat` bei K.o.) mit Treffer-Erschütterung und Partikeleffekt zeigt.
  3. **Rückzug (`retreat`, 380 ms):** Der Angreifer kehrt flüssig auf seine Ausgangsposition zurück und beide gehen sauber in `idle` (bzw. `victory`/`defeat` am Kampfende) über.
- Respektiert `prefers-reduced-motion` und reduzierte Animationen (sofortiger Zustandswechsel auf den Heimatpositionen ohne Laufbewegung), ohne Kampfregeln in `game/combat-rules.js` oder Dateien unter `assets/` zu verändern.
- Ergänzt automatisierte Tests für alle Phasen, K.o.-Übergänge und reduzierte Bewegung in `tests/boss-combat.test.cjs`, hebt die Appversion auf `2.15.1`, den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v34` und aktualisiert `README.md` sowie `PROJECT_STATUS.md`.

## 2.15.0 — 18. Dezember 2026

### Boss-Sprite-Assets & Kampfanimationen in der Arena

- Integriert über `game/hero-sprites.js` und `game/pixel-renderer.js` das Boss-Manifest (`assets/bosses/bosses-manifest.json`) sowie alle 18 Pixel-Art-Sprite-Sheets der drei Bosse (`frostwarden`, `mothscribe`, `ironmonger`, jeweils mit `idle`, `attack`, `special`, `dodge`, `hit`, `defeat`), ohne Dateien unter `assets/` zu verändern.
- Ergänzt lebendige, aufeinander abgestimmte Kampfanimationen in der Bossarena:
  - Bei richtiger Antwort greift der Hero an (`attack` / `special`) und der Boss reagiert mit `hit` (bzw. `defeat` bei Sieg, bleibt auf der Niederlage-Pose liegen).
  - Bei falscher Antwort oder Boss-Treffer spielt der Boss `attack` bzw. `special` ab und der Hero reagiert mit `hit`; bei Boss-Fehlschlag zeigt der Boss `dodge`.
  - Im Wartezustand nutzen beide `idle`, am Kampfende `victory` / `defeat` (Hero) bzw. `defeat` / `special` (Boss).
  - Fällt bei noch nicht geladenen oder offline fehlenden Boss-Bildern nahtlos auf die prozeduralen Boss-Sprites zurück und respektiert `prefers-reduced-motion` sowie die App-Animationseinstellung.
- Nimmt `assets/bosses/bosses-manifest.json` und alle 18 Boss-PNGs vollständig in den Service-Worker-Cache (`axiom-mobile-2026-12-18-v33`) und den GitHub-Pages-Build (`scripts/build_public_site.py`) auf.
- Ergänzt automatisierte Boss-Sprite- & Kampfanimations-Tests in `tests/hero-sprites.test.cjs`, hebt die Appversion auf `2.15.0` und aktualisiert `README.md` sowie `PROJECT_STATUS.md`.

## 2.14.2 — 18. Dezember 2026

### Story-Reader: Sticky-Szene beim Scrollen

- Fixiert den Story-Canvas (`.story-canvas-frame`) oben im Story-Reader per `position: sticky` (mit `env(safe-area-inset-top)`, `z-index: 4`, kompakten mobilen Höhen bis `118px`, `object-position: center 75%` und dezentem Rahmen/Schatten), sodass der animierte Hero beim Runterscrollen zu Text und Verständnisfragen auf dem iPhone sichtbar bleibt.
- Aktualisiert Tests (`tests/hero-sprites.test.cjs`), Appversion (`2.14.2`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v32`) und `PROJECT_STATUS.md`.

## 2.14.1 — 18. Dezember 2026

### Story-Reader: Lebendige Hero-Animationen

- Ergänzt lebendige Hero-Animationen im Story-Reader (`game/story-ui.js`, `game/pixel-renderer.js`, `index.html`) mit den vorhandenen Sprite-Assets (`lv1`–`lv10` inkl. prozeduralem Fallback):
  - Kurze `walk`-Einlaufanimation beim Öffnen und Wechseln von Szenen mit nahtlosem Übergang in `idle`.
  - Reaktionsanimationen bei Verständnisfragen in Geschichten (`correct-*` bei richtigen, `wrong-*` bei falschen Antworten, jeweils 3× Loop wie im Quiz).
  - Kurze Sieges-/Ergebnis-Animation (`result-heroic-victory`, Fallback auf stufenabhängiges `victory`) beim Abschluss einer Geschichte.
  - Zeigt den Hero auch dann auf der Bühne, wenn eine Szene sonst nur einen einzelnen NPC aufführt, und respektiert weiterhin `prefers-reduced-motion` sowie die App-Animationseinstellung.
- Ergänzt automatisierte Story-Animationstests in `tests/hero-sprites.test.cjs`, aktualisiert die Appversion auf `2.14.1`, den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v31` sowie `PROJECT_STATUS.md`.

## 2.14.0 — 18. Dezember 2026

### Optionaler Account & Offline-First Cloud-Sync (Erweiterung Phase 1)

- Ergänzt das optionale, abhängigkeitsfreie Sync-Modul `game/cloud-sync.js` (`AxiomCloudSync`) auf Basis der Supabase Auth REST API (`/auth/v1/*`) und PostgREST (`/rest/v1/axiom_saves`) mit strikter Row Level Security (`auth.uid() = user_id`). Ohne Account bleibt Axiom weiterhin zu 100 % lokal und offline nutzbar.
- Fügt einen kompakten Bereich **Account & Cloud-Sync** in **Einstellungen (⚙) → Datenverwaltung** hinzu: lokale Konfiguration von Supabase-URL und öffentlichem `anon`/publishable-Key (geheime `service_role`-/`sb_secret_`-Keys werden aktiv abgewiesen), Anmeldung/Registrierung per E-Mail + Passwort oder Magic-Link, Statusanzeige, Offline-Warteschlange und Abmelden ohne Verlust lokaler Daten.
- Implementiert deterministische, verlustfreie Merge- und Konfliktregeln (`mergeStates`, `mergeReview`, `mergeStoryProgressEntry`, `detectConflict`): beim ersten Login mit bestehendem Spielstand oder bei konkurrierenden Offline-Änderungen wird nichts stillschweigend überschrieben; stattdessen stehen **Zusammenführen (Empfohlen)**, **Lokal behalten & hochladen** und **Cloud-Stand übernehmen** samt Vorschau zur Auswahl.
- Bereitet Gold (`rpg.economy.gold`) und Inventar (`rpg.inventory`) im versionierten RPG-Zustand (`game/rpg-state.js`) vor, sodass sie nahtlos mitgespeichert, im Backup enthalten und in der Cloud synchronisiert werden.
- Dokumentiert Architektur-, Sicherheits- & Kostenprüfung sowie das vollständige Supabase-SQL- & RLS-Setup in `CLOUD_SYNC_SETUP.md` (automatisch im GitHub-Pages-Dokumentationsbuild über `scripts/build_public_site.py` enthalten).
- Ergänzt umfassende automatisierte Unit-Tests in `tests/cloud-sync.test.cjs`, hebt die Appversion auf `2.14.0` und den Service-Worker-Cache (`sw.js`) auf `axiom-mobile-2026-12-18-v30` (inkl. `./game/cloud-sync.js`).

## 2.13.0 — 18. Dezember 2026

### Vollständige Hero-Sprite-Assets (LV1–LV10 & alle Quiz-Animationen)

- Integriert die nun vollständig vorhandenen Hero-Sprite-Sheets der Stufe `lv10` (`lv10/special.png`, `lv10/hit.png`, `lv10/victory.png` zusätzlich zu `lv10/idle.png` und `lv10/attack.png`) sowie das aktualisierte `assets/sprites/hero/spritesheet-manifest.json` (`complete: true`). Alle 5 Evolutionstufen (`lv1`, `lv3`, `lv5`, `lv7`, `lv10` — 27 PNGs) und alle 16 Katalog-Animationen (`idle`, `walk`, `from-idle`, 5× `correct-*`, 5× `wrong-*`, 3× `result-*`) sind vollständig angebunden, ohne Dateien unter `assets/` zu verändern.
- Ergänzt `preloadQuizAnimations()` und `tierMeta()` in `game/hero-sprites.js`, sodass Quiz-Reaktionen/-Ergebnisse und die jeweils aktuelle Evolutionstufe vorab geladen werden und ohne Flackern starten.
- Verbessert die Bosskampf-Animationen in `game/pixel-renderer.js`: Bei Boss-Treffern spielt der Hero nun automatisch `hit` seiner Stufe ab, und beim Sieg läuft `victory` sauber 3× durch, bevor der Hero in `idle` ruht.
- Behält die 3×-Wiederholung bei Quiz-Reaktionen, 5×-Wiederholung bei Quiz-Ergebnissen, die kompakte sticky Hero-Darstellung im Quiz, den animierten Hero im Abenteuer-/Lernreiter, die saubere Fallback-Kette (`lv10 → lv7 → lv5 → lv3 → lv1 → prozedural`) sowie die Respektierung von `prefers-reduced-motion` vollständig bei.
- Nimmt alle 43 Hero-Sprite-PNGs und beide Manifest-JSONs vollständig in den Service-Worker-Cache (`axiom-mobile-2026-12-18-v29`) und den GitHub-Pages-Build (`scripts/build_public_site.py`) auf.
- Aktualisiert Tests (`tests/hero-sprites.test.cjs` prüft nun alle 43 PNGs auf Festplatte und in `sw.js` sowie sämtliche Stufen `lv1`–`lv10`), Appversion (`2.13.0`), `README.md` und `PROJECT_STATUS.md`.

## 2.12.3 — 18. Dezember 2026

### Animierter Hero im Abenteuer-/Lernreiter

- Zeigt den animierten Hero (`idle` inkl. Level-Stufen `lv1`–`lv10` und prozeduralem Fallback) nun direkt in der Dungeon-/Weltkarten-Szene (`scene: 'map'`) im Reiter „Lernen“ sowie auf der Weltkarte auf der jeweils aktiven Station, passend zur gewählten Umgebung/Region.
- Respektiert `prefers-reduced-motion` und die App-Animationseinstellung und hält die Darstellung auf dem iPhone ohne zusätzliche Höhe kompakt.
- Aktualisiert Tests (`tests/hero-sprites.test.cjs`), Appversion (`2.12.3`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v28`) und `PROJECT_STATUS.md`.

## 2.12.2 — 18. Dezember 2026

### Quiz-Ergebnis-Animation 5× abspielen

- Spielt alle Quiz-Ergebnis-Animationen (`result-legendary-victory`, `result-heroic-victory`, `result-rise-again`) in `game/hero-sprites.js` und `index.html` nun 5× hintereinander ab (`RESULT_REPEAT_COUNT = 5`), bevor der Hero in `idle` übergeht. Reduzierte Animationen / `prefers-reduced-motion` zeigen weiterhin eine ruhige statische Pose.
- Aktualisiert Tests (`tests/hero-sprites.test.cjs`), Appversion (`2.12.2`), Service-Worker-Cache (`axiom-mobile-2026-12-18-v27`) und `PROJECT_STATUS.md`.

## 2.12.1 — 18. Dezember 2026

### Quiz-Hero-Szene: 3× Reaktions-Loop & Sticky-Ansicht

- Spielt Reaktionsanimationen auf richtige (`correct-*`) und falsche (`wrong-*`) Antworten in `game/hero-sprites.js` und `game/pixel-renderer.js` nun standardmäßig 3× hintereinander ab, bevor der Hero zurück in `idle` wechselt. Reduzierte Animationen / `prefers-reduced-motion` zeigen weiterhin eine ruhige statische Pose.
- Fixiert die kompakte Quiz-Hero-Szene während aktiver Fragen oben im Quiz-Container (`position: sticky` mit `env(safe-area-inset-top)`, `z-index: 4`, optimiertem Crop `object-position: center 75%` und dezentem Rahmen/Schatten), sodass der Hero auf dem iPhone auch beim Scrollen zu den Antwort-Buttons sichtbar bleibt, ohne Touch-Ziele zu verdecken.
- Aktualisiert die sichtbare Appversion auf 2.12.1, den Service-Worker-Cache auf `axiom-mobile-2026-12-18-v26` sowie die automatisierten Tests in `tests/hero-sprites.test.cjs`.

## 2.12.0 — 18. Dezember 2026

### Hero-Sprite-Assets & Quiz-Animationen (Phase 5)

- Integriert über das neue Modul `game/hero-sprites.js` die vorhandenen Pixel-Art-Hero-Sprite-Sheets aus `assets/hero/` (`animation-catalog.json`) und `assets/sprites/hero/` (`spritesheet-manifest.json`, Evolutionstufen `lv1`, `lv3`, `lv5`, `lv7`, `lv10`), ohne bestehende Dateien unter `assets/` zu verändern.
- Ergänzt eine mehrstufige Fallback-Kette (`lv10 → lv7 → lv5 → lv3 → lv1 → prozeduraler Hero` in `game/pixel-renderer.js`), sodass fehlende Animationen höherer Stufen (z. B. `lv10` `special`/`hit`/`victory`) oder nicht geladene Offline-Bilder fehlerfrei abgefedert werden.
- Zeigt in jedem laufenden Quiz eine kompakte, iPhone-taugliche Hero-Szene (`#quiz-hero-canvas`, `scene: 'quiz'`) mit Laufanimation (`from-idle → walk`), dynamischen Reaktionen auf richtige Antworten (`correct-*`), motivierenden Reaktionen auf falsche Antworten (`wrong-*`) sowie Ergebnis-Animationen am Quiz-Ende (`result-legendary-victory`, `result-heroic-victory`, `result-rise-again`). Reduzierte Animationen und `prefers-reduced-motion` werden berücksichtigt.
- Nutzt die neuen stufenabhängigen Hero-Sprite-Sheets nahtlos auch auf der Hero-Startseite, im Bosskampf und im Story-Reader mit pixelgenauem Anker-Flip (`imageSmoothingEnabled = false`).
- Ergänzt alle Runtime-Sprite-PNGs, die beiden JSON-Manifeste und `./game/hero-sprites.js` im Service-Worker-Cache (`axiom-mobile-2026-12-18-v25`) sowie in der Pages-Whitelist (`scripts/build_public_site.py`, ohne lokale Preview-/Handoff-Dateien).
- Aktualisiert die sichtbare Appversion auf 2.12.0. Alle 121 automatisierten Tests in `tests/*.test.cjs` (inkl. 6 neuer Tests in `tests/hero-sprites.test.cjs`) bestehen; echte iPhone-/Safari- und Offline-Tests stehen weiterhin auf einem Gerät aus.

## 2.11.1 — 18. Dezember 2026

### iOS-Lautstärkesteuerung und AudioManager-Korrektur (Phase 4)

- Behebt das unwirksame Regeln der Musiklautstärke auf dem iPhone in `game/audio-manager.js`:
  - **Ursache:** Auf iOS/iPadOS hatte `preferNativeMusic` die Musik pauschal über ein direktes `HTMLAudioElement` (`new Audio()`) abgespielt. iOS Safari ignoriert `HTMLMediaElement.volume` (schreibgeschützt `1.0`). Zudem brach `applyVolumes()` vor dem nativen Zweig ab, solange noch kein `AudioContext` existierte, und setzte `nativePlayer.muted` bei Lautstärke `0` nicht.
  - **Lösung:** Der bestehende `AudioManager` nutzt nun auch auf iPhone/iPad primär die Web Audio API mit getrennten `GainNode`-Bussen (`musicBus`, `effectsBus`, `dialogueBus`), synchronem Stille-Buffer-Unlock und automatischer Wiederherstellung unterbrochener iOS-`AudioContext`-Zustände (`interrupted`). Falls ein nativer Player als Fallback genutzt wird, wird er über `createMediaElementSource()` auf `musicBus` geroutet bzw. ohne Web Audio sauber über `muted`/`volume` gesteuert.
- Lautstärke `0 %` schaltet Musik, Effekte und Dialogsounds jeweils vollständig stumm (inkl. Stummschaltung von Effekten und Testton bei `effectsVolume === 0`).
- Verbessert die Lautstärke-Slider-Handler in `index.html`: Änderungen auf `input` und `change` aktualisieren sofort die Ausgabe und speichern dauerhaft im `localStorage`, ohne laufende Quizze zu unterbrechen. Lautstärken bleiben bei Songwechseln sowie nach Pausieren und Fortsetzen erhalten; überlappende Hintergrundmusiken werden verhindert.
- Aktualisiert die sichtbare Appversion auf 2.11.1 und den Service-Worker-Cache auf `axiom-mobile-2026-12-18-v24`.
- Alle 115 automatisierten Tests in `tests/*.test.cjs` (inkl. 4 neuer iOS-Lautstärke- und Regressions-Tests in `tests/audio-manager.test.cjs`) bestehen; ein echter Gerätetest auf dem iPhone (Safari & installierte PWA) steht noch aus.

## 2.11.0 — 18. Dezember 2026

### Zentrale Lernwelt (Phase 3)

- Gestaltet den Reiter **Lernen** über das neue Modul `game/learning-world.js` als zentrale Lernwelt mit drei klar geordneten Bereichen:
  1. **Dungeon – Kapitel lernen** (ganz oben, prominent mit `320×180`-Pixel-Art-Bühne): leitet dynamisch aus importierten Paketen die Struktur *Vorlesung → Hauptkapitel (Dungeon) → Unterkapitel (Station)* ab, ohne fest codierte Algebra-Voraussetzungen und ohne Inhaltssperren. Jeder Dungeon besitzt einen eigenen Namen, eine passende Umgebung und direkten Zugang zum Kapitelboss; jede Station bietet Fantasy-Geschichte, mathematische Erklärungen (`data-concept`), Lexikon, Kapitelquiz, fällige Wiederholungen sowie getrennt ausgewiesenen Quiz- und Story-Fortschritt (gelesene Geschichten erzeugen keine unbelegte mathematische Beherrschung).
  2. **Bossarena**: integriert Vorlesungs-, Kapitel-, Boss- und Schwierigkeitsauswahl, direkten Kampfstart, die vollständige Bosskampf-Konfiguration sowie bisherige abgeschlossene Kampfergebnisse (`rpg.battleHistory`, idempotent und abwärtskompatibel zu älteren Backups). Die Kampfmechanik bleibt unverändert.
  3. **Freies Training**: erhält sämtliche Optionen des Quiz-Konfigurators, ergänzt Schnellzugänge zu fälligen Wiederholungen und zuletzt falsch beantworteten Fragen und bereitet einen optionalen Slot für den zukünftigen *Adventure Mode* (ohne Animationen) vor. Klassische Quizze bleiben jederzeit ohne Bosskampf oder Geschichte nutzbar.
- Korrigiert zusätzlich in `game/world-map.js` die getrennte Darstellung von Quiz- und Story-Fortschritt, sodass Story-Abschlüsse keine mathematische Kapitelfestigung vorspiegeln.
- Aktualisiert die sichtbare Appversion auf 2.11.0 und den Service-Worker-Cache auf `axiom-mobile-2026-12-18-v23` (inkl. `./game/learning-world.js`).
- Alle 111 automatisierten Tests in `tests/*.test.cjs` (inkl. 6 neuer Tests in `tests/learning-world.test.cjs`) bestehen; echte iPhone-/Safari- und Offline-Tests stehen weiterhin auf einem Gerät aus.

## 2.10.0 — 18. Dezember 2026

### Hero-Startseite (Phase 2)

- Gestaltet **Mein Hero** über das neue Modul `game/hero-home.js` als atmosphärische, kompakte Fantasy-RPG-Startseite mit prominenter Pixel-Art-Bühne im oberen Bildschirmbereich, Idle-Animation und dynamischem Biome-Hintergrund aus dem aktuellen Weltkartenfokus.
- Erweitert `game/pixel-renderer.js` um eine abwärtskompatible Sprite-Sheet-Schnittstelle (`registerSpriteSheet`, `resolveSpriteFrame`), damit separat erzeugte Sprite Sheets später ohne Renderer-Umbau integriert werden können; ohne externe Sheets bleiben die bestehenden lokalen Pixel-Art-Assets aktiv.
- Ermöglicht einen frei wählbaren, jederzeit änderbaren **Charakternamen** direkt auf der Hero-Startseite sowie unter **Einstellungen → Charakter**. Der Name wird lokal und im Backup (`hero.name`, `rpg.character.name`) gespeichert und erscheint auch in Bosskämpfen und in Geschichten (bei generischen Hero-Dialogzeilen). Bestehende Spielstände und Backups ohne Namen bleiben kompatibel.
- Zeigt auf Basis echter Spielstandsdaten Charaktername, Level, RPG-Rang, XP-Fortschrittsbalken, Fähigkeiten, aktuelles Lernziel, fällige Wiederholungen, Trefferquote, Lernbereiche und Errungenschaften kompakt und iPhone-gerecht an.
- Ergänzt den prominenten Button **„Abenteuer fortsetzen“**, der zustandsabhängig ein pausiertes Quiz (ohne Neustart), eine angefangene Geschichte, fällige Wiederholungen oder das nächste offene Kapitel fortsetzt, sowie direkten Zugang zum Reiter **Lernen**.
- Bereitet optionale, erweiterbare Slots für **Quests**, **Skill Tree** und **Ausrüstung** vor, ohne diese Systeme vorwegzunehmen.
- Aktualisiert die sichtbare Appversion auf 2.10.0 und den Service-Worker-Cache auf `axiom-mobile-2026-12-18-v22` (inkl. `./game/hero-home.js`).
- Alle 105 automatisierten Tests in `tests/*.test.cjs` (inkl. 8 neuer Tests in `tests/hero-home.test.cjs`) bestehen; echte iPhone-/Safari- und Offline-Tests stehen weiterhin auf einem Gerät aus.

## 2.9.0 — 18. Dezember 2026

### Navigation und Einstellungen (Phase 1)

- Reduziert die untere Navigationsleiste auf die drei Hauptreiter **Mein Hero**, **Lernen** und **Lexikon**. Beim Öffnen startet die App nun auf **Mein Hero**; die bisherigen Übersichts-, Trainings- und Lernbereichsfunktionen des Heute-Reiters bleiben dort vollständig erhalten.
- Bündelt im neuen Reiter **Lernen** den Zugang zu Quiz, Weltkarte, mathematischen Geschichten und Bosskampf. Laufende Quizze, Bosskämpfe und Geschichten bleiben beim Navigieren zwischen Reitern und Einstellungen erhalten (Bosskämpfe und Geschichten werden beim Verlassen pausiert).
- Strukturiert den Einstellungsbereich (`⚙`, `game/navigation.js`) in die vier Kategorien **Charakter**, **Audio**, **Lernen** und **Datenverwaltung**. Die vollständigen 2.8.1-Audioeinstellungen (Hintergrundmusik, Modi, Track-Auswahl, Vorschau, Testton, Lautstärkeregler, Effekte und Dialogsounds) sind unter **Einstellungen → Audio** integriert.
- Verschiebt alle bisherigen Import-, Lernpaket-, Story-Import-, Backup- und Exportfunktionen vollständig in **Einstellungen → Datenverwaltung** und entfernt den separaten Import-Reiter.
- Ergänzt `env(safe-area-inset-*)`-Abstände für alle vier Bildschirmränder und `44×44`-px-Touch-Ziele im App-Kopf für iPhone und installierte PWAs.
- Aktualisiert die sichtbare Appversion auf 2.9.0 und den Service-Worker-Cache auf `axiom-mobile-2026-12-18-v21` (inkl. `./game/navigation.js`).
- Alle 97 automatisierten Tests in `tests/*.test.cjs` (inkl. 15 Audio-Tests und 15 Navigationstests) bestehen; echte iPhone-/Safari- und Offline-Tests stehen weiterhin auf einem Gerät aus.

## 2.8.1 — 17. Dezember 2026

### iPhone-Musikwiedergabe

- Verwendet auf iPhone/iPad im bestehenden AudioManager einen nativen Safari-Audioplayer für Musik. Die Vorschau startet direkt bei der Berührung und benötigt keine erfolgreiche Wiederaufnahme eines unterbrochenen Web-Audio-Contexts.
- Verwendet einen wiederverwendeten Audioplayer für Titelwechsel und Zufallswiedergabe; Pause und Fortsetzen behalten die aktuelle Position. Effekte verwenden weiterhin den Web Audio API-Pfad.
- Ergänzt automatisierte Tests für iOS-Musikvorschau, Wiedergabefortsetzung und Zufallsmodus. iOS kann die Lautstärke einzelner HTML-Audioelemente ignorieren; auf iPhone steuert die Systemlautstärke die Musik. Ein abschließender Gerätetest steht noch aus.
- Aktualisiert die sichtbare Appversion auf 2.8.1 und den Service-Worker-Cache auf v20.

## 2.8.0 — 17. Dezember 2026

### Zentrale Audioeinstellungen und Musikbibliothek

- Ergänzt „Getting a Haircut“ von Purrple Cat und „Baby Bear“ in der versionierten Offline-Musikbibliothek; die OGG-Datei wurde für ältere iOS-Safari-Versionen in MP3 umgewandelt.
- Entfernt den eigenen Hero-Soundtrack. Beim Öffnen von „Mein Hero“ läuft die aktuelle Musik weiter.
- Ergänzt oben rechts einen zentralen Einstellungsbereich mit drei Wiedergabemodi, Titelauswahl, Musikvorschau, Audio-Testton, getrennten Schaltern und Lautstärken.
- Spielt Titel bei Tabwechseln nicht erneut an; Zufallswiedergabe wechselt Titel in zufälliger Reihenfolge und hält jeweils nur eine aktuelle Wiedergabe.
- Benennt Musikdateien auf versionierte Pfade um und entfernt nicht mehr verwendete Hero- und alte Menüdateien aus dem Offline-Cache. Vorhandene Story-Audio-IDs und Backup-Einstellungen bleiben kompatibel.
- Aktualisiert die sichtbare Appversion auf 2.8.0 und den Service-Worker-Cache auf v19. Automatisierte Audio- und Regressionstests laufen lokal; ein echter iPhone-, Safari- und Home-Screen-App-Test ist noch ausstehend.

## 2.7.3 — 17. Dezember 2026

### Cache-sicherer Musikwechsel

- Lädt die neue Menü- und Quizmusik unter einer eigenen, versionierten URL, damit Browser- und PWA-Caches nicht die frühere Datei wiederverwenden.
- Erhöht den Service-Worker-Cache auf v18.

## 2.7.2 — 17. Dezember 2026

### Neue Menü- und Quizmusik

- Ersetzt die bisherige Hauptmenü- und Quiz-Hintergrundmusik durch die bereitgestellte „Fantasy Orchestral Theme“ (MP3, 160 kbit/s, etwa 3:12).
- Die Datei wird mit dem Service Worker offline gespeichert; Musik für Weltkarte, Hero, Story und Boss bleibt unverändert.
- Aktualisiert die sichtbare Appversion auf 2.7.2 und den Service-Worker-Cache auf v17.

## 2.7.1 — 17. Dezember 2026

### iOS-Audiofreigabe

- Aktiviert den AudioContext bereits beim Berühren der Audioeinstellungen und spielt angeforderte Quiz-Sounds nach, falls iOS den Context noch freigibt.
- Ergänzt einen Testton mit Statushinweis zur Diagnose der Audioausgabe.
- Aktualisiert die Appversion auf 2.7.1 und den Offline-Cache auf v16.

## 2.7.0 — 17. Dezember 2026

### Zentrales Offline-Audio

- Fügt einen wiederverwendbaren AudioManager mit elf eigens erzeugten, kompakten Musikschleifen für Menü, Weltkarte, Hero, Kapitelregionen, Story, Boss und Kampfausgänge hinzu. Regionale Titel folgen der ausgewählten Welt.
- Ergänzt lokal erzeugte Web-Audio-Effekte für Antworten, Navigation, Dialoge, Kampf, kritische Treffer, Levelaufstieg, Questabschluss, Freischaltungen sowie Sieg und Niederlage.
- Bietet getrennte Schalter und Lautstärken für Musik, Effekte und Dialogsounds. Audio bleibt standardmäßig aus, beginnt in iOS erst nach einer Nutzerinteraktion und pausiert beim Verbergen oder Verlassen der App.
- Erweitert Story-Szenen um optionale, dokumentierte Audio-IDs. Bestehende Lernpakete, Geschichten, Reviews und Spielstände bleiben kompatibel.
- Aktualisiert die sichtbare Appversion auf 2.7.0 und den Offline-Cache auf v15. Automatisierte Audio- und Regressionstests laufen lokal; eine echte iPhone-/Safari-Prüfung bleibt auf einem Gerät zu verifizieren.

## 2.6.1 — 17. Dezember 2026

### iOS-Storyimport

- Ergänzt einen `FileReader`-Fallback für lokale JSON-Dateien in Safari und zeigt bei nicht verfügbaren iCloud-/Dateien-App-Dateien einen konkreten Hinweis.
- Fügt in Axiom einen direkten Import des Kapitel-1-Storypakets hinzu. Er lädt die bereits offline gecachte Datei und umgeht die iOS-Dateiauswahl für dieses Paket.
- Aktualisiert die sichtbare Appversion auf 2.6.1 und den Offline-Cache auf v14.
- Datei-Lesefallback und direkter Storyimport sind automatisiert geprüft. Eine echte Geräteprüfung auf iPhone/Safari steht weiterhin aus.

## 2.6.0 — 17. Dezember 2026

### Kapitel-1-Storypaket und Importkompatibilität

- Der normale JSON-Import akzeptiert jetzt auch Story-only-Pakete und einzelne `axiom-story-v1`-Dateien. Story-only-Pakete hinterlegen keine leeren Lernpakete und verändern keine vorhandenen Fragen, Begriffe, Reviews oder Spielstände.
- Überführt das gelieferte Story-Erstellungsformat in die kanonische Schnittstelle, einschließlich `challenge`-Fragen, Antwortnotizen und numerischen Versionsnummern. Kapitel 1.1, 1.2 und 1.3 werden anhand der Namen aus dem Paket zugeordnet.
- Ergänzt passende lokale Pixel-Art-Orte und eigenständige Figuren für Ruinen, Archiv und Schmiede. Erzählertexte, Dialoge, Formeln, mathematische Erklärungen, Anwendungshinweise und Quellen bleiben erhalten.
- Ergänzt das importierbare Beispielpaket mit drei Geschichten, 24 Szenen und elf Verständnisfragen. Das Storyformat und die erlaubte Story-only-Paketform sind in [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md) dokumentiert.
- Die sichtbare Appversion wurde auf 2.6.0 und der Offline-Cache auf v13 aktualisiert. Automatisierte Inhalts-/Rendererprüfungen laufen lokal; echtes iPhone-/Safari-Verhalten und Offline-Neuinstallation müssen auf einem Gerät geprüft werden.

## 2.5.0 — 17. Dezember 2026

### Story-Modus – Die Chroniken der Algebra

- Ergänzt ein optionales, versioniertes Storyformat in Lernpaketen und den separaten Import einzelner Storydateien. Bestehende axiom-pack-v1-Pakete bleiben kompatibel; Stories lassen sich ohne Änderung der Fragen, Begriffe, Paketversion oder Reviews aktualisieren.
- Fügt auf der Weltkarte pro Unterkapitel den Story-Zugang hinzu. Ein lokaler Pixel-Art-Visual-Novel-Reader zeigt Dialoge, Erzählertexte, mathematische Erkenntnisse, Formeln, Lexikonlinks, Quizverweise und interaktive Verständnisfragen.
- Speichert gelesene Szenen, Pausen, Verständnisfragen und einmalige Story-XP-Belohnungen im RPG-Spielstand und im Backup. Gelesene Szenen sind erneut aufrufbar.
- Dokumentiert das Storyformat in [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md) und liefert ein kleines Formatbeispiel in [examples/axiom-story-example.json](examples/axiom-story-example.json). Es wurde keine vollständige Algebra-Kampagne ergänzt.
- Aktualisiert den Service-Worker-Cache auf v12. Tests, Syntax- und JSON-Prüfungen bestehen; echte iPhone-/Safari-/Offline-Tests bleiben auf einem Gerät zu verifizieren.

## 2.4.0 — 17. Dezember 2026

### RPG-Grundlage und Weltkarte

- Ergänzt ein versioniertes RPG-Datenmodell für Charakterprojektionen, Lernfortschritt je Begriff und Kapitel, jüngste Antworten und Fehler, Errungenschaften, frei verfügbare Lernorte, lokalen Spielstand-Metadaten und Asset-Referenzen.
- Bestehende Hero-, Review-, Quiz- und Bosskampf-Felder bleiben die kompatiblen Quelldaten. Ältere lokale Zustände und `axiom-backup-v1`-Backups werden beim Laden ergänzt; bisherige individuelle Antworten werden nicht erfunden.
- Fügt unter „Mein Hero“ eine interaktive Weltkarte hinzu. Vorlesungen, Hauptkapitel und Orte entstehen aus den importierten Kapitelangaben; Algebra-Kapitel 1–4 erhalten die Umgebungen Vergessene Ruinen, Kristallgebirge, Unterirdische Schmiede und Astrale Inseln.
- Lernorte zeigen Fragen, fällige Wiederholungen und Fortschritt und verlinken Quiz, Lexikon und Bosskonfiguration. Lerninhalte werden nicht durch Spielregeln gesperrt.
- Pixel-Art-Karte nutzt lokale, geschichtete Canvas-Hintergründe und Wegpunkte, die bei Lernfortschritt leuchten. Der Service-Worker-Cache wurde auf v11 angehoben.
- Die Gesamtplanung steht in [RPG_ROADMAP.md](RPG_ROADMAP.md). Automatisierte Tests, Syntax- und JSON-Prüfungen bestehen; echte iPhone-/Safari-/Offline-Tests bleiben offen.

## 2.3.0 — 16. Dezember 2026

### Pixel-Art-Hero und Bosskämpfe

- Fügt drei eigenständige Pixel-Art-Bosse, passende Arenen und einen weiterentwickelbaren Hero hinzu. Die Grafiken bestehen aus lokalen Sprite-Daten; der Canvas rendert auf einem festen 320×180-Pixelraster mit deaktivierter Bildglättung.
- Ergänzt vier lokale Bossstufen mit abgestimmter Trefferchance, Denkzeit und Lebenspunkten. Frageumfang und Kategorie beeinflussen die simulierte Denkzeit.
- Angriffe, Treffer, Ausweichen, Combos, Spezialangriffe und Ergebniszustände werden animiert. Die Arena bleibt offline nutzbar und benötigt keine externen Grafiken oder Dienste.
- Bosskämpfe können pausiert, über Tabwechsel gesichert und nach dem Neuladen fortgesetzt werden. Alle Lernantworten, Kampfsnapshots und ausstehenden Erklärungen bleiben erhalten. Multiple-Choice-Fragen mit mehreren richtigen Antworten werden unterstützt.
- Nach jeder Runde zeigt die App die vollständige Lösung und die Erklärung jeder Antwortoption, bevor die nächste Runde beginnt.
- Der Service-Worker-Cache wurde auf v10 angehoben. Tests decken Kampfregeln, Canvas-Zeichnung und Wiederherstellung pausierter Kämpfe ab. Echter iPhone-/Safari- und Offline-Test bleibt offen.

## 2.2.0 — 16. Dezember 2026

### Quizsteuerung

- Ein laufendes Quiz kann pausiert und mit allen Antworten, Erklärungen, Filtern und XP fortgesetzt werden.
- „Quiz beenden“ verlangt eine Sicherheitsabfrage und kehrt ohne Neustart zur vollständigen Quizkonfiguration zurück. Nicht beantwortete Fragen werden nicht als falsch gewertet; bereits gespeicherte Reviews und XP bleiben bestehen.
- „Wiederholen“ erscheint nach Abschluss oder bewusstem Beenden und nutzt dieselben Einstellungen. „Neues Quiz“ öffnet eine frische Konfiguration.
- Die letzte Quizkonfiguration ist Teil des Backups; der Service-Worker-Cache wurde auf v9 angehoben.
- Automatisierte Übergangstests decken Pausieren, Fortsetzen, Abbruch, Beenden, Wiederholen und Abschluss ab. Echter iPhone-/Safari-Test bleibt offen.

## 2.1.0 — 16. Dezember 2026

### Quiz fortsetzen

- Ein laufendes Quiz bleibt bei Wechseln zu Heute, Lexikon, Mein Hero oder Import erhalten und kann nach Schließen oder Neuladen fortgesetzt werden.
- Quizfragen, Antwortreihenfolge, Auswahl, Erklärungen, Treffer, Fehler, Auswahlfilter und XP werden gemeinsam gespeichert. Das Dashboard bietet „Quiz fortsetzen“ an.
- Ein neues Quiz während einer laufenden Runde verlangt eine Bestätigung. Bereits ausgewertete Antworten werden nach dem Wiederherstellen nicht erneut gewertet.
- Laufende Quizrunden nutzen gespeicherte Fragen-Snapshots und bleiben bei Paketänderungen möglichst unverändert. Quizstatus wird auch in Backups übernommen; ältere Backups bleiben kompatibel.
- Tests prüfen Wiederherstellung, idempotente Antwortauswertung, Backup-Rundlauf und XP-Sicherheit. Der Service-Worker-Cache wurde auf v8 angehoben.
- Echte iPhone-/Safari- und Offline-Tests stehen noch aus.

## 2.0.0 — 16. Dezember 2026

### Mein Hero

- Fügt einen fünften Navigationstab mit einem animierten, eigenständigen SVG-Trainingscharakter und vier sichtbaren Entwicklungsstufen hinzu. Körperbau, Kleidung, Gewichte, Ausrüstung, Aura und Trainingsumgebung verändern sich mit dem Level.
- Richtige neue Fragen geben 10 XP, fällige Wiederholungen 15 XP und Comebacks nach falschen Antworten 25 XP. Nicht fällige Sofortwiederholungen geben keine XP; falsche Antworten ziehen keine XP ab.
- Lernkategorien trainieren passende Fähigkeiten. Richtige Antworten bauen Combos auf; Wiederholungen stärken zusätzlich die Ausdauer.
- XP, Fähigkeiten und Einstellungen werden lokal gespeichert und in Backups übernommen. Alte Backups bleiben kompatibel.
- Animationen und kurze Soundeffekte können deaktiviert werden; Sound ist standardmäßig aus. Der Service-Worker-Cache wurde auf v7 angehoben.
- 25 automatisierte Tests bestehen. Echte iPhone-/Safari- und Offline-Tests stehen noch aus.

## 1.4.0 — 16. Dezember 2026

### Hierarchisches Lexikon

- Das Lexikon gruppiert mathematische Begriffe in aufklappbare Vorlesungen, Hauptkapitel, Unterkapitel und Begriffe. Die Gliederung und Vorlesungsnamen werden aus den importierten Paketmetadaten und Kapitelangaben abgeleitet.
- Kapitelzahlen werden numerisch sortiert; neben Vorlesungen und Kapiteln steht die Anzahl ihrer Begriffe.
- Die Suche bleibt global, zeigt den vollständigen Kapitelpfad und funktioniert unabhängig von geöffneten Ebenen.
- Geöffnete Vorlesungen und Kapitel werden lokal gemerkt. JSON-Pakete, Inhalte und Lernfortschritte bleiben unverändert.
- Automatisierte Hierarchie- und Suchtests sind ergänzt; echte iPhone-/Safari- und Offline-Tests stehen noch aus. Der Service-Worker-Cache wurde auf v6 angehoben.

## 1.3.0 — 16. Dezember 2026

### Kapitelübergreifendes Quiz

- Die Kapitelauswahl bildet aus den Kapitelangaben importierter Inhalte eine auf- und zuklappbare Hierarchie. Hauptkapitel, einzelne Unterkapitel und mehrere Kapitel lassen sich direkt auswählen; „Gesamtes Skript“ umfasst alle Inhalte.
- Verfügbare Fragenzahlen reagieren auf die gewählte Kategorie und den Fragenpool.
- Kapitelübergreifende Quizrunden verteilen Fragen möglichst gleichmäßig auf verfügbare Unterkapitel.
- JSON-Pakete, importierte Inhalte und Lernfortschritte bleiben unverändert. Der Service-Worker-Cache wurde auf v5 angehoben.
- Die automatisierten Tests prüfen Kapitelhierarchie, Kategorie- und Reviewfilter sowie die ausgewogene Verteilung. Echte iPhone-/Safari- und Offline-Tests stehen noch aus.

## 1.2.0 — 16. Dezember 2026

### Lernpaketverwaltung

- Importierte Pakete zeigen Titel, Kapitel, Version, Importdatum und Fragenzahl.
- Lernpakete können ergänzt, durch eine höhere Version ersetzt oder nach Bestätigung gelöscht werden.
- Vor dem Löschen lässt sich ein vollständiges Backup exportieren.
- Reviews gleicher Fragen-IDs bleiben beim Ergänzen und Ersetzen erhalten. Veraltete Fragen und Begriffe werden nur entfernt, wenn kein anderes Paket oder verbleibender Inhalt sie benötigt.
- Paketbesitz und Versionsmetadaten werden im lokalen Zustand und in Backups gespeichert.
- Ältere lokale Zustände werden nach Möglichkeit zugeordnet. Mehrdeutige Altinhalte bleiben geschützt und werden als nicht zugeordnet angezeigt.
- Das Lernpaket-Schema beschreibt Paketversionen, stabile IDs und Ersetzungsverhalten. Der Service-Worker-Cache wurde aktualisiert.

## 1.1.0 — 16. Dezember 2026

- Die Lexikon-Suche findet Teilwörter, ignoriert Groß-/Kleinschreibung und Akzentunterschiede und durchsucht Definitionen, Intuitionen, Beispiele, Denkfehler und Quellen.
- Das versionierte `axiom-pack-v1`-Format und die technische Roadmap wurden dokumentiert.
- Die App-Version wird im Kopfbereich angezeigt.
- Service-Worker-Caching und Aktualisierung installierter PWAs wurden verbessert.

## 1.0.0 — 15. Dezember 2026

- Erste eigenständige PWA mit lokalem Quiz, Lexikon, JSON-Import, Wiederholungsplanung, Backups und Offline-Unterstützung.
- Startpaket zu Normalteilern und Isomorphiesätzen mit 16 Fragen und 10 Begriffen.
