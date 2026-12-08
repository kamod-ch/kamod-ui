# Penpot-Adapter

Stand: 2026-12-01. Kein verbundenes Penpot. `penpot.version` wurde nicht gelesen. Es gibt keine Datei- oder Workspace-ID. Die Importschnittstelle ist die Hilfe vom 2026-12-01: [Design Tokens](https://help.penpot.app/user-guide/design-systems/design-tokens/), Tab Tokens, Tools, Import bzw. Export. Eine einzelne JSON-Datei nutzt die Schlüssel der ersten Ebene als Set-Namen. Ein ZIP mit einer JSON-Datei je Set plus `$themes.json` und `$metadata.json` ist der Mehrdatei-Import. Eine Produktversion fehlt, weil keine Instanz geantwortet hat.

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

| Bedeutung          | Quelle in der Auswahl                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Variante `size=md` | `pluginData.kamod.variant` am Input                                                                                                                                   |
| Kindreihenfolge    | `children` von Header: Badge, Titel, Beschreibung                                                                                                                     |
| Feldname Title     | `characters` des Label-Knotens                                                                                                                                        |
| Fehlerbezug        | `pluginData.kamod.describedBy` zeigt auf die Shape-ID des Fehlertexts. Dieselbe Abbildung macht daraus `{ "$ref": "fixture-error" }`. Der Layername ist nicht die ID. |

Eine unbekannte `kamod.component` oder eine Penpot-`componentId` ohne Mapping-Eintrag wird mit dem Auswahlpfad gemeldet.

## Was lief

Fixture-Test, nicht der Werkzeugimport:

`pnpm --filter @kamod-ch/ui exec vitest run scripts/design-contracts/design-penpot.test.mjs`

Der Test führt die Fixture über `selectionToInstance` in das Instanz-JSON und dann durch `renderInstance`. Die Knoten-ID kommt aus der Penpot-Shape-ID oder, wenn sie eindeutig und schemafähig ist, aus `pluginData.kamod.id`. Gleich benannte Geschwister bleiben verschieden. Ein umbenannter Layer behält ID und Referenzen. Die normalisierte Struktur der Fixture entspricht `packages/docs/src/docs/guides/token-pilot/release-note.instance.json`: Komponenten, Reihenfolge, Text und Label-/Fehlerbezug. Das erzeugte TSX importiert `@kamod-ch/ui`, setzt `type="button"` und lässt die Button-Größe weg. Derselbe Lauf prüft den Hover-Alias, das Alpha außerhalb der Penpot-JSON und dass das ZIP `$metadata.json`, `$themes.json` und `components/kamod.json` enthält.

## Lokaler Export, kein Dateitest

`node scripts/penpot-adapter.mjs export <verzeichnis>` schreibt `penpot-tokens.json`, `penpot-tokens.zip` und `penpot-trace.json`. Am 2026-12-01 liegen sie unter `tmp/tool-roundtrip/penpot/` außerhalb des Repos. `node scripts/token-diff.mjs diff penpot penpot-tokens.json penpot-trace.json local-roundtrip.json` vergleicht diesen Adapterexport mit dem Repo. Das ist kein Rückexport aus Penpot. Der Bericht hat 0 Vorschläge, 0 Konflikte, 0 Entfernungen, 0 Reviews und 0 Patches.

`node scripts/penpot-adapter.mjs instance <auswahl.json> <datei.tsx>` liest eine serialisierte Auswahl. Der Lauf mit `fixtures/penpot-release-note.json` ist ein Fixturetest.

Im ZIP steht `space.button.height-watson` als `46px`. `button.hover-background` von Kamod ist nur der Alias `{color.foreground}`; `com.kamod.color-alpha` 0.9 fehlt in der Importdatei. Die Resolver-Spur nennt `oklch(0.145 0 0 / 90%)` für Kamod Light, `oklch(0.985 0 0 / 90%)` für Kamod Dark und `#8e0456` für Watson Light und Dark. Der Watson-Footer steht in der Importdatei als `#000000`; die Spur hat `valueAlpha` 0. Keine dieser Farben wurde in Penpot angesehen.

## Offene Bedienfolge

1. Eine leere Penpot-Datei nur für diesen Test anlegen. Keine Bibliothek als Token-Quelle setzen.
2. Tokens, Tools, Import, `penpot-tokens.zip` wählen.
3. Nichts ändern. Tokens, Tools, Export, die JSON-Datei speichern.
4. `node scripts/token-diff.mjs diff penpot <rückexport.json> penpot-trace.json bericht-unveraendert.json` aus `kamod-ui` ausführen. Erwartet wird `patches=0`, sofern der Rückexport Set-Namen, `$themes` und `$metadata` behält.
5. `space.button.height-watson` in Watson Light und Watson Dark von `46px` auf `48px` setzen. Erneut exportieren.
6. `node scripts/token-diff.mjs diff penpot <zweiter-export.json> penpot-trace.json bericht-48.json`
7. `node scripts/token-diff.mjs apply bericht-48.json <neuer-arbeitsbaum>` nur, wenn der Bericht einen eindeutigen Patch und keine Konflikte enthält.
8. Im Arbeitsbaum die Themes bauen und die Card bei 16px Root-Schriftgröße messen: Watson 48px, Kamod 32px.
9. In Penpot die aufgelöste Hover-Farbe und den Watson-Footer notieren. Die Auswahl der Card mit `children`, `characters`, `id` und `pluginData` `kamod.component`, `kamod.variant`, `kamod.props`, `kamod.for`, `kamod.describedBy` speichern und `node scripts/penpot-adapter.mjs instance auswahl.json karte.tsx` ausführen.

## Was offen ist

Import, unveränderter Rückweg, geänderter Rückweg, Auswahl und die Sichtprüfung in einer Penpot-Datei. Dafür fehlt eine verbundene Instanz. Keine Workspace-ID ist vergeben.
