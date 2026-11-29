# Penpot-Adapter

Stand: 2026-11-29. Kein verbundenes Penpot. `penpot.version` wurde nicht gelesen. Es gibt keine Datei- oder Workspace-ID.

## Importformat

Geprüft gegen die Penpot-Hilfe zu Design Tokens, nicht gegen einen Import in eine Datei.

- Eine JSON-Datei: Schlüssel der ersten Ebene sind Set-Namen. `$themes` und `$metadata` sind die Steuerdateien, keine Token-Sets.
- Ein ZIP mit einer JSON-Datei je Set, plus `$themes.json` und `$metadata.json`.
- Ein Alias bleibt `{pfad}`. Dimensionen und Farben werden als Zeichenkette ausgegeben (`46px`, Hex oder `oklch(...)`), weil der Tokens-Studio-Export, den Penpot einliest, keine DTCG-Objekte und keine `$extensions` trägt.

`scripts/penpot-adapter.mjs` baut dieses Dokument aus `packages/themes/tokens/manifest.json` und denselben Dateien, die der Token-Build je Marke und Modus zusammenführt. `button.hover-background` steht im Penpot-JSON als Alias `{color.foreground}` ohne `com.kamod.color-alpha`. Alias, Alpha und die sichtbare Farbe (`oklch(… / 90%)` bei Kamod) liegen in der Sidecar-Spur `trace` und `visible`, außerhalb der verlustbehafteten Datei. Watson setzt denselben Token ohne Alpha.

## Lesen einer Auswahl

Kleinster Pfad laut Plugin-API: `penpot.selection` (`content:read`). Die Form hat `children` in Zeichenreihenfolge, `characters` für Text und `component()` für die Bibliothekskomponente. `switchVariant` ist kein Lesepfad; die Achse kann als `Property 1` zurückkommen.

Pflichtaktion, die hier nicht ausgeführt wurde: die Release-note-Card auswählen und die Auswahl serialisieren, inklusive `children`, `characters`, `component().id` und der Plugin-Daten `kamod.component`, `kamod.variant`, `kamod.props`, `kamod.for`, `kamod.describedBy`.

`packages/core/src/design/penpot-mapping.json` hält die Zuordnung Kamod-ID → Penpot-Komponente. `penpotComponentId` ist `null`, bis eine Bibliothek die ID liefert. Bedeutungen, die Penpot nicht trägt, bleiben Pflichtfelder in den Plugin-Daten: Variante, Label-Bezug, Fehlerbezug, `aria-invalid`.

Herkunft in der Fixture `packages/core/scripts/design-contracts/fixtures/penpot-release-note.json`:

| Bedeutung          | Quelle in der Auswahl                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| Variante `size=md` | `pluginData.kamod.variant` am Input                                                                     |
| Kindreihenfolge    | `children` von Header: Badge, Titel, Beschreibung                                                       |
| Feldname Title     | `characters` des Label-Knotens                                                                          |
| Fehlerbezug        | `pluginData.kamod.describedBy` zeigt auf die Shape-ID des Fehlertexts und wird zu `{ "$ref": "error" }` |

Eine unbekannte `kamod.component` oder eine Penpot-`componentId` ohne Mapping-Eintrag wird mit dem Auswahlpfad gemeldet.

## Was lief

Fixture-Test, nicht der Werkzeugimport:

`pnpm --filter @kamod-ch/ui exec vitest run scripts/design-contracts/design-penpot.test.mjs`

Der Test führt die Fixture über `selectionToInstance` in das Instanz-JSON und dann durch `renderInstance`. Das Instanz-JSON ist dasselbe Dokument wie `packages/docs/src/docs/guides/token-pilot/release-note.instance.json`. Das erzeugte TSX importiert `@kamod-ch/ui`, setzt `type="button"` und lässt die Button-Größe weg. Derselbe Lauf prüft den Hover-Alias, das Alpha außerhalb der Penpot-JSON und dass das ZIP `$metadata.json`, `$themes.json` und `components/kamod.json` enthält.

## Was offen ist

Ein Import des ZIP oder der Einzeldatei in eine Penpot-Datei. Dafür fehlt eine verbundene Instanz. Keine Workspace-ID ist vergeben.
