import {
  type ActionEvent,
  BuiltinActionType,
  createStreamingParser,
  type Library,
  type OpenUIError,
  Renderer,
} from "@openuidev/react-lang";
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import { type KamodOpenUILibrary, kamodOpenUILibrary } from "../library/createLibrary.js";
import type { KamodOpenUIAction } from "../security/action.js";
import { KamodOpenUIHostContext } from "../security/host.js";
import { measureResolvedTree, resolveSecurityPolicy } from "../security/limits.js";
import {
  type NavigationPolicy,
  resolveNavigationBase,
  validateNavigationTarget,
} from "../security/navigation.js";

export type ErrorMode = "fallback" | "partial" | "throw";

export type KamodOpenUIRendererProps = {
  /** Raw OpenUI Lang content from the model (or static demo). */
  content: string | null;
  library?: Library | KamodOpenUILibrary;
  isStreaming?: boolean;
  onAction?: (action: KamodOpenUIAction | ActionEvent, event: ActionEvent) => void;
  /**
   * Fires after the browser accepts a real form submit.
   * `formState` is keyed by the form name. Each field is `{ value, componentType }`.
   * `componentType` stays the control name until the field is edited, then it is `undefined`.
   *
   * ```ts
   * onSubmit={({ formName, formState }) => {
   *   // formName === "contact"
   *   // formState === {
   *   //   contact: {
   *   //     email: { value: "ada@example.com", componentType: undefined },
   *   //   },
   *   // }
   * }}
   * ```
   */
  onSubmit?: (submission: {
    formName?: string;
    formState?: Record<string, unknown>;
    event: ActionEvent;
  }) => void;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  initialState?: Record<string, unknown>;
  onError?: (errors: OpenUIError[]) => void;
  errorMode?: ErrorMode;
  fallback?: ComponentChildren;
  navigation?: NavigationPolicy;
};

function limitFeedback(measurement: ReturnType<typeof measureResolvedTree>): OpenUIError | null {
  const violation = measurement.violation;
  if (!violation) return null;
  const detail =
    violation.code === "max_depth"
      ? `max_depth ${violation.depth}/${violation.limit}`
      : violation.code === "max_children"
        ? `max_children ${violation.count}/${violation.limit}`
        : `max_nodes ${violation.count}/${violation.limit}`;
  return {
    source: "runtime",
    code: "runtime-error",
    component: measurement.component,
    message: `Tree limit exceeded: ${detail}`,
    hint: "Shrink the resolved component tree or raise the library security limits.",
  };
}

function normalizeHostAction(event: ActionEvent): KamodOpenUIAction | null {
  if (event.type === "submit") {
    return {
      type: "submit",
      name: event.formName ?? event.type,
    };
  }
  if (event.type === BuiltinActionType.OpenUrl || event.type === "open_url") {
    const url = typeof event.params?.url === "string" ? event.params.url : "";
    return { type: "navigate", target: url };
  }
  if (event.type === "navigate" && typeof event.params?.target === "string") {
    return { type: "navigate", target: event.params.target };
  }
  return {
    type: "event",
    name: event.type,
    payload: event.params,
  };
}

/**
 * Thin Kamod wrapper around the official OpenUI Renderer.
 * Applies library tree limits, one navigation decision for links and actions,
 * error fallback, and host action normalization.
 *
 * `library.security` is the limit source. The `navigation` prop replaces
 * `library.navigation` for this instance; omitted, the library policy is used.
 *
 * The upstream renderer only publishes its parse result after commit, so the
 * limit gate parses once with `createStreamingParser` before mount. On the
 * tabs fixture that `set` is about 0.06 ms after the parser exists.
 */
export function KamodOpenUIRenderer({
  content,
  library = kamodOpenUILibrary,
  isStreaming = false,
  onAction,
  onSubmit,
  onStateUpdate,
  initialState,
  onError,
  errorMode = "fallback",
  fallback = <p class="text-muted-foreground text-sm">Unable to render this interface.</p>,
  navigation,
}: KamodOpenUIRendererProps) {
  // `undefined` means the current document is showable. A string or null is the
  // exact response that failed, so a later correction mounts the tree again.
  const [failedContent, setFailedContent] = useState<string | null | undefined>(undefined);
  const security =
    "security" in library ? (library as KamodOpenUILibrary).security : resolveSecurityPolicy();
  const navPolicy: NavigationPolicy =
    navigation ??
    ("navigation" in library
      ? (library as KamodOpenUILibrary).navigation
      : { allowExternal: false });
  const navigationBase = resolveNavigationBase();
  // Same streaming parser the upstream renderer uses. A second pass is required
  // because `onParseResult` runs after the tree has already been committed.
  const parser = useMemo(
    () => createStreamingParser(library.toJSONSchema(), library.root),
    [library],
  );
  const parsed = useMemo(
    () => (content == null ? null : parser.set(content, !isStreaming)),
    [parser, content, isStreaming],
  );
  const limitError = useMemo(
    () => (parsed?.root ? limitFeedback(measureResolvedTree(parsed.root, security)) : null),
    [parsed, security],
  );

  useEffect(() => {
    if (!limitError || errorMode === "throw") return;
    onError?.([limitError]);
  }, [errorMode, limitError, onError]);

  const handleError = useCallback(
    (errors: OpenUIError[]) => {
      onError?.(errors);
      const critical = errors.some(
        (error) =>
          error.code === "unknown-component" ||
          error.code === "parse-failed" ||
          error.code === "parse-exception" ||
          error.code === "render-error",
      );
      if (critical && errorMode === "throw") {
        throw new Error(errors.map((error) => error.message).join("; "));
      }
      if (errorMode !== "fallback") return;
      const next = critical ? content : undefined;
      setFailedContent((current) => (Object.is(current, next) ? current : next));
    },
    [content, errorMode, onError],
  );

  const handleAction = useCallback(
    (event: ActionEvent) => {
      const normalized = normalizeHostAction(event);

      if (normalized?.type === "navigate") {
        const decision = validateNavigationTarget(normalized.target, navPolicy, navigationBase);
        if (!decision.allowed) {
          onError?.([
            {
              source: "runtime",
              code: "runtime-error",
              message: `Navigation blocked: ${decision.reason}`,
              hint: "Use a relative path or enable allowExternal / allowedOrigins.",
            },
          ]);
          return;
        }
        onAction?.({ type: "navigate", target: decision.href }, event);
        return;
      }

      if (event.type === "submit") {
        onSubmit?.({
          formName: event.formName,
          formState: event.formState,
          event,
        });
      }

      if (normalized) {
        onAction?.(normalized, event);
      } else {
        onAction?.(event, event);
      }
    },
    [navPolicy, navigationBase, onAction, onError, onSubmit],
  );

  if (limitError) {
    if (errorMode === "throw") {
      throw new Error(limitError.message);
    }
    return (
      <div data-slot="kamod-openui-renderer">{errorMode === "fallback" ? fallback : null}</div>
    );
  }

  const showFallback =
    errorMode === "fallback" && failedContent !== undefined && failedContent === content;

  return (
    <KamodOpenUIHostContext.Provider value={{ navigation: navPolicy, base: navigationBase }}>
      <div data-slot="kamod-openui-renderer">
        {showFallback ? (
          fallback
        ) : (
          <Renderer
            response={content}
            library={library}
            isStreaming={isStreaming}
            onAction={handleAction}
            onStateUpdate={onStateUpdate}
            initialState={initialState}
            onError={handleError}
          />
        )}
      </div>
    </KamodOpenUIHostContext.Provider>
  );
}
