# Axiom Mobile – Pixel-Asset- & Begleiter-Pipeline

Diese Datei bündelt die verbindlichen Grafik- und Asset-Regeln (aus `AGENTS.md` ausgelagert, damit reine Code-Chats schlank bleiben). **Pflichtlektüre** vor jeder Arbeit an Sprites, Icons, Hintergründen oder Begleiter-Animationen.

## Allgemeine Pixel-Asset-Regeln

- **Stil- und Qualitätsreferenz:** Bestehende Hero-Sprites (mit Schwert) in `assets/` sind der verbindliche Maßstab für Pixel-Auflösung, Proportionen, Outlines, Schattierung, Blickrichtung und Farbpalette. Keine groben Platzhalter verwenden.
- **Saubere Waffen-Trennung:** Bei Hero-Assets für andere Waffentypen (z. B. Axt, Bogen, Bumerang) darf immer nur die ausgerüstete Waffe sichtbar sein – niemals das Standardschwert zusätzlich einzeichnen.
- **Transparenz & Offline-Cache:** Neue Grafik-Assets immer mit transparentem Hintergrund speichern und in `sw.js` (ein Eintrag pro Zeile im `ASSETS`-Array) für den Offline-Modus mitcachen. Danach `python3 scripts/verify.py` ausführen.
- **Pflicht-Review vor Einbindung:** Jedes neu generierte Asset vor der Integration visuell mit dem Datei-/Bild-Betrachtungstool des jeweiligen Agents gegen das Referenz-Sprite prüfen (Stilbruch, doppelte Waffen oder abgeschnittene Ränder direkt korrigieren). Bei größeren Asset-Serien zuerst ein Probe-Asset erstellen und abstimmen.

## Begleiter-Pipeline (RPG Phase 8, z. B. Astral-Katze)

> **Hinweis zur Ablage (extern):** Das Drive-Verzeichnis `Axiom Astral Cat Assets/_index/00_INDEX.md` liegt **extern im Google Drive** und ist in Remote-VMs nicht gemountet (Pflege/Snapshot läuft über den lokalen Windows-Mirror bzw. Drive).

- **Verlustfreie Quellen:** Nur verlustfreie PNGs (`idle_sheet.png`, `walk_sheet.png`) und `evo4_shared_config.json` verwenden; **nicht** `cat-astral-evo4-start-frame.jpg` (verlustbehaftetes JPEG).
- **Vorschau-GIFs:** Strikt als GIF89a im 10-ms-Raster (Frame-Dauern ganzzahlige Vielfache von 10 ms).
- **Metadaten:** Jede Animation erhält ein `meta.json` im kanonischen Schema (siehe externes `Axiom Astral Cat Assets/_index/00_INDEX.md`).
- **Variante B (FX-Layer):** Emissive Effekte (Strahlen, Glühen) als getrennter FX-Layer neben dem Körper-Sheet.
- **Freeze-Kriterium:** Ein Asset gilt erst als `FROZEN`, wenn es im Drive abgelegt ist und jede Datei ein `.sha256`-Sidecar besitzt.
- **Attacken-Abgleich:** Vor dem Planen oder Animieren neuer Begleiter-Attacken den Skill `axiom-attack-registry` nutzen, um Dopplungen über alle Tiere und Stufen auszuschließen.
