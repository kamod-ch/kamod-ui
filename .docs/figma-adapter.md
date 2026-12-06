# Figma-Adapter

Stand: 2026-12-01. Das Figma-Konto ist verbunden. Sitze: watson Product, Gast, Pro, Dev; syncthing, Admin, Starter, Full. Code Layers sind auf beiden Plänen an. Eine Kamod-Datei ist nicht verknüpft. `fileKey` bleibt `null`. Eine neue Testdatei wurde nicht angelegt: `create_new_file` verlangt bei mehreren Plänen eine Auswahl. Der Variablen-REST `GET/POST /v1/files/:file_key/variables` ist für Enterprise-Vollmitglieder beschrieben. Keiner der beiden Pläne ist Enterprise. Der Aufruf wurde nicht ausgeführt. Die erreichbare Schreibschnittstelle für eine Design-Datei ist die Plugin-API über `use_figma`, sobald eine `fileKey` existiert.

## Was die Umgebung hergibt

Die REST-Endpunkte `GET` und `POST /v1/files/:file_key/variables` sind in der Figma-Doku für Enterprise-Vollmitglieder beschrieben. Dieses Konto hat keinen Enterprise-Sitz. Der Aufruf wurde nicht ausgeführt.

Erlaubte Variablentypen laut derselben Doku: `BOOLEAN`, `FLOAT`, `STRING`, `COLOR`. Ein Alias ist `{ "type": "VARIABLE_ALIAS", "id" }`. Eine Farbe mit getrenntem Alpha ist ein `VariableComposedColor` mit `color` und `opacity` von 0 bis 100. Eine Collection hat höchstens 40 Modes. Der Pilot nutzt vier: `kamod/light`, `kamod/dark`, `watson/light`, `watson/dark`.

`FLOAT` verwirft die Einheit. Dimensionen gehen deshalb als `STRING` (`2rem`, `46px`). OKLCH hat keinen nativen `COLOR`-Wert. Ein OKLCH-Literal bleibt `STRING` plus Farbraum in der Sidecar. Ein Alias auf eine Farbe bleibt `COLOR`. `button.hover-background` bei Kamod wird `{ "color": { "type": "VARIABLE_ALIAS", "id": null }, "opacity": 90 }`. Die `id` ist `null`, weil keine Variable in einer Datei existiert. Aliasname, `colorSpace`, `com.kamod.color-alpha` und die sichtbare Farbe (`oklch(… / 90%)`) stehen in `sidecar`, nicht im verlustbehafteten Mode-Wert.

## Lesen einer Auswahl

Kleinster Pfad, der ohne Enterprise-Variablen-API auskommt: `figma.currentPage.selection`. Kinder stehen in `children`, Text in `characters`, Varianten in `componentProperties`. Bedeutungen, die keine Komponenteneigenschaft sind, stehen in `sharedPluginData.kamod`.

`packages/core/src/design/figma-mapping.json` mappt `Size` auf `size` und `Type` auf `type`. `componentKey` ist `null`. Eine unbekannte Eigenschaft wird mit dem Knotenpfad gemeldet.

Pflichtaktion, die hier nicht ausgeführt wurde: die Card in einer Datei auswählen. MCP `get_design_context` und `get_variable_defs` brauchen dieselbe Datei.

## Was lief

Fixture-Test, nicht der Dateiimport:

`pnpm --filter @kamod-ch/ui exec vitest run scripts/design-contracts/design-figma.test.mjs`

Die Fixture `packages/core/scripts/design-contracts/fixtures/figma-release-note.json` bildet jede Knoten-ID aus der Figma-ID (`1:8` wird `n1x8`) oder, wenn sie eindeutig und schemafähig ist, aus `sharedPluginData.kamod.id`. Penpot behält eine schemafähige Shape-ID (`fixture-label`). Anzeigenamen bleiben editierbar. Gleichheit mit der Release-note-Card und zwischen beiden Adaptern gilt für die normalisierte Struktur: öffentliche Komponenten, Reihenfolge, Text und Label-/Fehlerbezug. `renderInstance` importiert `@kamod-ch/ui` und setzt keine Button-Größe.

## Lokaler Export, kein Dateitest

`node scripts/figma-adapter.mjs export <datei.json>` schreibt die Variablen-Nutzlast. Am 2026-12-01 liegt sie unter `tmp/tool-roundtrip/figma/variables.json`. `node scripts/token-diff.mjs diff figma variables.json local-roundtrip.json` vergleicht diese Nutzlast mit dem Repo. Das ist kein Rücklesen aus einer Figma-Datei. Der Bericht hat 0 Vorschläge, 0 Konflikte, 0 Entfernungen, 0 Reviews und 0 Patches. `card/footer-background` steht darin für Watson Light und Dark auf `{ r: 0, g: 0, b: 0, a: 0 }`. `space/button/height-watson` steht auf `46px`.

`node scripts/figma-adapter.mjs instance <auswahl.json> <datei.tsx>` liest eine serialisierte Auswahl. Der Lauf mit `fixtures/figma-release-note.json` ist ein Fixturetest.

## Offene Bedienfolge

1. Einen der beiden Pläne wählen. Eine eigene Design-Datei `Kamod token pilot test` anlegen und die `fileKey` notieren.
2. Die Variablen aus `variables.json` in diese Datei schreiben. Der Enterprise-REST wurde nicht benutzt. Die Plugin-API kann die Collection `Kamod` mit den vier Modes anlegen.
3. Dieselbe Datei unberührt auslesen und als Nutzlast mit `variables`, `variableModeValues` und `sidecar` speichern.
4. `node scripts/token-diff.mjs diff figma <rückexport.json> bericht-unveraendert.json` Erwartet wird `patches=0`.
5. `space/button/height-watson` in Watson Light und Watson Dark auf `48px` setzen, beide Darstellungen gleich halten, erneut auslesen.
6. `node scripts/token-diff.mjs diff figma <zweiter-export.json> bericht-48.json`
7. `node scripts/token-diff.mjs apply bericht-48.json <neuer-arbeitsbaum>` nur bei einem eindeutigen Patch ohne Konflikt.
8. Im Arbeitsbaum bei 16px Root-Schriftgröße messen: Watson 48px, Kamod 32px. Den Watson-Footer auf Deckkraft 0 prüfen.
9. Die Card auswählen und `node scripts/figma-adapter.mjs instance auswahl.json karte.tsx` ausführen. Die Auswahl braucht `id`, `children`, `characters`, `componentProperties` und `sharedPluginData.kamod`.

## Was offen ist

Variablen-Import, Rücklesen, die Höhenänderung, die Auswahl und Code Connect. Dafür fehlt eine Datei-ID und die Planauswahl.
