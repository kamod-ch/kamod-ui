import { createParser } from "@openuidev/react-lang";
import { describe, expect, it } from "vitest";
import { kamodOpenUILibrary } from "../library/createLibrary";
import { actionSchema } from "./action";
import { checkChildrenLimit, measureResolvedTree, resolveSecurityPolicy } from "./limits";

describe("security limits", () => {
  it("resolves defaults", () => {
    const policy = resolveSecurityPolicy();
    expect(policy.maxTreeDepth).toBe(12);
    expect(policy.maxChildrenPerNode).toBe(50);
    expect(policy.maxTotalNodes).toBe(300);
  });

  it("detects oversized children arrays", () => {
    const policy = resolveSecurityPolicy({ maxChildrenPerNode: 2 });
    expect(checkChildrenLimit([1, 2, 3], policy)?.code).toBe("max_children");
    expect(checkChildrenLimit([1, 2], policy)).toBeNull();
  });

  it("counts root, repeated references, and tabs or accordion content", () => {
    const parser = createParser(kamodOpenUILibrary.toJSONSchema(), kamodOpenUILibrary.root);
    const tabs = parser.parse(`root = Stack([tabs], "md")
tabs = Tabs([
  { id: "one", label: "One", content: [a, a] },
  { id: "two", label: "Two", content: [b] }
], "one")
a = Text("Alpha")
b = Text("Beta")`);
    const measured = measureResolvedTree(tabs.root, resolveSecurityPolicy());
    expect(measured).toMatchObject({ nodes: 5, depth: 3, violation: null });

    const accordion = parser.parse(`root = Accordion([
  { id: "one", title: "One", content: [a, b] }
])
a = Text("Alpha")
b = Text("Beta")`);
    expect(measureResolvedTree(accordion.root, resolveSecurityPolicy())).toMatchObject({
      nodes: 3,
      depth: 2,
      violation: null,
    });
  });
});

describe("action schema", () => {
  it("accepts navigate and event actions", () => {
    expect(actionSchema.parse({ type: "navigate", target: "/home" }).type).toBe("navigate");
    expect(actionSchema.parse({ type: "event", name: "save", payload: { ok: true } }).type).toBe(
      "event",
    );
  });

  it("rejects oversized names", () => {
    expect(() => actionSchema.parse({ type: "event", name: "x".repeat(200) })).toThrow();
  });
});
