# Axiom Learning Package Schema

Format `axiom-pack-v1` – kompatibel mit Axiom Mobile 2.6.1 bis 2.35.1 (Stand 31.12.2026; seit 2.6.1 keine inkompatiblen Formatänderungen, nur optionale Ergänzungen wie `grimoireEntries` und Szenen-`audio`). Jedes neue Paket soll eine SemVer-Version wie `1.0.0` enthalten; ältere Pakete ohne Versionsfeld werden als `1.0.0` behandelt.

Dieses Dokument beschreibt das aktuelle Importformat und enthält ein JSON-Schema nach Draft 2020-12. ChatGPT kann damit Lernpakete erstellen, die Axiom lokal importiert. Axiom benötigt dafür keine KI-API.

## Regeln für Ersteller

- Ein Lernpaket ist ein JSON-Objekt mit `format`, stabiler `id`, `version`, `title`, `source`, `concepts` und `questions`. Bei einem Story-only-Paket bleiben `concepts` und `questions` leer und `stories` muss mindestens eine Geschichte enthalten.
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

- Geschichten können im Lernpaket als optionales Feld `stories` importiert werden. Ein `axiom-pack-v1` darf auch ausschließlich Geschichten enthalten: `concepts` und `questions` sind dann leere Arrays, `stories` enthält mindestens eine Story. Solche Storypakete lassen sich über denselben JSON-Import wie Lernpakete hinzufügen; sie erscheinen nicht als leeres Lernpaket in der Paketverwaltung und verändern keine Fragen, Begriffe oder Reviews. Ein vollständiges Lernpaket mit Fragen/Begriffen und `stories` importiert alle Inhalte zusammen.
- Für unabhängige Ergänzungen und Aktualisierungen sind sowohl eine einzelne Datei im Format `axiom-story-v1` als auch ein Storypaket im Format `axiom-pack-v1` zulässig. Bei Änderungen an einer bestehenden Geschichte muss deren eigene SemVer-Version steigen. Gleiche Story-ID plus gleiche Version und gleicher Inhalt ist ein idempotenter Import.
- `lecture` muss dem Vorlesungsnamen der Karte entsprechen; `chapter` muss exakt einem importierten Kapitel-/Unterkapitelnamen entsprechen. Kapitelverweise auf Lexikonbegriffe und Quizfragen werden beim Anzeigen aufgelöst; fehlende Ziele verhindern den Story-Import nicht.
- Szene-Hintergründe und Charaktere werden über lokale Asset-IDs ausgewählt. Unbekannte IDs bleiben importierbar und fallen in der Darstellung auf ein vorhandenes Offline-Asset zurück. Formeln werden als Unicode-/Klartext dargestellt; es gibt keinen extern geladenen Formelsatz.
- Story-Lesestand, Szenenbesuche, Verständnisfragen und einmalige XP-Belohnungen liegen im versionierten RPG-Spielstand und werden mit `axiom-backup-v1` gesichert. Eine Story-Belohnung wird pro stabiler Story-ID höchstens einmal vergeben; Quiz-Reviews und Lernfortschritt bleiben davon getrennt.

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

Das Lernpaketschema akzeptiert nun optional `stories`. Story-IDs und Story-Versionen werden getrennt von der Paketversion verwaltet. Das optionale Feld bleibt rückwärtskompatibel zu bisherigen `axiom-pack-v1`-Paketen.

Das Schema bildet die Pflichtfelder und Typen des aktuellen Importers ab. IDs und Felder wie `related` und `concept` werden zusätzlich durch den Importer im Kontext des vorhandenen lokalen Bestands geprüft. Der Importer ignoriert unbekannte Eigenschaften nicht zwingend beim Speichern, aber aktuelle UI-Ansichten stellen nur die dokumentierten v1-Felder dar; optionale Erweiterungsfelder sind daher keine portable v1-Funktion.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://axiom-mobile.local/schemas/learning-package-v1.schema.json",
  "title": "Axiom Learning Package v1",
  "type": "object",
  "additionalProperties": true,
  "required": [
    "format",
    "id",
    "title",
    "source",
    "concepts",
    "questions"
  ],
  "properties": {
    "format": {
      "const": "axiom-pack-v1"
    },
    "id": {
      "$ref": "#/$defs/id"
    },
    "version": {
      "type": "string",
      "pattern": "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$",
      "default": "1.0.0",
      "description": "Für neue Pakete verpflichtend empfohlen; fehlt das Feld in einem Altpaket, setzt Axiom 1.0.0 ein."
    },
    "title": {
      "$ref": "#/$defs/text"
    },
    "source": {
      "$ref": "#/$defs/text"
    },
    "concepts": {
      "type": "array",
      "maxItems": 2000,
      "items": {
        "$ref": "#/$defs/concept"
      }
    },
    "questions": {
      "type": "array",
      "maxItems": 5000,
      "items": {
        "$ref": "#/$defs/question"
      }
    },
    "stories": {
      "type": "array",
      "maxItems": 200,
      "items": {
        "$ref": "#/$defs/story"
      },
      "description": "Optionale, unabhängig versionierte Geschichten. Story-IDs und Versionen gelten separat von der Lernpaketversion."
    }
  },
  "anyOf": [
    {
      "properties": {
        "concepts": {
          "minItems": 1
        }
      }
    },
    {
      "properties": {
        "questions": {
          "minItems": 1
        }
      }
    },
    {
      "properties": {
        "stories": {
          "minItems": 1
        }
      }
    }
  ],
  "$defs": {
    "id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}$",
      "not": {
        "enum": [
          "__proto__",
          "constructor",
          "prototype"
        ]
      }
    },
    "text": {
      "type": "string",
      "minLength": 1,
      "pattern": "\\S"
    },
    "concept": {
      "type": "object",
      "additionalProperties": true,
      "required": [
        "id",
        "title",
        "chapter",
        "source",
        "definition",
        "intuition",
        "example",
        "pitfall",
        "related"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "title": {
          "$ref": "#/$defs/text"
        },
        "chapter": {
          "$ref": "#/$defs/text"
        },
        "source": {
          "$ref": "#/$defs/text"
        },
        "definition": {
          "$ref": "#/$defs/text"
        },
        "intuition": {
          "$ref": "#/$defs/text"
        },
        "example": {
          "$ref": "#/$defs/text"
        },
        "pitfall": {
          "$ref": "#/$defs/text"
        },
        "related": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/id"
          }
        }
      }
    },
    "question": {
      "type": "object",
      "additionalProperties": true,
      "required": [
        "id",
        "concept",
        "chapter",
        "category",
        "source",
        "question",
        "options",
        "correct",
        "option_notes",
        "explanation"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "concept": {
          "$ref": "#/$defs/id"
        },
        "chapter": {
          "$ref": "#/$defs/text"
        },
        "category": {
          "$ref": "#/$defs/text"
        },
        "source": {
          "$ref": "#/$defs/text"
        },
        "question": {
          "$ref": "#/$defs/text"
        },
        "options": {
          "type": "array",
          "minItems": 2,
          "maxItems": 4,
          "items": {
            "$ref": "#/$defs/text"
          },
          "uniqueItems": true
        },
        "correct": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "integer",
            "minimum": 0,
            "maximum": 3
          },
          "uniqueItems": true
        },
        "option_notes": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/text"
          }
        },
        "explanation": {
          "$ref": "#/$defs/text"
        }
      }
    },
    "dialogue": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "speaker",
        "text"
      ],
      "properties": {
        "speaker": {
          "$ref": "#/$defs/text"
        },
        "characterId": {
          "$ref": "#/$defs/id"
        },
        "text": {
          "$ref": "#/$defs/text"
        }
      }
    },
    "storyQuestion": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "prompt",
        "options",
        "correct",
        "explanation"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "prompt": {
          "$ref": "#/$defs/text"
        },
        "options": {
          "type": "array",
          "minItems": 2,
          "maxItems": 4,
          "items": {
            "$ref": "#/$defs/text"
          }
        },
        "correct": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "integer",
            "minimum": 0,
            "maximum": 3
          },
          "uniqueItems": true
        },
        "optionNotes": {
          "type": "array",
          "minItems": 2,
          "maxItems": 4,
          "items": {
            "$ref": "#/$defs/text"
          },
          "description": "Optionale individuelle Erklärung je Antwortoption; Länge muss der Optionenliste entsprechen."
        },
        "explanation": {
          "$ref": "#/$defs/text"
        }
      }
    },
    "grimoireEntry": {
      "type": "object",
      "additionalProperties": false,
      "description": "Kuratierter Grimoire-Eintrag (Buch der mathematischen Magie); wird von game/story-system.js validiert.",
      "required": [
        "id",
        "title"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "title": {
          "$ref": "#/$defs/text"
        },
        "conceptId": {
          "$ref": "#/$defs/id"
        },
        "formula": {
          "$ref": "#/$defs/text"
        },
        "statement": {
          "$ref": "#/$defs/text"
        },
        "proofIdea": {
          "$ref": "#/$defs/text"
        },
        "example": {
          "$ref": "#/$defs/text"
        },
        "pitfall": {
          "$ref": "#/$defs/text"
        },
        "source": {
          "$ref": "#/$defs/text"
        }
      }
    },
    "storyScene": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "backgroundId"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "title": {
          "$ref": "#/$defs/text"
        },
        "backgroundId": {
          "$ref": "#/$defs/id"
        },
        "characterId": {
          "$ref": "#/$defs/id"
        },
        "narratorText": {
          "type": "string"
        },
        "dialogues": {
          "type": "array",
          "maxItems": 30,
          "items": {
            "$ref": "#/$defs/dialogue"
          }
        },
        "mathematicalExplanation": {
          "type": "string"
        },
        "application": {
          "$ref": "#/$defs/text"
        },
        "source": {
          "$ref": "#/$defs/text"
        },
        "formulas": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1
          }
        },
        "lexiconRefs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/id"
          },
          "uniqueItems": true
        },
        "quizRefs": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/id"
          },
          "uniqueItems": true
        },
        "questions": {
          "type": "array",
          "maxItems": 20,
          "items": {
            "$ref": "#/$defs/storyQuestion"
          }
        },
        "grimoireEntries": {
          "type": "array",
          "maxItems": 10,
          "items": {
            "$ref": "#/$defs/grimoireEntry"
          }
        },
        "audio": {
          "$ref": "#/$defs/sceneAudio"
        }
      },
      "anyOf": [
        {
          "required": [
            "narratorText"
          ]
        },
        {
          "required": [
            "dialogues"
          ]
        },
        {
          "required": [
            "mathematicalExplanation"
          ]
        },
        {
          "required": [
            "formulas"
          ]
        },
        {
          "required": [
            "questions"
          ]
        }
      ]
    },
    "storyReward": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "type",
        "amount",
        "label"
      ],
      "properties": {
        "id": {
          "$ref": "#/$defs/id"
        },
        "type": {
          "const": "xp"
        },
        "amount": {
          "type": "integer",
          "minimum": 1,
          "maximum": 1000
        },
        "label": {
          "$ref": "#/$defs/text"
        }
      }
    },
    "story": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "version",
        "lecture",
        "chapter",
        "title",
        "description",
        "scenes"
      ],
      "properties": {
        "format": {
          "const": "axiom-story-v1",
          "description": "Nur bei einem eigenständigen Story-Import erforderlich; innerhalb von stories im Lernpaket weglassen."
        },
        "id": {
          "$ref": "#/$defs/id"
        },
        "version": {
          "type": "string",
          "pattern": "^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$"
        },
        "lecture": {
          "$ref": "#/$defs/text"
        },
        "chapter": {
          "$ref": "#/$defs/text"
        },
        "title": {
          "$ref": "#/$defs/text"
        },
        "description": {
          "$ref": "#/$defs/text"
        },
        "scenes": {
          "type": "array",
          "minItems": 1,
          "maxItems": 200,
          "items": {
            "$ref": "#/$defs/storyScene"
          }
        },
        "rewards": {
          "type": "array",
          "maxItems": 10,
          "items": {
            "$ref": "#/$defs/storyReward"
          }
        }
      }
    },
    "sceneAudio": {
      "type": "object",
      "additionalProperties": false,
      "description": "Optionale Audioauswahl dieser Szene. Alle Sounds werden lokal/offline abgespielt; IDs verweisen auf die Kataloge im AudioManager.",
      "properties": {
        "musicId": {
          "type": "string",
          "enum": [
            "fantasy-orchestral-theme-v1",
            "getting-a-haircut-v1",
            "baby-bear-v1",
            "main-menu",
            "world-map",
            "hero",
            "region-ruins",
            "region-frostpeak",
            "region-emberfoundry",
            "region-moonarchive",
            "story",
            "boss",
            "victory",
            "defeat"
          ],
          "description": "Einer der 3 echten Offline-Titel (fantasy-orchestral-theme-v1, getting-a-haircut-v1, baby-bear-v1) oder einer der 11 Legacy-Aliase aus LEGACY_MUSIC_ALIASES (seit v2.34.2); hero setzt den laufenden Titel fort, alle übrigen Aliase spielen einen der 3 Titel."
        },
        "enterEffectId": {
          "type": "string",
          "enum": [
            "answer-correct",
            "answer-wrong",
            "navigation",
            "dialogue",
            "attack",
            "hit",
            "critical-hit",
            "level-up",
            "quest-complete",
            "item-unlock",
            "victory",
            "defeat",
            "combo",
            "comeback",
            "trophy-inspect"
          ],
          "description": "Ein Effekt beim ersten Öffnen dieser Szene."
        },
        "dialogueEffectId": {
          "type": "string",
          "enum": [
            "answer-correct",
            "answer-wrong",
            "navigation",
            "dialogue",
            "attack",
            "hit",
            "critical-hit",
            "level-up",
            "quest-complete",
            "item-unlock",
            "victory",
            "defeat",
            "combo",
            "comeback",
            "trophy-inspect"
          ],
          "description": "Effekt pro Szene mit Dialogzeilen; Standard ist dialogue."
        }
      }
    }
  }
}
```


## Audio-IDs für Story-Szenen

Jede kanonische Story-Szene darf ein optionales `audio`-Objekt enthalten. Diese IDs wählen bereits enthaltene, offline verfügbare Titel und Effekte aus; ein Import kann keine Audiodateien, Skripte oder externen URLs einschleusen. Bestehende Stories ohne `audio` bleiben kompatibel.

```json
"audio": {
  "musicId": "region-frostpeak",
  "enterEffectId": "quest-complete",
  "dialogueEffectId": "dialogue"
}
```

`musicId` verweist auf genau **3 echte Titel** (`fantasy-orchestral-theme-v1`, `getting-a-haircut-v1`, `baby-bear-v1`) oder auf einen der **11 Legacy-Aliase** aus `LEGACY_MUSIC_ALIASES` in `game/audio-manager.js` (seit v2.34.2): `main-menu`, `hero`, `world-map`, `region-ruins`, `region-frostpeak`, `region-emberfoundry`, `region-moonarchive`, `story`, `boss`, `victory`, `defeat`. `hero` bedeutet, den laufenden Titel fortzusetzen; alle anderen Aliase spielen einen der 3 echten Titel (z. B. `main-menu`, `world-map`, `boss` → `fantasy-orchestral-theme-v1`). Die früheren synthetischen Szenen-Tracks existieren seit v2.34.2 nicht mehr als eigene Dateien; Aliase bleiben nur für bestehende Storys und Backups gültig. Die Dateipfade aller Titel sind lokal, MP3-kompatibel und versionsgebunden (zum Beispiel `getting-a-haircut-v1.mp3`). Wiedergabemodus, Titelauswahl und Lautstärken sind lokale App-Einstellungen und gehören nicht in Lernpakete. `enterEffectId` und `dialogueEffectId` verwenden `answer-correct`, `answer-wrong`, `navigation`, `dialogue`, `attack`, `hit`, `critical-hit`, `level-up`, `quest-complete`, `item-unlock`, `victory`, `defeat`, `combo`, `comeback` oder `trophy-inspect`. Dialogeffekte werden pro geöffneter Szene höchstens einmal gespielt.

## Grimoire-Einträge in Story-Szenen

Seit v2.24.0 darf jede kanonische Story-Szene optional `grimoireEntries` enthalten (max. 10 Einträge). Sie füllen das Grimoire („Buch der mathematischen Magie“) und werden von `game/story-system.js` validiert; das JSON-Schema bildet dieselben Regeln ab (wegen `additionalProperties: false` in `storyScene` ist das Feld dort explizit aufgeführt).

- Pflicht: `id` (stabile ID, innerhalb der Szene eindeutig) und `title` (Text).
- Optional: `conceptId` (Begriffs-ID) sowie die Textfelder `formula`, `statement`, `proofIdea`, `example`, `pitfall`, `source`.
- Das Legacy-Feld `grimoire_entries` wird beim Import auf `grimoireEntries` normalisiert.

```json
"grimoireEntries": [
  {
    "id": "grimoire-beispiel",
    "title": "Gradformel",
    "conceptId": "gradformel",
    "formula": "[M:K] = [M:L]·[L:K]",
    "statement": "Grade multiplizieren sich in Körpertürmen.",
    "source": "Skript, Abschnitt 1.2"
  }
]
```

## Eigenständiges Story-Format

Storytexte, Dialoge, Formeln und mathematische Erklärungen werden extern anhand des Vorlesungsskripts erstellt. Axiom stellt diese Inhalte nur dar, importiert und speichert sie; es prüft keine mathematische Richtigkeit und benötigt dafür keine KI-API.

Eine Story-Datei kann getrennt von Lernpaketfragen importiert werden. Der Import aktualisiert ausschließlich die Storybibliothek. Die Story wird nur dann einem Ort auf der Weltkarte zugeordnet, wenn Vorlesungsname und Kapitelname exakt mit den importierten Lernpaketen übereinstimmen. Das Story-only-Beispielpaket [`examples/algebra-kapitel-1-storypaket.json`](examples/algebra-kapitel-1-storypaket.json) enthält drei Geschichten für Kapitel 1.1, 1.2 und 1.3, 24 Szenen und elf Verständnisfragen. Eine kompakte Einzelszene zum Format bleibt unter [`examples/axiom-story-example.json`](examples/axiom-story-example.json).

Für eigenständige Dateien ist das Story-Objekt mit `format: "axiom-story-v1"` das Wurzelobjekt. Innerhalb `stories` eines Lernpakets wird das Storyobjekt direkt ohne eigenes `format`-Feld eingetragen; dafür gilt die `$defs.story`-Definition im Lernpaketschema. Der Importer akzeptiert außerdem das ältere Erstellungsformat mit `subject`, `background_id`, `character_id`, `narration`, `explanation`, `lexicon_refs`, `quiz_refs` und `challenge`. Es wird beim Einlesen in die kanonischen Felder `lecture`, `backgroundId`, `characterId`, `narratorText`, `mathematicalExplanation`, `lexiconRefs`, `quizRefs` und `questions` überführt. Eine numerische Storyversion wie `1` wird als `1.0.0` gelesen; vorhandene Dialoge, Formeln, Anwendungstexte, Quellen, Referenz-IDs und Antwortnotizen bleiben erhalten. Für neue Geschichten soll das unten dokumentierte kanonische Format verwendet werden. Die eigenständige Storydatei wird zusätzlich durch [schemas/axiom-story-v1.schema.json](schemas/axiom-story-v1.schema.json) geprüft.
