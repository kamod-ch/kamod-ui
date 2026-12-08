---
"@kamod-ch/ui": patch
---

Weekly dependency update: bump `tailwind-merge` and `tailwind-variants`, and raise the `preact` peer range to `^11.3.0`. `TreeProviderProps` now omits the DOM `onSelectionChange` attribute so the typed `(ids: string[]) => void` callback stays valid with Preact 11.3 typings.
