# Design-Manifest

Stand: 2026-11-29. Entscheidung auf dem offenen PR [#111](https://github.com/kamod-ch/kamod-ui/pull/111), Branch `themes-token-pilot`, Head `73c86efe`. Der Plan prüfte `98d5a027`; diese Entscheidung gilt für den aktuellen PR-Stand.

Die Release-note-Card in `packages/docs/src/docs/guides/token-pilot/TokenPilotPreview.tsx` ist der Referenzfall. Sie zeigt Badge „Draft“, Titel, Beschreibung, ein beschriftetes Input mit `aria-invalid` und verknüpftem Fehlertext sowie den Save-Button. Marke und Modus schalten in einem lokalen `data-theme-scope` um und schreiben das Seitentheme nicht.

## Zuständigkeiten

Fünf Schichten. Ein Wert wandert nur in die Schicht, die ihn besitzt.

| Schicht                        | Besitzt                                                                                    | Pflegt nicht                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Theme-Paket `@kamod-ch/themes` | Werte, Aliase, CSS-Namen, Marke und Modus                                                  | Preact-Props, Texte, Werkzeug-IDs                                  |
| Core `@kamod-ch/ui`            | Preact-API, Variantenrezept, DOM                                                           | Markenwerte, konkrete Formulartexte                                |
| Komponentenvertrag             | Designbedeutung: Teile, vorgesehene Eltern, Zustände, Tokenbindungen, Accessibility-Regeln | Variantenlisten und Defaults, die die API-Extraktion schon liefert |
| Instanzbaum                    | Konkreten Inhalt, Reihenfolge und Beziehungen wie Label und Fehlertext                     | Tokenwerte, werkzeugspezifische IDs                                |
| Adapter                        | Zuordnung von Penpot- oder Figma-IDs auf die stabilen Kamod-IDs                            | die öffentliche Preact-API                                         |

`@kamod-ch/ui/button` lädt weder den Vertrag noch ein Manifest.

## Wo eine Änderung liegt

**Neue Watson-Höhe.** Der Literalwert steht in `packages/themes/tokens/primitives/dimension.json` unter `space.button.height-watson` (heute 46px). Der Alias `button.height` in `packages/themes/tokens/components/watson.json` zeigt auf `{space.button.height-watson}`. Der CSS-Name `--button-height` in `packages/themes/tokens/css-names.json` bleibt, solange der Tokenpfad derselbe ist. `packages/themes/scripts/tokens/build-tokens.mjs` schreibt das CSS. Der Button liest die Variable nur bei `size=default` (`h-(--button-height)` in `Button.tsx`). Der Vertrag `kamod.button` bindet die Eigenschaft `height` an `button.height`, wenn `size=default` ist. Der Zahlenwert steht nicht im Vertrag. Watson definiert `button.gap` nicht; Kamod aliaset `button.gap` auf `{space.button.gap}`. Eine fehlende Watson-Lücke bleibt eine Theme-Aussage und wird kein Core-Sonderfall.

**Neue Button-Variante.** Die Achse liegt im Rezept `button` in `packages/core/src/components/button/Button.tsx`. Braucht die Variante einen neuen Token, kommen Pfad und Alias ins Theme-Paket und der CSS-Name nach `css-names.json`. Der Vertrag beschreibt die Bedeutung und die bedingte Bindung, zum Beispiel die Hover-Farbe von `variant=default` über `button.hover-background`. Die Liste der Varianten und der Default `default` bleiben in der generierten Komponenten-API. `href`, `asChild` und `variant=link` sind drei verschiedene Bedeutungen: Anker, Slot auf dem Kind, reine Darstellung. Die Instanz setzt die Prop. Ein Adapter bildet die Werkzeugeigenschaft auf die Achse ab.

**Neuer Card-Teil.** Die öffentliche API erzwingt die Verschachtelung nicht. `Card` rendert ein `div` und seine Kinder. Header, Title, Description, Content, Footer und Action sind komponierbare Exporte unter `packages/core/src/components/card/`. Ein neuer Teil bekommt eine Datei daneben, einen Export und eine stabile ID unter `kamod.card` mit dem vorgesehenen Elternteil. Ein Token kommt nur dazu, wenn der Teil eine eigene Rolle braucht, und dann in `packages/themes/tokens/components/kamod.json` und `components/watson.json`. Die Release-note-Instanz referenziert nur die Teile, die sie verwendet.

## Pilot-IDs

- `kamod.button`
- `kamod.input`
- `kamod.badge`
- `kamod.card`
- `kamod.textarea`

Jeder öffentlich referenzierte Card-Teil hängt an `kamod.card`, zum Beispiel `kamod.card.title`. Interne Rezeptflags wie `isLink` beim Badge sind keine öffentlichen Props und bekommen keine eigene Familien-ID.

## Komponenten-API

`packages/docs/src/docs/generated/component-api.json` schreibt `scripts/generate-component-docs.mjs`. Die Extraktion ist `buildComponentApiManifest` in `scripts/component-api-manifest.mjs`.

Aufruf: `pnpm docs:components`. Die Docs rufen `node ../../scripts/generate-component-docs.mjs --if-stale` im Dev-Server und `--no-build` im Docs-Build. CI prüft über `pnpm test:ci` mit `pnpm docs:components --check --no-build`.

## Manifest

`pnpm build:design-manifest` schreibt `packages/core/src/design/design-system.manifest.json`. `pnpm check:design-manifest` prüft, dass die Datei zum Quellstand passt. Der Builder liest die Pilotverträge, `buildComponentApiManifest` und die Tokenauflösung aus `packages/themes/scripts/tokens/build-tokens.mjs`. Varianten und Defaults kommen aus der Komponenten-API. Nur eine Achse, die dort keinen Union-Typ hat, wird aus dem Rezept ergänzt. `@kamod-ch/ui` importiert das Manifest nicht. Der Button-Export zeigt auf `dist` und lädt die Datei nicht.

Jede Bindung wird je Marke und Modus an den ausgelieferten Regeln von `packages/themes/src/theme.css` aufgelöst, in Importreihenfolge. `defined` heißt, die eigene Kombination setzt die Custom Property oder definiert den Token, ohne dass eine CSS-Regel ihn überschreibt. `inherited` heißt, eine frühere passende Regel einer anderen Kombination setzt den Wert. `notApplicable` heißt, diese Kombination definiert den Token nicht und keine passende Regel setzt die Property. Ein unbekannter Tokenpfad ist ein Fehler. Eine Bindung, die nur eine Marke definiert, ist erlaubt.

Die eingecheckte Datei trägt `sourceHash`, den SHA-256 der kanonischen Ausgabe ohne dieses Feld. Sie trägt keine Git-Revision. `build:design-manifest` gibt die Revision nur auf der Konsole aus, damit der Commit die Prüfsumme nicht verschiebt.

`schemaVersion` steigt, wenn eine öffentliche ID oder ein öffentlicher Variantenwert entfernt wird. Neue IDs, Teile und Variantenwerte bleiben auf derselben Version. Der Drift-Check vergleicht die neu erzeugte Datei mit dem eingecheckten Artefakt. Die Kompatibilität liest das Manifest der Basisrevision aus `DESIGN_MANIFEST_BASE`: im Pull Request `pull_request.base.sha`, beim Push `github.event.before`. CI holt diese Revision mit `git fetch --depth=1`, auch wenn der Checkout flach ist. Ein Push ohne Vorgänger, nur Nullen, und eine erreichbare Basis ohne Artefaktdatei gelten als Einführung. Lokal ohne Variable ist die Basis `merge-base` mit `origin/main`, `main`, `origin/master` oder `master`. Eine unerreichbare angegebene Revision ist ein Fehler und wird nicht als Einführung gewertet.

Die Release-note-Card hat ein eigenes Instanzschema, `packages/core/src/design/instance.schema.json`. `pnpm build:design-instance` schreibt daraus `ReleaseNoteCard.tsx`. Das ist nicht das Katalogschema.

Der Penpot-Adapter und die getrennte Prüfung von Fixture und nicht ausgeführtem Dateiimport stehen in [penpot-adapter.md](./penpot-adapter.md). Der Figma-Adapter steht in [figma-adapter.md](./figma-adapter.md). Der Drei-Wege-Vergleich der Tokens steht in [token-diff.md](./token-diff.md). Die nächste Vertragsgruppe steht in [design-expansion.md](./design-expansion.md).

## Folgebranch

Die Verträge, das Manifest und der TSX-Generator liegen nicht in diesem PR. Basis ist `themes-token-pilot` bei `73c86efe`, solange #111 offen ist. Nach dem Merge ist die Basis `main`.
