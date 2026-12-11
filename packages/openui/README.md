# @kamod-ch/openui

Official [OpenUI](https://www.openui.com/docs) adapter for [Kamod UI](https://kamod-ch.github.io/kamod-ui/).

`@kamod-ch/openui` is a typed, security-focused component library that lets an LLM compose **only** approved `@kamod-ch/ui` surfaces through OpenUI Lang. It does not ship an LLM provider, chat backend, or custom parser.

```text
LLM → OpenUI Lang → @openuidev/react-lang Renderer → @kamod-ch/openui → @kamod-ch/ui → Preact
```

## Installation

```bash
pnpm add @kamod-ch/openui @kamod-ch/ui @openuidev/react-lang zod preact @preact/signals
```

## Prerequisites

| Dependency              | Supported             |
| ----------------------- | --------------------- |
| `@kamod-ch/ui`          | `^2.0.0`              |
| `@openuidev/react-lang` | `^0.3.0`              |
| `preact`                | `^11.0.0`             |
| `zod`                   | `^3.25.0 \|\| ^4.0.0` |
| Node                    | `>=20`                |

Adapter version constant: `KAMOD_OPENUI_ADAPTER_VERSION` (`0.1.0`). OpenUI Lang version comes from upstream only.

## Preact / `preact/compat`

OpenUI’s React peer must be aliased to Preact:

```ts
// vite.config.ts / preactpress config
resolve: {
  alias: [
    { find: "react", replacement: "preact/compat" },
    { find: "react-dom", replacement: "preact/compat" },
    { find: "react/jsx-runtime", replacement: "preact/jsx-runtime" },
  ],
  dedupe: ["preact", "preact/hooks", "preact/compat"],
}
```

Do not bundle a second React runtime beside Preact.

## Quick start

```tsx
import { KamodOpenUIRenderer, kamodOpenUILibrary } from "@kamod-ch/openui";

export function GeneratedInterface({ content }: { content: string }) {
  return (
    <KamodOpenUIRenderer
      content={content}
      library={kamodOpenUILibrary}
      onAction={(action) => {
        console.log(action);
      }}
    />
  );
}
```

## System prompts

```ts
import { createKamodOpenUISystemPrompt } from "@kamod-ch/openui/prompts";
import { kamodOpenUILibrary } from "@kamod-ch/openui";

const systemPrompt = createKamodOpenUISystemPrompt({
  library: kamodOpenUILibrary,
  includeExamples: true,
  additionalInstructions: [
    "Prefer simple interfaces.",
    "Do not render destructive actions unless explicitly requested.",
  ],
});
```

A static default prompt is also exported as `kamodOpenUISystemPrompt`.

Groups, rules, and examples follow the library you pass. An example is included only when its root is that library's root and every component it uses is registered. Basic therefore has no form example, and the forms preset has no progress example. `includeExamples: false` omits examples. `preamble` replaces the introduction. `additionalInstructions` are appended, and an identical rule is listed once.

## Actions

Models may only emit declarative actions (`event`, `submit`, `navigate`). The host decides what runs:

```tsx
<KamodOpenUIRenderer
  content={content}
  onAction={(action) => {
    // Host-controlled execution
  }}
  onSubmit={({ formName, formState }) => {
    // Host validates and processes form data
  }}
/>
```

### Navigation policy

`Link`, `navigate`, and `open_url` use one decision. The target is resolved with the URL API against the document origin. SSR and any environment without an `http:` or `https:` origin use `https://localhost`. The check uses the resolved protocol and origin, and it does not read `window`.

- relative and same-origin targets are allowed; a relative target keeps the href the model wrote
- other origins need `allowExternal`
- a non-empty `allowedOrigins` list must contain the resolved origin
- `javascript:`, `data:`, and `blob:` fail the protocol check

A rejected target does not call `onAction`. An allowed `Link` stays a native link. An allowed action is still `{ type: "navigate", target }` with the decided href.

```tsx
<KamodOpenUIRenderer
  content={content}
  navigation={{
    allowExternal: true,
    allowedOrigins: ["https://example.com"],
    allowedProtocols: ["https:"],
  }}
/>
```

The `navigation` prop replaces `library.navigation` for that renderer. Omit it to use the library policy. Tree limits always come from `library.security`.

## Forms

Form fields bind through OpenUI’s `useStateField` / form context APIs. Supported MVP controls: `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `SubmitButton`, wrapped by `Form` / `Field`.

`SubmitButton` submits its named form through the browser. Required fields, `email` inputs, and disabled controls follow native constraint validation. The host still checks business rules in `onSubmit`.

`formState` is keyed by the form name. Each field is `{ value, componentType }`. `componentType` is the control name until the field changes; after an edit it is `undefined`.

```tsx
onSubmit={({ formName, formState }) => {
  // formName === "contact"
  // formState === {
  //   contact: {
  //     email: { value: "ada@example.com", componentType: undefined },
  //   },
  // }
}}
```

Rules:

- no model-supplied regex or function validators
- no arbitrary file uploads
- password values are never logged by the adapter

## Presets

```ts
import { basicPreset } from "@kamod-ch/openui/presets/basic";
import { formsPreset } from "@kamod-ch/openui/presets/forms";
```

## Configurable library

```ts
import { createKamodOpenUILibrary } from "@kamod-ch/openui";

const library = createKamodOpenUILibrary({
  components: {
    button: true,
    card: true,
    form: true,
    tabs: false,
  },
  security: {
    maxTreeDepth: 10,
    maxTotalNodes: 200,
  },
  navigation: {
    allowExternal: false,
  },
  extend: [myCustomComponent],
});
```

`extend` is typed and does not mutate `kamodOpenUILibrary`. An unknown root throws with the available component names. An `extend` name that matches a registered component, or another extension, throws and leaves the default library unchanged. `components` treats `false` as disabled; omitted and `true` stay enabled.

## Security model

- only registered components
- Zod-validated props (no `z.any()`, no free `className` / `style`)
- semantic tokens (`spacing`, `tone`, `alignment`, `width`) instead of arbitrary CSS
- explicit child allow-lists per container
- tree limits on the resolved element tree: depth 12, 50 children per child list, 300 nodes (configurable on the library)
- actions only via host callbacks

The root element counts as one node at depth 1. A statement that appears twice counts twice. Unresolved names are not nodes, so an incomplete streaming fragment that is still inside the limits is rendered and is not a limit error. A materialized tree over a limit is a settled violation and is not rendered, including when streaming has already delivered that tree. Tabs and Accordion count as one node; their item objects do not. Each panel `content` array is its own child list, and those elements are one level deeper.

`errorMode: "fallback"` shows the fallback. `"partial"` shows neither the tree nor that fallback. `"throw"` throws `Tree limit exceeded: ...`. `onError` receives a `runtime-error` with the limit name, the counts, and the component name. The raw OpenUI Lang source is not included.

The upstream renderer publishes its parse result only after commit, so the gate parses with `createStreamingParser` before mount. On the tabs fixture that `set` is about 0.06 ms once the parser exists.

## SSR and streaming

- SSR works when React is aliased to `preact/compat` (see tests using `preact-render-to-string`)
- Client streaming: pass growing `content` and `isStreaming={true}` to `KamodOpenUIRenderer`
- Streaming SSR is intentionally not abstracted in the MVP

## Registered MVP components

| Group       | Components                                                                           |
| ----------- | ------------------------------------------------------------------------------------ |
| Layout      | `Stack`, `Inline`, `Grid`, `Card`                                                    |
| Content     | `Heading`, `Text`, `Divider`                                                         |
| Feedback    | `Alert`, `Badge`, `Progress`, `Skeleton`                                             |
| Interaction | `Button`, `Link`, `Tabs`, `Accordion`                                                |
| Forms       | `Form`, `Field`, `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `SubmitButton` |

### Adapter primitives (not core exports)

`Stack`, `Inline`, `Grid`, `Form`, `Link`, and `SubmitButton` are adapter wrappers. They map to Kamod primitives (`Typography`, `Separator`, `Button`, `Field`, native `<form>`, etc.) and are documented as such — not silent fake re-exports from `@kamod-ch/ui`.

## Known limitations

- Nested `Stack`/`Grid`/`Card` inside themselves is disallowed in the MVP to bound recursion
- Tabs use Kamod’s uncontrolled `defaultValue` API
- Select uses `NativeSelect` for a flat options API
- No charts, dialogs, date pickers, command palette, or free HTML in MVP

## Public API

```ts
import {
  KamodOpenUIRenderer,
  createKamodOpenUILibrary,
  kamodOpenUILibrary,
  KAMOD_OPENUI_ADAPTER_VERSION,
} from "@kamod-ch/openui";

import type {
  KamodOpenUIRendererProps,
  KamodOpenUIAction,
  KamodOpenUIConfig,
  KamodOpenUISecurityPolicy,
} from "@kamod-ch/openui";
```

Subpaths: `@kamod-ch/openui/library`, `@kamod-ch/openui/presets/basic`, `@kamod-ch/openui/presets/forms`, `@kamod-ch/openui/prompts`.

## License

MIT
