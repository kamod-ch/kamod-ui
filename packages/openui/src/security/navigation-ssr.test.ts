/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { DEFAULT_NAVIGATION_BASE, validateNavigationTarget } from "./navigation";

describe("navigation without a document", () => {
  it("resolves against the defined base when location is missing", () => {
    const previous = globalThis.location;
    Object.defineProperty(globalThis, "location", { value: undefined, configurable: true });
    try {
      expect(DEFAULT_NAVIGATION_BASE).toBe("https://localhost");
      expect(validateNavigationTarget("/settings")).toEqual({
        allowed: true,
        href: "/settings",
        external: false,
      });
      expect(validateNavigationTarget("https://localhost/docs")).toEqual({
        allowed: true,
        href: "https://localhost/docs",
        external: false,
      });
      expect(validateNavigationTarget("https://evil.example").allowed).toBe(false);
      expect(validateNavigationTarget("javascript:alert(1)").allowed).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "location", { value: previous, configurable: true });
    }
  });
});
