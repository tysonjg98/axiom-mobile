# Axiom Learning Package Schema

Format `axiom-pack-v1` – kompatibel mit Axiom Mobile 1.2.0. Jedes neue Paket soll eine SemVer-Version wie `1.0.0` enthalten; ältere Pakete ohne Versionsfeld werden als `1.0.0` behandelt.

Dieses Dokument beschreibt das aktuelle Importformat und enthält ein JSON-Schema nach Draft 2020-12. ChatGPT kann damit Lernpakete erstellen, die Axiom lokal importiert. Axiom benötigt dafür keine KI-API.

## Regeln für Ersteller

- Ein Paket ist ein JSON-Objekt mit `format`, stabiler `id`, `version`, `title`, `source`, `concepts` und `questions`.
- Paket-IDs identifizieren den fortlaufenden Lerninhalt und bleiben bei Überarbeitungen unverändert. Erhöhe `version` im Format `MAJOR.MINOR.PATCH`, wenn du ein bestehendes Paket überarbeitest.
- Frage-IDs bleiben für dieselbe Frage stabil. Neue Fragen bekommen neue IDs. So kann Axiom den Lernfortschritt beim Ersetzen weiterführen.
- Jede ID muss mit einem Buchstaben oder einer Ziffer beginnen und darf danach Buchstaben, Ziffern, `_`, `.` oder `-` enthalten (maximal 101 Zeichen). `__proto__`, `constructor` und `prototype` sind reserviert.
- Jede Frage verweist mit `concept` auf einen Begriff im selben Paket oder auf einen bereits in Axiom importierten Begriff.
- Jeder Related-Verweis muss auf einen Begriff desselben oder eines bereits importierten Pakets zeigen.
- Ein Begriff benötigt `title`, `chapter`, `source`, `definition`, `intuition`, `example`, `pitfall` und `related`. Ein Frageobjekt braucht `concept`, `chapter`, `category`, `source`, `question`, `options`, `correct`, `option_notes` und `explanation`.
- Pro Frage sind 2 bis 4 verschiedene Antworttexte erforderlich. `correct` enthält nullbasierte, eindeutige Indizes und muss mindestens eine, aber weniger als alle Optionen markieren. `option_notes` hat für jede Option genau eine Begründung.
- Alle Pflichttexte müssen nichtleer sein. Formeln als Unicode-Klartext eingeben. Fachliche Richtigkeit muss anhand des Skripts geprüft werden; der Importer kann sie nicht beurteilen.
- Maximal 2.000 Begriffe, 5.000 Fragen und 20 MB pro Importdatei.

## Import, Ersetzen und Lernstand

- **Ergänzen:** Inhalte werden hinzugefügt oder unter derselben stabilen ID aktualisiert. Geänderte Fragen und Begriffe erfordern eine Bestätigung. Der Review einer Frage bleibt erhalten, wenn ihre ID gleich bleibt.
- **Bestehendes Lernpaket ersetzen:** Paket-ID muss übereinstimmen und die eingehende SemVer-Version muss höher sein. Nicht mehr enthaltene Fragen und Begriffe werden entfernt, sofern sie nicht von anderen Paketen verwendet oder referenziert werden. Reviews gleicher Fragen-IDs bleiben erhalten; Reviews tatsächlich entfernter Fragen werden gelöscht.
- Paketmetadaten speichern die erste Importzeit, letzte Aktualisierung, Version und bekannten Inhalt. Bei alten Installationen versucht Axiom, die Zuordnung anhand des Startpakets und eindeutiger Kapitel zu rekonstruieren. Nicht sicher zuordenbare Altinhalte bleiben beim Löschen geschützt und werden als Altbestand ausgewiesen.
- Ein Backup (`axiom-backup-v1`) enthält Inhalte, Reviews und – bei neuen Backups – die Paketzuordnungen. Alte Backups ohne Zuordnungen bleiben importierbar; die Zuordnung wird nach Möglichkeit rekonstruiert. Backup-Wiederherstellung ersetzt weiterhin den gesamten lokalen Zustand.

Stabile IDs sind entscheidend: Eine neue Frage darf nicht die ID einer entfernten oder inhaltlich anderen Frage übernehmen.

## Vollständiges Beispiel

```json
{
  "format": "axiom-pack-v1",
  "id": "algebra-2-5-v1",
  "version": "1.0.0",
  "title": "Algebra · 2.5 Gruppenwirkungen",
  "source": "Vorlesungsskript, Abschnitt 2.5, S. 38–40",
  "concepts": [
    {
      "id": "alg-2-5-orbit",
      "title": "Bahn einer Gruppenwirkung",
      "chapter": "2.5 Gruppenwirkungen",
      "source": "Definition 2.5.1, S. 38",
      "definition": "Für eine Wirkung von G auf X ist die Bahn von x die Menge G·x = {g·x | g ∈ G}.",
      "intuition": "Die Bahn enthält alle Punkte, die durch die Gruppenwirkung von x aus erreichbar sind.",
      "example": "Bei der Wirkung von S₃ auf {1,2,3} durch Permutation ist die Bahn von 1 die ganze Menge {1,2,3}.",
      "pitfall": "Eine Bahn ist eine Teilmenge von X, nicht eine Untergruppe von G.",
      "related": []
    }
  ],
  "questions": [
    {
      "id": "alg-2-5-orbit-def-01",
      "concept": "alg-2-5-orbit",
      "chapter": "2.5 Gruppenwirkungen",
      "category": "Definition",
      "source": "Definition 2.5.1, S. 38",
      "question": "Welche Menge ist die Bahn von x unter der Wirkung von G?",
      "options": [
        "{g·x | g ∈ G}",
        "{g ∈ G | g·x = x}",
        "{x} für jede Wirkung"
      ],
      "correct": [0],
      "option_notes": [
        "Das ist die Menge aller Bilder von x unter Elementen aus G.",
        "Das ist der Stabilisator von x, eine Teilmenge von G.",
        "Die Bahn kann mehr als ein Element enthalten."
      ],
      "explanation": "Die Bahn sammelt alle Punkte, zu denen x durch ein Gruppenelement bewegt wird."
    }
  ]
}
```

## Maschinenlesbares Schema

Das Schema bildet die Pflichtfelder und Typen des aktuellen Importers ab. IDs und Felder wie `related` und `concept` werden zusätzlich durch den Importer im Kontext des vorhandenen lokalen Bestands geprüft. Der Importer ignoriert unbekannte Eigenschaften nicht zwingend beim Speichern, aber aktuelle UI-Ansichten stellen nur die dokumentierten v1-Felder dar; optionale Erweiterungsfelder sind daher keine portable v1-Funktion.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://axiom-mobile.local/schemas/learning-package-v1.schema.json",
  "title": "Axiom Learning Package v1",
  "type": "object",
  "additionalProperties": true,
  "required": ["format", "id", "title", "source", "concepts", "questions"],
  "properties": {
    "format": { "const": "axiom-pack-v1" },
    "id": { "$ref": "#/$defs/id" },
    "version": { "type": "string", "pattern": "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$", "default": "1.0.0", "description": "Für neue Pakete verpflichtend empfohlen; fehlt das Feld in einem Altpaket, setzt Axiom 1.0.0 ein." },
    "title": { "$ref": "#/$defs/text" },
    "source": { "$ref": "#/$defs/text" },
    "concepts": {
      "type": "array",
      "maxItems": 2000,
      "items": { "$ref": "#/$defs/concept" }
    },
    "questions": {
      "type": "array",
      "maxItems": 5000,
      "items": { "$ref": "#/$defs/question" }
    }
  },
  "anyOf": [
    { "properties": { "concepts": { "minItems": 1 } } },
    { "properties": { "questions": { "minItems": 1 } } }
  ],
  "$defs": {
    "id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}$",
      "not": { "enum": ["__proto__", "constructor", "prototype"] }
    },
    "text": { "type": "string", "minLength": 1, "pattern": "\\S" },
    "concept": {
      "type": "object",
      "additionalProperties": true,
      "required": ["id", "title", "chapter", "source", "definition", "intuition", "example", "pitfall", "related"],
      "properties": {
        "id": { "$ref": "#/$defs/id" },
        "title": { "$ref": "#/$defs/text" },
        "chapter": { "$ref": "#/$defs/text" },
        "source": { "$ref": "#/$defs/text" },
        "definition": { "$ref": "#/$defs/text" },
        "intuition": { "$ref": "#/$defs/text" },
        "example": { "$ref": "#/$defs/text" },
        "pitfall": { "$ref": "#/$defs/text" },
        "related": { "type": "array", "items": { "$ref": "#/$defs/id" } }
      }
    },
    "question": {
      "type": "object",
      "additionalProperties": true,
      "required": ["id", "concept", "chapter", "category", "source", "question", "options", "correct", "option_notes", "explanation"],
      "properties": {
        "id": { "$ref": "#/$defs/id" },
        "concept": { "$ref": "#/$defs/id" },
        "chapter": { "$ref": "#/$defs/text" },
        "category": { "$ref": "#/$defs/text" },
        "source": { "$ref": "#/$defs/text" },
        "question": { "$ref": "#/$defs/text" },
        "options": {
          "type": "array",
          "minItems": 2,
          "maxItems": 4,
          "items": { "$ref": "#/$defs/text" },
          "uniqueItems": true
        },
        "correct": {
          "type": "array",
          "minItems": 1,
          "items": { "type": "integer", "minimum": 0 },
          "uniqueItems": true
        },
        "option_notes": {
          "type": "array",
          "items": { "$ref": "#/$defs/text" }
        },
        "explanation": { "$ref": "#/$defs/text" }
      }
    }
  }
}
```

