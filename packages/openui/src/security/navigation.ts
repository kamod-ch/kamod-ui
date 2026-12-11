export type NavigationPolicy = {
  allowExternal?: boolean;
  allowedOrigins?: string[];
  allowedProtocols?: Array<"https:" | "http:">;
};

export type NavigationDecision =
  | { allowed: true; href: string; external: boolean }
  | { allowed: false; reason: string };

const DEFAULT_PROTOCOLS: Array<"https:" | "http:"> = ["https:", "http:"];

/** Used when no http(s) document origin is available, including SSR. */
export const DEFAULT_NAVIGATION_BASE = "https://localhost";

/**
 * Document origin when it is http(s). SSR and `about:blank` use
 * {@link DEFAULT_NAVIGATION_BASE}. Does not read `window`.
 */
export function resolveNavigationBase(explicit?: string): string {
  const given = explicit?.trim();
  if (given) return given;

  const href = (globalThis as { location?: { href?: string } }).location?.href;
  if (typeof href === "string" && href.length > 0) {
    try {
      const url = new URL(href);
      if ((url.protocol === "https:" || url.protocol === "http:") && url.origin !== "null") {
        return url.origin;
      }
    } catch {
      // Fall through to the defined base.
    }
  }
  return DEFAULT_NAVIGATION_BASE;
}

function isRelativeTarget(value: string): boolean {
  if (value.startsWith("//")) return false;
  return (
    value.startsWith("/") ||
    value.startsWith("#") ||
    value.startsWith("?") ||
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)
  );
}

/**
 * Resolve a Link, navigate, or open_url target against `base` and check the
 * effective protocol and origin. Relative targets that stay on the base origin
 * keep their original href.
 */
export function validateNavigationTarget(
  target: string,
  policy: NavigationPolicy = {},
  base?: string,
): NavigationDecision {
  const trimmed = target.trim();
  if (!trimmed) {
    return { allowed: false, reason: "Empty navigation target" };
  }

  const baseUrl = resolveNavigationBase(base);
  let parsed: URL;
  let baseOrigin: string;
  try {
    parsed = new URL(trimmed, baseUrl);
    baseOrigin = new URL(baseUrl).origin;
  } catch {
    return { allowed: false, reason: "Invalid URL" };
  }

  const protocols = policy.allowedProtocols ?? DEFAULT_PROTOCOLS;
  if (!protocols.includes(parsed.protocol as "https:" | "http:")) {
    return { allowed: false, reason: `Protocol not allowed: ${parsed.protocol}` };
  }

  const external = parsed.origin !== baseOrigin;
  if (!external) {
    return {
      allowed: true,
      href: isRelativeTarget(trimmed) ? trimmed : parsed.href,
      external: false,
    };
  }

  if (!policy.allowExternal) {
    return { allowed: false, reason: "External URLs are not allowed" };
  }
  if (policy.allowedOrigins && policy.allowedOrigins.length > 0) {
    if (!policy.allowedOrigins.includes(parsed.origin)) {
      return { allowed: false, reason: `Origin not in allowlist: ${parsed.origin}` };
    }
  }

  return { allowed: true, href: parsed.href, external: true };
}
