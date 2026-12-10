import type { Library } from "@openuidev/react-lang";
import { PROMPT_EXAMPLES } from "../examples/fixtures.js";
import { kamodOpenUILibrary } from "../library/createLibrary.js";

export type CreateKamodOpenUISystemPromptOptions = {
  library?: Library;
  includeExamples?: boolean;
  additionalInstructions?: string[];
  preamble?: string;
};

const DEFAULT_PREAMBLE = `You generate user interfaces using OpenUI Lang for the Kamod UI design system.
Only emit OpenUI Lang. Do not wrap output in Markdown code fences.
Only use registered components. Do not invent components, HTML tags, CSS classes, or JavaScript.
Prefer simple structures over complex nesting.
Actions must stay declarative (event/submit/navigate). Never emit executable code.`;

const SHARED_RULES = [
  "Do not use free-form className, style, or arbitrary CSS.",
  "Prefer relative navigate targets; external URLs may be blocked.",
];

function examplesFor(library: Library): string[] | undefined {
  const names = new Set(Object.keys(library.components));
  const root = library.root;
  if (!root) return undefined;
  const examples = PROMPT_EXAMPLES.filter(
    (example) => example.root === root && example.components.every((name) => names.has(name)),
  ).map((example) => example.lang);
  return examples.length > 0 ? examples : undefined;
}

function rulesFor(additional?: string[]): string[] {
  const rules: string[] = [];
  const seen = new Set<string>();
  for (const rule of [...SHARED_RULES, ...(additional ?? [])]) {
    const text = rule.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    rules.push(text);
  }
  return rules;
}

/**
 * Build a system prompt from a Kamod OpenUI library.
 * Delegates to `library.prompt()` from `@openuidev/react-lang`.
 *
 * Groups and examples come from that library: an example is included only when
 * its root is the library root and every component it uses is registered.
 * `includeExamples: false` omits them. `preamble` and `additionalInstructions`
 * are preserved; identical rules are listed once.
 */
export function createKamodOpenUISystemPrompt(
  options: CreateKamodOpenUISystemPromptOptions = {},
): string {
  const library = options.library ?? kamodOpenUILibrary;
  const examples = options.includeExamples === false ? undefined : examplesFor(library);
  return library.prompt({
    preamble: options.preamble ?? DEFAULT_PREAMBLE,
    additionalRules: rulesFor(options.additionalInstructions),
    examples,
    toolCalls: false,
    bindings: true,
  });
}

/** Static prompt for the default library (server/CLI friendly). */
export const kamodOpenUISystemPrompt = createKamodOpenUISystemPrompt({
  includeExamples: true,
});
