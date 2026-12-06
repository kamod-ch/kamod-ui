# Nächste Vertragsgruppe

Stand: 2026-12-01. Die Auswertung hat 0 von 3 Paaren. Modell, Modus, Werkzeuge und Zeitbudget sind nicht festgelegt, `design-manifest-runs` fehlt, und es gibt keine sechs anonymisierten Ausgaben. Nacharbeit wurde nicht gemessen. A/B ist nicht aufgedeckt. Die Tabelle benutzt das Inventar in [token-migration.md](./token-migration.md) und den gebauten Piloten, keine gemessenen Cursor-Resultate.

Tokenabdeckung der 78 Einträge: 68 bereits angebunden, 0 Migration nötig, 10 bewusste Ausnahmen. Blocks separat: 0 Migration, 3 Ausnahmen (Kamod Icon, Kamod Icon Frame, Theme Picker). Vertrags- und Verhaltensabdeckung gibt es für Button, Input, Badge, Card und Textarea. Adapter-Fixtures gibt es für Button, Input, Badge und Card. Die Release-note-Card und `TextareaNote` sind die Verhaltenschecks.

Aus dem Core ableitbar sind Varianten und Defaults über `buildComponentApiManifest`. Nicht ableitbar sind die vorgesehenen Eltern, die Label- und Fehlerbeziehung, Portal, Fokus und Escape. Die stehen im Vertrag, nicht in der Variantenliste.

Eine nächste Familie wird aus diesem Vergleich nicht empfohlen. Die kritischen Marken- und Accessibility-Prüfungen sind nicht gelaufen, und ein Vorteil bei Wiederverwendung oder Nacharbeit ist nicht gemessen. Der kleinste nächste Versuch ist ein frisches Paar aus den vorbereiteten Vorlagen, mit demselben Modell, Modus und Zeitbudget, denselben Befehlen `pnpm typecheck` und `pnpm dev`, und mit Bewertung vor der A/B-Zuordnung.

Textarea ist die erste umgesetzte Familie nach dem Piloten. Select ist die nächste offene Familie, Dialog folgt danach. Der Ausbau der Kernbibliothek hängt nicht an einem Live-Import nach Penpot oder Figma. Der Anwendungsfall der Release-note-Card ist mit Manifest und Instanz beschreibbar; die fehlende Entscheidung ist der Consumer-Vergleich, nicht der Adapter. Penpot und Figma bleiben optionale Fixture-Adapter.

Motion bekommt kein eigenes Tokenfamilien-Modell. Die Motion-Komponenten animieren die vorhandenen Bausteine; die Overlay-Tokens sind im Inventar schon angebunden. Blocks bleiben eine Zusammensetzung vorhandener IDs, keine neuen Familien. Die zehn Ausnahmen und die drei Block-Ausnahmen bleiben ausserhalb.

Annahme für die Spannen: eine Person kennt den Input-Vertrag, die Tokenquellen sind schon angebunden, Adapter und der Consumer-Vergleich gehören nicht zu dieser Gruppe.

| Komponente                 | Token                                                                      | Vertrag                | Adapter                    | Verhalten                                                                    | konkrete Lücke                                                                  | Quellen                                                       | prüfbares Beispiel                                    | Abnahme                                                                                         |
| -------------------------- | -------------------------------------------------------------------------- | ---------------------- | -------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Button, Input, Badge, Card | angebunden                                                                 | vier Verträge          | Penpot- und Figma-Fixtures | Release-note-Card                                                            | keine im Piloten                                                                | `packages/core/src/components/{button,input,badge,card}`      | `release-note.instance.json`                          | Manifest, Instanz, Preview                                                                      |
| Textarea                   | angebunden, `min-h-(--field-height)`, `size` default `md`                  | `kamod.textarea`       | fehlt                      | `TextareaNote`: Label, Fehler, mehrzeiliger Wert, Feldhöhe in vier Kontexten | die Komponente erzeugt Label und Fehler-IDs nicht selbst; die Instanz setzt sie | `textarea/Textarea.tsx`                                       | `textarea-note.instance.json`                         | Schema, Manifest, TSX, DOM; Kamod und Watson, hell und dunkel                                   |
| Select                     | angebunden, Trigger `h-(--field-height)`, `aria-expanded`, `aria-controls` | fehlt                  | fehlt                      | fehlt                                                                        | offen/zu und die Listbox-Beziehung sind nicht im Vertrag                        | `select/Select.tsx`, `SelectTrigger.tsx`, `SelectContent.tsx` | Trigger mit Wert und geöffneter Liste                 | Vertrag validiert, `data-state` und `aria-expanded` kommen aus der öffentlichen API             |
| Dialog                     | Overlay angebunden                                                         | fehlt                  | fehlt                      | `Dialog.test.tsx` prüft Escape im Komponenten-Test, nicht über einen Vertrag | Portal, Fokus, Escape, Trigger und `aria-labelledby` fehlen im Vertrag          | `dialog/Dialog.tsx`, `DialogContent.tsx`, `DialogPortal.tsx`  | Dialog mit Titel, Beschreibung, Schliessen per Escape | Vertragsregeln nennen Portal, Escape und den Titelbezug; der bestehende Dialog-Test bleibt grün |
| Motion                     | Overlay angebunden, sonst Verhalten                                        | kein neues Tokenmodell | keins                      | bestehend                                                                    | Bewegung hängt am Motion-Baustein, nicht an einer neuen Tokenfamilie            | `packages/motion`                                             | keins in dieser Runde                                 | kein neuer Familien-ID-Raum                                                                     |
| Blocks                     | Zusammensetzung                                                            | keine neue Familie     | keins                      | keins                                                                        | die drei Marken-Ausnahmen bleiben                                               | `packages/blocks`                                             | keins                                                 | keine zusätzliche Komponentenmigration                                                          |

Spanne Textarea und Select: 1–2 Tage für Verträge, Manifest und eine Instanz. Spanne Dialog: 2–4 Tage, weil Portal und Escape eigene Zustände sind und nicht aus den Feld-Tokens folgen.

## Inventar

Jede Zeile aus [token-migration.md](./token-migration.md). Die Spalte „aus Core ableitbar“ nennt Designachsen `size`, `variant`, `orientation`, `tone` und `density`, deren String-Union und Default in `component-api.json` am Wurzelexport stehen. Öffentliche Props existieren dort auch, wenn keine solche Achse vorkommt. `RadioGroupItem` hat `size=default` und `TreeProvider` hat `size=default` und `variant=default`; die Wurzelexporte `RadioGroup` und `Tree` haben diese Achsen nicht. Tokenbindungen, vorgesehene Eltern, Label, Fehlertext, Portal, Fokus und Escape stehen nicht in dieser Extraktion.

| Komponente             | Token      | Vertrag           | Adapter   | Verhalten         | aus Core ableitbar                                    |
| ---------------------- | ---------- | ----------------- | --------- | ----------------- | ----------------------------------------------------- |
| Dialog                 | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Alert Dialog           | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Sheet                  | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Consent Manager        | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Motion Dialog          | angebunden | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| Motion Alert Dialog    | angebunden | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| Motion Sheet           | angebunden | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| Tooltip                | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Textarea               | angebunden | `kamod.textarea`  | fehlt     | `TextareaNote`    | size=md                                               |
| Select                 | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Native Select          | angebunden | fehlt             | fehlt     | fehlt             | size=md                                               |
| Input Group            | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Input OTP              | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Toast                  | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Selectable Card        | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Locale Segment         | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Slider                 | angebunden | fehlt             | fehlt     | fehlt             | orientation=horizontal                                |
| Calendar               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Avatar                 | angebunden | fehlt             | fehlt     | fehlt             | size=default                                          |
| Tabs                   | angebunden | fehlt             | fehlt     | fehlt             | orientation=horizontal                                |
| Motion Tabs            | angebunden | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| Skeleton               | angebunden | fehlt             | fehlt     | fehlt             | variant=pulse                                         |
| Prose                  | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Code                   | angebunden | fehlt             | fehlt     | fehlt             | variant=default                                       |
| Copy Button            | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Aspect Ratio           | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Chart                  | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Collapsible            | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Direction              | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Image                  | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Theme Toggle           | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Video                  | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | öffentliche Props, keine Designachse                  |
| Motion Accordion       | Ausnahme   | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| Motion Collapsible     | Ausnahme   | kein neues Modell | kein Ziel | bestehend         | nicht im UI-Katalog                                   |
| OpenUI                 | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | nicht im UI-Katalog                                   |
| Accordion              | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Alert                  | angebunden | fehlt             | fehlt     | fehlt             | variant=default                                       |
| Badge                  | angebunden | ja                | Fixture   | Release-note-Card | size=md, variant=default                              |
| Breadcrumb             | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Button                 | angebunden | ja                | Fixture   | Release-note-Card | size=default, variant=default                         |
| Button Group           | angebunden | fehlt             | fehlt     | fehlt             | orientation=horizontal                                |
| Card                   | angebunden | ja                | Fixture   | Release-note-Card | size=default                                          |
| Carousel               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Checkbox               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Combobox               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Command                | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Context Menu           | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Data Table             | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Date Picker            | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Drawer                 | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Dropdown               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Dropzone               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Empty                  | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Field                  | angebunden | fehlt             | fehlt     | fehlt             | orientation=vertical                                  |
| Hover Card             | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Input                  | angebunden | ja                | Fixture   | Release-note-Card | size=md                                               |
| Item                   | angebunden | fehlt             | fehlt     | fehlt             | size=default, variant=default                         |
| Kbd                    | angebunden | fehlt             | fehlt     | fehlt             | size=md                                               |
| Label                  | angebunden | fehlt             | fehlt     | fehlt             | size=sm                                               |
| Menubar                | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Navigation Menu        | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Pagination             | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Popover                | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Progress               | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Radio Group            | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Scroll Area            | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Separator              | angebunden | fehlt             | fehlt     | fehlt             | orientation=horizontal                                |
| Sidebar                | angebunden | fehlt             | fehlt     | fehlt             | variant=sidebar                                       |
| Sonner                 | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Spinner                | angebunden | fehlt             | fehlt     | fehlt             | size=sm, tone=default                                 |
| Switch                 | angebunden | fehlt             | fehlt     | fehlt             | size=default                                          |
| Table                  | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Toggle                 | angebunden | fehlt             | fehlt     | fehlt             | size=default, variant=default                         |
| Toggle Group           | angebunden | fehlt             | fehlt     | fehlt             | orientation=horizontal, size=default, variant=default |
| Tree                   | angebunden | fehlt             | fehlt     | fehlt             | öffentliche Props, keine Designachse                  |
| Type Definition        | angebunden | fehlt             | fehlt     | fehlt             | density=default                                       |
| Typography             | angebunden | fehlt             | fehlt     | fehlt             | variant=p                                             |
| Typeset                | angebunden | fehlt             | fehlt     | fehlt             | nicht im UI-Katalog                                   |
| Sidebar 06 Statuspunkt | angebunden | kein Ziel         | kein Ziel | kein Ziel         | nicht im UI-Katalog                                   |
| Kamod Icon             | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | nicht im UI-Katalog                                   |
| Kamod Icon Frame       | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | nicht im UI-Katalog                                   |
| Theme Picker           | Ausnahme   | kein Ziel         | kein Ziel | kein Ziel         | nicht im UI-Katalog                                   |

## Textarea

Vertrag, Verhalten und Adapter sind getrennt.

- Designvertrag: `packages/core/src/components/textarea/design-contract.json`, ID `kamod.textarea`. `size` kommt aus dem Rezept. `md` bindet `field.height`, `field.padding-inline` und `field.font-size`. `field.radius` gilt für alle Größen. Label und Fehler sind Instanzbeziehungen, keine Props der Komponente.
- Verhalten: `Textarea.test.tsx` prüft Beschriftung, Fehlerbezug, den mehrzeiligen Wert und die berechnete Mindesthöhe. `design-textarea.test.mjs` rendert zwei Instanzen mit getrennten IDs. Kamod hell und dunkel: `--field-height` `2rem`, gemessen `32px` bei 16px Wurzel. Watson hell und dunkel: `50px`.
- Adapter: keine Penpot- oder Figma-Zuordnung. Die Instanz `textarea-note.instance.json` ist werkzeugneutral. `fixtures/TextareaNote.tsx` importiert `Textarea` aus `@kamod-ch/ui`.

Select bleibt die nächste offene Familie. Dialog folgt danach.
