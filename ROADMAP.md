# Technische Bestandsaufnahme und Roadmap

> **Hinweis (archiviert, Stand `1.2.0`):** Diese Datei ist nur noch ein historischer Planungsstand und wird nicht mehr fortgeschrieben. Aktueller Stand: [PROJECT_STATUS.md](PROJECT_STATUS.md) · RPG-Planung: [RPG_ROADMAP.md](RPG_ROADMAP.md) · Kompakter Einstieg: [HANDOFF.md](HANDOFF.md).

Stand: 16. Dezember 2026. Grundlage ist die Prüfung des gesamten eingecheckten Quellstands (`index.html`, `starter.json`, `sw.js`, `manifest.webmanifest`, Icons und README).

## Bestand

- **Struktur:** Eine eigenständige `index.html` enthält CSS, JavaScript, Startdaten und UI. Es gibt keine Build-Kette, externen Bibliotheken, Backend- oder API-Aufrufe.
- **Lerninhalte:** `starter.json` und die eingebetteten Startdaten enthalten dasselbe Paket `algebra-2-4-v1` mit 10 Begriffen und 16 Fragen zu Normalteilern und Isomorphiesätzen. Weitere Pakete werden aus JSON importiert.
- **Lernfunktionen:** Dashboard, Kapitel-/Kategorie-Quiz, Mehrfachauswahl, individuelles Feedback je Antwort, Begriffskarten, Related-Links und ein einfaches intervallbasiertes Wiederholungssystem sind im Code vorhanden.
- **Speicherung:** Paketmetadaten, Begriffe, Fragen und Review-Zähler/Fälligkeiten liegen im `localStorage` des jeweiligen Browsers unter `axiom-mobile-v1`. Ein Backup exportiert/restauriert den Gesamtzustand; Wiederherstellen ersetzt den aktuellen Zustand.
- **Paketverwaltung (1.2.0):** Pakete haben eine stabile ID, SemVer-Version, Importzeit und gespeicherte Zuordnung zu Fragen und Begriffen. Die UI zeigt Kapitel, zuletzt importiert, Version und Fragenzahl, bietet Ergänzen/Ersetzen sowie Löschen mit Bestätigung und Backup-Export. Reviews gleicher Fragen-IDs bleiben bei Updates erhalten. Neue Zustände erfassen Besitz; Altzustände werden anhand des Startpakets und eindeutiger Kapitel migriert. Mehrdeutige Altinhalte bleiben beim Löschen geschützt.
- **Import:** `axiom-pack-v1` prüft Pflichtfelder, IDs, Referenzen, Antwortoptionen, richtige Indizes, SemVer und Größenlimits. Ergänzen aktualisiert bekannte IDs; bei Inhaltsänderungen muss eine Paketversion steigen. Ersetzen verlangt dieselbe Paket-ID und eine höhere Version. Nicht mehr genutzte Inhalte werden entfernt; von anderen Paketen genutzte oder referenzierte Begriffe bleiben erhalten. Das Paketformat prüft keine mathematische Wahrheit.
- **PWA:** Web-App-Manifest und Service Worker sind vorhanden. Navigationen sind netzwerkzuerst mit Offline-Fallback; andere GET-Ressourcen sind cachezuerst. Bei Aktivierung wird der vorherige `axiom-mobile-*`-Cache gelöscht. Installation und Offline-Verhalten auf echten Geräten sind aus dem Quellcode allein nicht verifiziert.
- **Deployment/Synchronisierung:** Quellcode nennt GitHub Pages als Bereitstellungsmöglichkeit, enthält aber keine Deployment-Konfiguration. Es gibt keine Anmeldung oder geräteübergreifende Synchronisierung.
- **Mobile UI:** Responsive Layout, Safe-Area-Padding, große Touch-Ziele, sichtbarer Tastaturfokus, reduzierte Animation und beschriftete Navigation sind vorhanden. Es wurde hier kein echter iPhone-/iPad-Browserlauf ausgeführt.

## Befund und Korrektur der Lexikon-Suche

Vor der Änderung reagierte das Suchfeld auf `input`, suchte Teilzeichenfolgen ohne Beachtung der Groß-/Kleinschreibung und filterte Begriffe, Definitionen und Kapitel. Intuitionen, Beispiele, typische Fehler, Quellen sowie weitere importierte Textfelder waren nicht Teil des Suchindex. Eine Unicode-Normalisierung fehlte. Das Suchergebnis selbst wurde gezielt aktualisiert, sodass der Eingabefokus beim Tippen erhalten blieb.

Die Suche verwendet nun `input` und das `search`-Ereignis (etwa für das Löschen über die native Safari-Schaltfläche), Unicode-NFD mit Entfernung kombinierender Zeichen und deutsche Kleinschreibung. Teilwortsuche durchsucht rekursiv alle Text- und Zahlenwerte des importierten Begriffsobjekts. Damit sind auch zusätzliche importierte Textfelder wie strukturierte Eigenschaften und Beispiele auffindbar. Die Kapitel-Auswahl bleibt wirksam. Die Safari-Ereignisbehandlung ist anhand der Web-API ausgelegt; ein Gerätetest bleibt erforderlich.

## Einschränkungen und technische Risiken

1. **Lokale Daten sind browsergebunden.** `localStorage` synchronisiert nicht und kann durch Nutzende oder Browserbereinigung verloren gehen. Backups bleiben wichtig.
2. **Altimporte ohne Besitzliste:** Frühere Versionen speicherten Paketmetadaten, aber keine Zuordnung jeder Frage/jedes Begriffs zu einem Paket. Eindeutige Altbestände lassen sich migrieren; bei mehrdeutigen Importen bleiben Inhalte beim Löschen erhalten und werden als nicht zugeordnet angezeigt.
3. **Lexikonmodell ist flach.** Formaldefinition, Intuition, Beispiel und Denkfehler sind einfache Textfelder. Es gibt noch keine typisierten Eigenschaften, Gegenbeispiele, Beweisstrategien, semantischen Relationsarten oder anklickbaren Begriffsverweise im Fließtext.
4. **Mathematische Formeln** werden als Text mit Unicode-Zeichen gespeichert; KaTeX/MathJax ist nicht eingebunden.
5. **Wissenslandkarte** und adaptive Auswahl nach Begriffskompetenz sind nicht implementiert. Die Wiederholung arbeitet auf Fragen und einfachen Antwortstreaks.
6. **Service-Worker-Strategie:** HTML-Navigation fragt online zuerst ab; offline greift der Cache. Cacheversionen werden beim Aktivieren rotiert. Ein echtes Geräte-Update-/Offline-Szenario muss trotzdem geprüft werden.
7. **Qualitätssicherung:** Paketverwaltungslogik hat jetzt reproduzierbare Tests mit Node's eingebautem Test-Runner. Automatisierte CI und echte iPhone-/Safari-/Offline-Tests sind nicht eingerichtet.

## Priorisierte Roadmap

### P0 – Import und Bestand absichern

- Das bestehende `axiom-pack-v1` samt Regeln und Importfolgen dokumentieren (siehe [LEARNING_PACKAGE_SCHEMA.md](LEARNING_PACKAGE_SCHEMA.md)).
- Automatisierte Validierung für repräsentative Lernpakete und regressionssichere Suche etablieren.
- Importkonflikte und Paketlöschungen mit Tests für gemeinsam genutzte Inhalte und alte Backups regressionssicher halten.

### P1 – Lexikon und mathematische Darstellung

- Begriffseinträge schrittweise um Motivation, Eigenschaften, Gegenbeispiele, Beweisstrategien, Klausurfehler und passende Fragen erweitern.
- Verwandte Begriffe im Text sicher und direkt anklickbar machen.
- Relationsmodell entwerfen, das Implikation, Äquivalenz, Voraussetzungen und bloße thematische Nähe unterscheidet.
- Offlinefähige Formeldarstellung evaluieren; Größe, Lizenz, Cache und Safari-Kompatibilität vor Einbindung prüfen.

### P2 – Lernsteuerung

- Antwortverlauf pro Begriff und Frage auswerten, bevor adaptive Auswahl implementiert wird.
- Wiederholungslogik als Versioniertes, getestetes Modul gestalten und bestehenden Review-Stand migrieren.
- Barrierefreiheit und echte Geräteansichten (iPhone Safari, iPad Safari, Windows-Browser) systematisch prüfen.

### P3 – Wissenslandkarte und Synchronisierung

- Interaktive Graphansicht erst auf Basis eines typisierten, validierten Relationsmodells bauen.
- Vor Cloud-Implementierung Supabase-Preis-/Free-Tier-Grenzen, Authentifizierung, Row-Level Security, Datenexport, Konfliktlösung und Offline-Synchronisierung verifizieren.
- Synchronisierung optional gestalten und lokale Daten mit expliziter Migration erhalten. Keine Zugangsdaten oder privaten Inhalte im öffentlichen Repository hinterlegen.

## Architekturentscheidungen dieses Änderungssatzes

- Die Suche indexiert importierte Begriffsdaten rekursiv, statt eine feste Liste zusätzlicher Felder zu pflegen. So sind auch künftig importierte Erklärungsfelder auffindbar, selbst wenn die Oberfläche deren Darstellung noch nicht unterstützt.
- Suchnormalisierung ist clientseitig und ohne Bibliothek, sodass sie offline und ohne zusätzliche Downloadkosten funktioniert.
- Der Cache erhält eine neue Version, damit installierte Clients bei Aktivierung den alten App-Cache ablösen können.
- Das JSON-Schema dokumentiert die tatsächlich unterstützte `axiom-pack-v1`-Struktur; es behauptet keine UI-Unterstützung für geplante, noch nicht implementierte Rich-Content-Funktionen.
- Paketbesitz wird zusätzlich zu den bisherigen globalen Frage-/Begriffs-Maps gespeichert. Das Backup-Format bleibt `axiom-backup-v1`; die neue `packContents`-Zuordnung und der Marker `suppressedStarter` sind optionale Felder, sodass alte Backups weiterhin ladbar sind.
- Bei nicht eindeutig migrierbaren Altimports löscht die App nur nachweislich zugeordnete Inhalte. Unzugeordnete Inhalte werden separat angezeigt und bleiben erhalten.

