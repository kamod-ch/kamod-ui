# Token-Diff

Stand: 2026-11-29. `scripts/token-diff.mjs` vergleicht drei Sichten desselben Tokenpfads: eine verankerte Basis, den aktuellen Repo-Stand und einen normalisierten Werkzeugexport.

Die Basis trägt `revision` (`git rev-parse HEAD`) und `contentHash`, den SHA-256 der kanonischen Sicht ohne den rohen Blattwert. Die Revision steht nicht in einer eingecheckten Manifest-Datei.

Ein Vorschlag nennt Tokenpfad, Marke, Modus, vorher, nachher, den eigenen Alias, die weiteren Aliase desselben Blattes und die Quelldatei des Blattes. Ein Patch entsteht nur, wenn alle definierten Nutzer desselben Blattes denselben neuen Literalwert wollen und der Blattwert eine Dimension oder eine Zahl mit derselben Einheit ist. Ein flaches Literal bei gleichem sichtbaren Wert ersetzt keinen Alias. Ein geerbter Wert wird kein Marken-Override. Ein verlorenes `com.kamod.color-alpha` bleibt ein Verlust und wird nicht still nachgezogen. Eine unbekannte Werkzeug-ID bleibt unbekannter Eintrag. Weichen Repo und Werkzeug vom Basiswert in verschiedene Richtungen ab, ist das ein Konflikt ohne Patch.

`space.button.height-watson` hängt an beiden Watson-Modi. Ändert der Export nur einen Modus, bleibt der Patch aus und die Sicht meldet `shared-leaf`. Ändern beide Modi auf 48px, schreibt der Patch nur `packages/themes/tokens/primitives/dimension.json` unter `space.button.height-watson`. `button.height` von Kamod zeigt weiter auf `{space.button.height}` und bleibt `2rem`.

Der Test wendet diesen Patch auf eine Kopie von `dimension.json` an. `checkTokens` vergleicht die erzeugte CSS mit dieser Kopie und meldet nichts. `checkDesignManifest` vergleicht das Manifest, das aus derselben CSS entsteht, mit diesem Text und meldet nichts. Die Watson-CSS enthält `--button-height: 48px`, die Default-CSS weiter `2rem`. Zwei Manifest-Läufe sind textgleich. Die Dateien im Repo bleiben bei 46px.

Ein vollständiger Werkzeugexport setzt `complete: true`. `penpotToToolEntries` und `figmaToToolEntries` normalisieren die Adapterausgabe. Alpha aus `$extensions` und Alpha, das direkt auf einem Farbwert steht, bleiben in der Spur; der verlustbehaftete Penpot-Wert trägt sie nicht. Ein unveränderter Export beider Adapter ergibt keinen Diff. Eine definierte ID, die schon an der Exportbasis stand und im Repo unverändert ist, wird als entfernt gemeldet und nicht gepatcht. Eine erst im Repo hinzugefügte ID bleibt erhalten. Weicht das Repo gleichzeitig ab, ist das `removed-conflict`. Ein partieller Export löscht keine ID. Der Zahlenwert 0 bleibt ein anwendbarer Patch; leere oder unvollständige Literale werden nicht zu 0. Eine geerbte ID, die der Export weglässt, bleibt unsichtbar, weil sie keine eigene Markenquelle ist. Ein unbekannter Pfad bleibt ein unbekannter Eintrag.

`pnpm --filter @kamod-ch/ui exec vitest run scripts/design-contracts/design-token-diff.test.mjs`
