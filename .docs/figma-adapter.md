# Figma-Adapter

Stand: 2026-11-29. Das Figma-Konto ist verbunden. Sitze: watson Product, Gast, Pro; syncthing, Admin, Starter. Code Layers sind auf beiden Plänen an. Eine Kamod-Datei ist im Repo nicht verknüpft. `fileKey` bleibt `null`.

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

Die Fixture `packages/core/scripts/design-contracts/fixtures/figma-release-note.json` erzeugt dasselbe Instanzdokument wie `packages/docs/src/docs/guides/token-pilot/release-note.instance.json`, und damit dieselbe Instanz wie die Penpot-Fixture. Die Figma-Knoten-IDs (`1:8`) und die Penpot-Shape-IDs (`fixture-label`) bleiben außen vor. `renderInstance` importiert `@kamod-ch/ui` und setzt keine Button-Größe.

## Was offen ist

Variablen-Import in eine Datei, Lesen einer echten Auswahl, Code Connect. Dafür fehlt eine Datei-ID.
