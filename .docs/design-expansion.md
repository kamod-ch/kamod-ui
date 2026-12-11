# Nächste Vertragsgruppe

Stand: 2026-11-29. Vergleichsläufe aus den Consumer-Workspaces gibt es nicht. Modell, Modus, Werkzeuge, Zeit und Versuche sind nicht festgelegt. Die Tabelle benutzt das Inventar in [token-migration.md](./token-migration.md) und den gebauten Piloten, keine gemessenen Cursor-Resultate.

Tokenabdeckung der 78 Einträge: 68 bereits angebunden, 0 Migration nötig, 10 bewusste Ausnahmen. Blocks separat: 0 Migration, 3 Ausnahmen (Kamod Icon, Kamod Icon Frame, Theme Picker). Vertrags-, Adapter- und Verhaltensabdeckung gibt es für Button, Input, Badge und Card. Die Release-note-Card ist der einzige Verhaltenscheck.

Aus dem Core ableitbar sind Varianten und Defaults über `buildComponentApiManifest`. Nicht ableitbar sind die vorgesehenen Eltern, die Label- und Fehlerbeziehung, Portal, Fokus und Escape. Die stehen im Vertrag, nicht in der Variantenliste.

Die erste Erweiterung ist Textarea und Select. Der Pilot hat die Feldbeziehung am Input gezeigt, und diese beiden Komponenten gehören im Inventar zur Feldgruppe. Ein gemessener Fehlermodus aus dem Vergleich liegt nicht vor. Dialog folgt danach, weil Portal, Fokus, Escape und Trigger eine andere Struktur sind als das Feld.

Motion bekommt kein eigenes Tokenfamilien-Modell. Die Motion-Komponenten animieren die vorhandenen Bausteine; die Overlay-Tokens sind im Inventar schon angebunden. Blocks bleiben eine Zusammensetzung vorhandener IDs, keine neuen Familien. Die zehn Ausnahmen und die drei Block-Ausnahmen bleiben ausserhalb.

Annahme für die Spannen: eine Person kennt den Input-Vertrag, die Tokenquellen sind schon angebunden, Adapter und der Consumer-Vergleich gehören nicht zu dieser Gruppe.

| Komponente                 | Token                                                                      | Vertrag                | Adapter                    | Verhalten                                                                    | konkrete Lücke                                                         | Quellen                                                       | prüfbares Beispiel                                    | Abnahme                                                                                         |
| -------------------------- | -------------------------------------------------------------------------- | ---------------------- | -------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Button, Input, Badge, Card | angebunden                                                                 | vier Verträge          | Penpot- und Figma-Fixtures | Release-note-Card                                                            | keine im Piloten                                                       | `packages/core/src/components/{button,input,badge,card}`      | `release-note.instance.json`                          | Manifest, Instanz, Preview                                                                      |
| Textarea                   | angebunden, `min-h-(--field-height)`, `size` default `md`                  | fehlt                  | fehlt                      | fehlt                                                                        | keine Label- oder Fehlerbeziehung im Komponentenvertrag                | `textarea/Textarea.tsx`                                       | Textarea mit Label, `aria-invalid`, Fehlertext        | Vertrag validiert, Instanz erzeugt TSX, zwei Instanzen haben getrennte IDs                      |
| Select                     | angebunden, Trigger `h-(--field-height)`, `aria-expanded`, `aria-controls` | fehlt                  | fehlt                      | fehlt                                                                        | offen/zu und die Listbox-Beziehung sind nicht im Vertrag               | `select/Select.tsx`, `SelectTrigger.tsx`, `SelectContent.tsx` | Trigger mit Wert und geöffneter Liste                 | Vertrag validiert, `data-state` und `aria-expanded` kommen aus der öffentlichen API             |
| Dialog                     | Overlay angebunden                                                         | fehlt                  | fehlt                      | `Dialog.test.tsx` prüft Escape im Komponenten-Test, nicht über einen Vertrag | Portal, Fokus, Escape, Trigger und `aria-labelledby` fehlen im Vertrag | `dialog/Dialog.tsx`, `DialogContent.tsx`, `DialogPortal.tsx`  | Dialog mit Titel, Beschreibung, Schliessen per Escape | Vertragsregeln nennen Portal, Escape und den Titelbezug; der bestehende Dialog-Test bleibt grün |
| Motion                     | Overlay angebunden, sonst Verhalten                                        | kein neues Tokenmodell | keins                      | bestehend                                                                    | Bewegung hängt am Motion-Baustein, nicht an einer neuen Tokenfamilie   | `packages/motion`                                             | keins in dieser Runde                                 | kein neuer Familien-ID-Raum                                                                     |
| Blocks                     | Zusammensetzung                                                            | keine neue Familie     | keins                      | keins                                                                        | die drei Marken-Ausnahmen bleiben                                      | `packages/blocks`                                             | keins                                                 | keine zusätzliche Komponentenmigration                                                          |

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
| Textarea               | angebunden | fehlt             | fehlt     | fehlt             | size=md                                               |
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

## Prompt für Textarea und Select

```text
Erweitere den Design-Manifest-Piloten in kamod-ui um Textarea und Select. Ändere keine weiteren Komponenten.

Lies packages/core/src/components/textarea/Textarea.tsx, packages/core/src/components/select/ und den bestehenden Input-Vertrag packages/core/src/components/input/design-contract.json. Lege design-contract.json neben den Code. Stabile IDs kamod.textarea und kamod.select, öffentliche Teile nur für exportierte Komponenten. Varianten und Defaults nicht abschreiben: die kommen aus der Komponenten-API. Textarea-Größe md ist der Default und bindet die Höhe an field.height. SelectTrigger bindet die Höhe an field.height. Offen und zu sind Zustände des Select, keine öffentlichen Variantenachsen. Die Label- und Fehlerbeziehung bleibt eine Instanzbeziehung wie beim Input, mit useId.

Prüfe die Verträge mit dem vorhandenen Checker. Baue das Manifest neu und lass check:design-manifest laufen. Eine Instanz zeigt ein Textarea mit Label, aria-invalid und verknüpftem Fehlertext und einen Select mit Trigger und einem Eintrag. Der vorhandene TSX-Generator soll sie übersetzen. Zwei gerenderte Textareas brauchen getrennte Label- und Fehler-IDs.

Penpot, Figma und der Token-Diff bleiben unverändert. Kein Commit.
```
