# Axiom Mobile 2.8.1

Eine eigenständige, mobil optimierte Progressive Web App (PWA) ohne API, Ollama, Python-Backend, Datenbankserver oder externe Bibliotheken. Das Startpaket enthält 16 Fragen und 10 Begriffe zu Abschnitt 2.4 des Algebra-Skripts von Christoph Schweigert (Stand 21.10.2026), gedruckte Seiten 35–37. Das Skript selbst ist nicht Bestandteil der App.

## Schnell ausprobieren (Windows)

ZIP entpacken und `index.html` in einem normalen Browser öffnen. Die Inhalte sind eingebettet. Für verlässliche Speicherung und Service Worker sollte die App unter einer festen HTTP(S)-Adresse laufen. Lokal zum Testen (Python vorhanden): PowerShell in diesem Ordner öffnen, dann `py -3 -m http.server 8766 --bind 127.0.0.1`. Browser: `http://127.0.0.1:8766/index.html`. Beenden mit Strg+C. Keine pip-Installation nötig. Der lokale PC-Test ist noch keine mobile Installation.

## Auf dem Smartphone installieren

Die Dateien müssen einmal über einen HTTPS-Webhost bereitgestellt werden. Danach kann die App als Web-App installiert und nach vollständigem ersten Laden und erfolgreicher Service-Worker-Installation offline benutzt werden. Der PC muss dann nicht weiterlaufen.

Ein möglicher kostenloser Weg ist GitHub Pages:

1. Eigenes GitHub-Konto verwenden, neues öffentliches Repository (z. B. `axiom-mobile`) anlegen.
2. Die entpackten Dateien direkt in dessen Hauptordner hochladen (nicht die ZIP selbst). Die `index.html` muss im Hauptordner liegen. Keine Skripte oder persönlichen Backups hochladen. Ein öffentliches Repository und die ausgelieferte App einschließlich des Startpakets sind für andere sichtbar; falls das nicht erwünscht ist, stattdessen einen geeigneten privaten HTTPS-Webhost wählen.
3. Repository → Settings → Pages → Source: Deploy from a branch → `main`, `/(root)` → Save. Die dort angezeigte Website-Adresse öffnen. Siehe https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
4. iPhone/iPad: URL in Safari öffnen → Teilen → Zum Home-Bildschirm → ggf. „Als Web-App öffnen“ aktivieren → Hinzufügen. Android: im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“. Menütexte sind versionsabhängig.
5. App einmal vollständig laden, dann Flugmodus einschalten und erneut öffnen, um die Offline-Funktion auf dem eigenen Gerät zu prüfen.

## Öffentliche Projektdokumentation

Die statischen HTML-Dokumente sind unter [tysonjg98.github.io/axiom-mobile/project-context](https://tysonjg98.github.io/axiom-mobile/project-context/) abrufbar. GitHub Actions rendert bei jedem Commit auf `main` die vorhandenen Projektquellen `LEARNING_PACKAGE_SCHEMA.md`, `AGENTS.md`, `PROJECT_STATUS.md`, `RPG_ROADMAP.md`, `CHANGELOG.md` und `README.md` direkt ins Pages-Artefakt. Nicht vorhandene Dateien werden übersprungen. Die Dokumentseiten enthalten Commit-ID und Commit-Datum, benötigen kein clientseitiges JavaScript und werden nicht separat gepflegt. Der Pages-Build veröffentlicht nur die App-Dateien, die beiden öffentlichen Beispielpakete, das Storyschema und diese ausgewählten Dokumente; persönliche Backups und lokale Lernstände gehören nicht zum Build.

## Neue Fragen und Begriffe

ChatGPT im Algebra-Projekt z. B. beauftragen: „Erstelle mir ein Axiom-Lernpaket im Format axiom-pack-v1 zu Kapitel 2.5 meines Skripts: 30 Fragen, Definitionen, Intuition, Beweisideen, Beispiele, typische Fehler und Verknüpfungen. Nutze das Skript und liefere eine JSON-Datei.“

In der App auf Import → Importaktion wählen → JSON-Datei auswählen. „Ergänzen“ fügt Inhalte hinzu bzw. aktualisiert bekannte IDs; „Bestehendes Lernpaket ersetzen“ verlangt dieselbe Paket-ID und eine höhere SemVer-Version. Reviews gleicher Fragen-IDs bleiben erhalten. Nicht mehr genutzte Inhalte werden beim Ersetzen oder Löschen entfernt, gemeinsam genutzte Begriffe und Fragen bleiben bestehen. Vor dem Löschen steht ein Backup-Export zur Verfügung. Paket- und Fragen-IDs sollen stabil bleiben; neue Fragen erhalten neue IDs. Verwandte Begriffe dürfen aus dem neuen oder bereits importierten Paket stammen. Jeder Frage muss eine vorhandene Begriffs-ID zugeordnet sein.

`starter.json` enthält ein vollständiges Beispiel. Format: Objekt mit `format: "axiom-pack-v1"`, stabiler Paket-`id`, `version` (SemVer, z. B. `1.2.0`), `title`, `source`, `concepts` und `questions`. Begriffe: `id`, `title`, `chapter`, `source`, `definition`, `intuition`, `example`, `pitfall`, `related` (Array von Begriffs-IDs). Fragen: `id`, `concept`, `chapter`, `category`, `source`, `question`, `options` (2–4 Texte), `correct` (nullbasierte richtige Indizes; mindestens eine, nicht alle Optionen), `option_notes` (eine Erklärung pro Option), `explanation`. Alle Textfelder sind Klartext, mathematische Zeichen in Unicode. Die App prüft Struktur und Zuordnung, nicht die fachliche Wahrheit.

Laufende Quizrunden werden mit Fragen-Snapshots dauerhaft gespeichert, über Tabwechsel und App-Neustarts hinweg fortgesetzt und in Backups übernommen. Ein Quiz kann pausiert oder nach Sicherheitsabfrage beendet werden. Nach Abschluss oder Beenden kann die letzte Runde mit denselben Einstellungen wiederholt werden; „Neues Quiz“ öffnet eine frische Konfiguration. „Mein Hero“ ergänzt das Quiz um lokal gespeicherte XP, Fähigkeiten, Errungenschaften und vier sichtbare Charakterstufen. Die Bossarena verwendet eigene Pixel-Art-Sprites, lokal simulierte Gegner, vier Schwierigkeitsstufen sowie animierte Treffer, Combos und Spezialangriffe. Nach jeder Runde hält der Kampf für die vollständige Lösung und alle Antworterklärungen an. Kampfstand, Fragen-Snapshots und pausierte Boss-Denkzeit sind Bestandteil des Backups. Die World Map leitet Vorlesungen, Hauptkapitel und Lernorte aus importierten Paketen ab und öffnet daraus Quiz, Lexikon oder Bosskonfiguration. Ein versioniertes RPG-Feld ergänzt Backups um Antwortverlauf, Kapitel-/Begriffsfortschritt, Errungenschaften, frei verfügbare Lernorte, Spielstand-Metadaten und Asset-Referenzen; vorhandene Lernfelder bleiben kompatibel. Die originalen Grafiken, Kampfregeln und Canvas-Darstellung liegen getrennt in `game/`; zusätzliche Figuren und Spielwelten können dort ergänzt werden. Hero-Fortschritt und Animationseinstellungen sind Teil des Backups; Animationen und Ton lassen sich abschalten. Das Lexikon zeigt Begriffe in einer hierarchischen, aus den Paketangaben abgeleiteten Vorlesungs- und Kapitelstruktur. Die Suche durchsucht weiterhin alle importierten Begriffe und zeigt deren vollständigen Kapitelpfad. Die geplante RPG-Gesamtentwicklung steht in [RPG_ROADMAP.md](RPG_ROADMAP.md). Das vollständige Format mit Beispiel und JSON Schema steht in [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md). Die Änderungen pro App-Version stehen im [CHANGELOG.md](CHANGELOG.md). Technische Bestandsaufnahme und priorisierte Entwicklungsschritte: [ROADMAP.md](ROADMAP.md). Arbeitsregeln für Änderungen: [AGENTS.md](AGENTS.md).

## Zentrales Audio-System

Der zentrale AudioManager stellt zwölf lokale, versionierte MP3-Titel über eine erweiterbare Musikbibliothek bereit. Unter Einstellungen lassen sich Hintergrundmusik, Effekte und Dialogsounds getrennt ein- und ausschalten, Lautstärken anpassen, Titel auswählen, eine Musikvorschau starten und ein Testton abspielen. Die Einstellungen bleiben im bestehenden lokalen Spielstand und Backup erhalten.

Die Modi sind Automatisch (Musik folgt der Spielumgebung), Individuell (ein gewählter Titel läuft durchgehend) und Zufällig (Titel werden in zufälliger Reihenfolge ohne direkte Wiederholung abgespielt). Beim Wechsel zu „Mein Hero“ läuft der bisherige Titel weiter; ein eigener Hero-Soundtrack wird nicht mehr verwendet. Kurze Übergänge wechseln zwischen Titeln. Musik bleibt bei App-Tabs und Einstellungswechseln erhalten. Auf iPhone und iPad gibt der AudioManager Musik über einen einzigen nativen Safari-Audioplayer aus, damit der Start nicht von einem pausierten Web-Audio-Context abhängt. iOS kann dabei die HTML-Audiolautstärke ignorieren; die Systemlautstärke des Geräts steuert die Ausgabe. Die OGG-Datei „Baby Bear“ wurde zur breiten iOS-Safari-Kompatibilität in eine versionierte MP3-Datei umgewandelt. Sämtliche verwendeten MP3-Dateien werden vom Service Worker offline bereitgestellt.

„Getting a Haircut“ stammt von Purrple Cat und steht unter [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/); die App führt den Künstler in der Titelauswahl auf. Quelle: [Purrple Cat – Just Relax](https://purrplecat.itch.io/just-relax). Story-Audio-IDs und Effekte stehen in [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md). Die iOS-Wiedergabe ist automatisiert simuliert; der abschließende Test in Safari und der installierten Home-Screen-App muss auf einem echten iPhone erfolgen.

## Story-Modus

Auf der Weltkarte öffnet jeder Unterkapitel-Ort seine importierten Geschichten. Einzelne Stories (`axiom-story-v1`), Lernpakete mit `stories` und Story-only-Pakete mit leeren `concepts`/`questions` können über den normalen JSON-Import hinzugefügt werden. Das Kapitel-1-Beispiel kann zusätzlich per Schaltfläche direkt aus dem Offline-Cache importiert werden. Eine höhere Story-Version aktualisiert nur diese Geschichte. Pause, aktuelle Szene und Verständnisfragen werden lokal gespeichert und mit dem üblichen Backup gesichert. Ein Beispiel für Kapitel 1 steht in [`examples/algebra-kapitel-1-storypaket.json`](examples/algebra-kapitel-1-storypaket.json).

Das Format ist in [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md) dokumentiert. Das kompakte [Einzelbeispiel](examples/axiom-story-example.json) zeigt die Schnittstelle. Das [Kapitel-1-Storypaket](examples/algebra-kapitel-1-storypaket.json) enthält die ersten drei Algebra-Abenteuer; es deckt nicht den gesamten Kurs ab.

## Lernfortschritt und Datenschutz

Lernfortschritt, importierte Inhalte und Wiederholungsdaten werden im lokalen Browser-Speicher gespeichert. Die App hat keine KI-Verbindung, keine Cloud-Synchronisierung und keinen automatischen Zugriff auf ChatGPT. Ein Import ist notwendig. Backups unter Import → Backup exportieren sichern und auf anderen Geräten über Backup wiederherstellen einspielen (ersetzt den aktuellen Stand). Browserdaten können gelöscht werden; deshalb regelmäßig sichern. Die vorherige Axiom-2.0-SQLite-Datenbank wird nicht automatisch übernommen. Bestehende App und Datenordner bleiben unberührt.

## Tests / Grenzen

Alle automatisierten Tests laufen ohne zusätzliche Abhängigkeiten mit `node --test tests/*.test.cjs`. Sie prüfen unter anderem RPG-Migration, Storyimport und Versionsregeln, Storyfortsetzung und Belohnungen, Kapitel-/World-Map-Hierarchie, Bosskampfregeln, Pixelrenderer und Backups. Echter Safari-/iOS- und Offline-Test muss auf einem HTTPS-Deployment und Gerät erfolgen. Keine native iOS-/Android-App und kein App-Store-Paket. Service Worker und Manifest sind enthalten; die Offline-Funktion muss nach Installation auf einem echten Gerät verifiziert werden.
