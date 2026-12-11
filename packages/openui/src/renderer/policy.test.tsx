import { render, waitFor } from "@testing-library/preact";
import { renderToString } from "preact-render-to-string";
import { describe, expect, it, vi } from "vitest";
import { createKamodOpenUILibrary } from "../library/createLibrary";
import { KamodOpenUIRenderer } from "./KamodOpenUIRenderer";

const TABS = `root = Stack([tabs], "md")
tabs = Tabs([
  { id: "one", label: "One", content: [a, b] },
  { id: "two", label: "Two", content: [c] }
], "one")
a = Text("Alpha")
b = Text("Beta")
c = Text("Gamma")`;

const REUSE = `root = Stack([a, a], "md")
a = Text("Same")`;

const FRAGMENT = `root = Stack([a, b], "md")
a = Text("Alpha")`;

const FULL = `root = Stack([a, b], "md")
a = Text("Alpha")
b = Text("Beta")`;

const CLIPPED = `root = Stack([a`;

const FALLBACK = "Unable to render this interface.";

function libraryWith(security: {
  maxTreeDepth?: number;
  maxChildrenPerNode?: number;
  maxTotalNodes?: number;
}) {
  return createKamodOpenUILibrary({ security });
}

describe("resolved tree limits", () => {
  it("renders a tabs tree at each exact limit and hides it one below", async () => {
    const cases = [
      { security: { maxTotalNodes: 5 }, detail: "max_nodes 5/4", below: { maxTotalNodes: 4 } },
      { security: { maxTreeDepth: 3 }, detail: "max_depth 3/2", below: { maxTreeDepth: 2 } },
      {
        security: { maxChildrenPerNode: 2 },
        detail: "max_children 2/1",
        below: { maxChildrenPerNode: 1 },
      },
    ] as const;

    for (const item of cases) {
      const shown = render(
        <KamodOpenUIRenderer content={TABS} library={libraryWith(item.security)} />,
      );
      expect(shown.getByText("Alpha")).toBeTruthy();
      shown.unmount();

      const onError = vi.fn();
      const hidden = render(
        <KamodOpenUIRenderer content={TABS} library={libraryWith(item.below)} onError={onError} />,
      );
      expect(hidden.getByText(FALLBACK)).toBeTruthy();
      expect(hidden.queryByText("Alpha")).toBeNull();
      await waitFor(() => expect(onError).toHaveBeenCalled());
      const payload = JSON.stringify(onError.mock.calls);
      expect(payload).toContain(item.detail);
      expect(payload).not.toContain("Alpha");
      expect(payload).not.toContain("root =");
      hidden.unmount();
    }
  });

  it("counts a reused reference at each appearance", () => {
    const shown = render(
      <KamodOpenUIRenderer content={REUSE} library={libraryWith({ maxTotalNodes: 3 })} />,
    );
    expect(shown.getAllByText("Same")).toHaveLength(2);
    shown.unmount();

    const hidden = render(
      <KamodOpenUIRenderer content={REUSE} library={libraryWith({ maxTotalNodes: 2 })} />,
    );
    expect(hidden.queryByText("Same")).toBeNull();
    expect(hidden.getByText(FALLBACK)).toBeTruthy();
  });

  it("keeps an unfinished stream that is still inside the limit, then hides a settled overage", async () => {
    const onError = vi.fn();
    const view = render(
      <KamodOpenUIRenderer
        content={FRAGMENT}
        isStreaming
        library={libraryWith({ maxTotalNodes: 2 })}
        onError={onError}
      />,
    );
    expect(view.getByText("Alpha")).toBeTruthy();
    expect(JSON.stringify(onError.mock.calls)).not.toContain("Tree limit exceeded");

    view.rerender(
      <KamodOpenUIRenderer
        content={CLIPPED}
        isStreaming
        library={libraryWith({ maxTotalNodes: 1 })}
        onError={onError}
      />,
    );
    expect(view.queryByText(FALLBACK)).toBeNull();
    expect(JSON.stringify(onError.mock.calls)).not.toContain("Tree limit exceeded");

    view.rerender(
      <KamodOpenUIRenderer
        content={FULL}
        isStreaming
        library={libraryWith({ maxTotalNodes: 2 })}
        onError={onError}
      />,
    );
    await waitFor(() => expect(JSON.stringify(onError.mock.calls)).toContain("max_nodes 3/2"));
    expect(view.queryByText("Alpha")).toBeNull();
    expect(view.queryByText("Beta")).toBeNull();
    expect(JSON.stringify(onError.mock.calls)).not.toContain("root =");
  });

  it("follows fallback, partial, and throw for a settled limit", () => {
    const library = libraryWith({ maxTotalNodes: 1 });
    const partial = render(
      <KamodOpenUIRenderer content={TABS} library={library} errorMode="partial" />,
    );
    expect(partial.queryByText("Alpha")).toBeNull();
    expect(partial.queryByText(FALLBACK)).toBeNull();
    partial.unmount();

    expect(() =>
      render(<KamodOpenUIRenderer content={TABS} library={library} errorMode="throw" />),
    ).toThrow(/Tree limit exceeded: max_nodes/);
  });
});

const OPEN_DOCS = `root = Button("Open docs", "default", "md", false, { type: "navigate", target: "https://docs.example/guide" })`;
const OPEN_BLOCKED = `root = Button("Open blocked", "default", "md", false, { type: "navigate", target: "https://evil.example/nope" })`;
const OPEN_SETTINGS = `root = Button("Open settings", "default", "md", false, { type: "navigate", target: "/settings" })`;
const OPEN_LOCAL = `root = Button("Open local", "default", "md", false, { type: "navigate", target: "http://localhost:3000/docs" })`;

const LINKS = `root = Stack([settings, local, docs, blocked], "md")
settings = Link("Settings", "/settings")
local = Link("Local", "http://localhost:3000/docs")
docs = Link("Docs", "https://docs.example/guide")
blocked = Link("Blocked", "https://evil.example/nope")`;

describe("shared navigation decision", () => {
  it("allows internal and same-origin targets and blocks every other origin", () => {
    const onAction = vi.fn();
    const onError = vi.fn();
    const view = render(
      <KamodOpenUIRenderer content={LINKS} onAction={onAction} onError={onError} />,
    );

    expect(view.getByRole("link", { name: "Settings" }).getAttribute("href")).toBe("/settings");
    expect(view.getByRole("link", { name: "Local" }).getAttribute("href")).toBe(
      "http://localhost:3000/docs",
    );
    expect(view.queryByRole("link", { name: "Docs" })).toBeNull();
    expect(view.queryByRole("link", { name: "Blocked" })).toBeNull();
    expect(view.getByText("Blocked")).toBeTruthy();
    expect(onAction).not.toHaveBeenCalled();
    view.unmount();

    const allowed = { allowExternal: true, allowedOrigins: ["https://docs.example"] };
    const opened = render(
      <KamodOpenUIRenderer content={OPEN_DOCS} navigation={allowed} onAction={onAction} />,
    );
    opened.getByRole("button", { name: "Open docs" }).click();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0]?.[0]).toEqual({
      type: "navigate",
      target: "https://docs.example/guide",
    });
    opened.unmount();

    onAction.mockClear();
    const internal = render(<KamodOpenUIRenderer content={OPEN_SETTINGS} onAction={onAction} />);
    internal.getByRole("button", { name: "Open settings" }).click();
    expect(onAction.mock.calls[0]?.[0]).toEqual({ type: "navigate", target: "/settings" });
    internal.unmount();

    onAction.mockClear();
    const local = render(<KamodOpenUIRenderer content={OPEN_LOCAL} onAction={onAction} />);
    local.getByRole("button", { name: "Open local" }).click();
    expect(onAction.mock.calls[0]?.[0]).toEqual({
      type: "navigate",
      target: "http://localhost:3000/docs",
    });
    local.unmount();

    onAction.mockClear();
    const blocked = render(
      <KamodOpenUIRenderer
        content={OPEN_BLOCKED}
        navigation={allowed}
        onAction={onAction}
        onError={onError}
      />,
    );
    blocked.getByRole("button", { name: "Open blocked" }).click();
    expect(onAction).not.toHaveBeenCalled();
    expect(JSON.stringify(onError.mock.calls)).toContain("Origin not in allowlist");
    expect(JSON.stringify(onError.mock.calls)).not.toContain("Button(");
  });

  it("lets the renderer navigation prop replace the library policy for links and actions", () => {
    const library = createKamodOpenUILibrary({
      navigation: { allowExternal: true, allowedOrigins: ["https://docs.example"] },
    });
    const fromLibrary = render(<KamodOpenUIRenderer content={LINKS} library={library} />);
    expect(fromLibrary.getByRole("link", { name: "Docs" }).getAttribute("href")).toBe(
      "https://docs.example/guide",
    );
    fromLibrary.unmount();

    const replaced = render(
      <KamodOpenUIRenderer
        content={LINKS}
        library={library}
        navigation={{ allowExternal: false }}
      />,
    );
    expect(replaced.queryByRole("link", { name: "Docs" })).toBeNull();
    replaced.unmount();

    const onAction = vi.fn();
    const action = render(
      <KamodOpenUIRenderer
        content={OPEN_DOCS}
        library={library}
        navigation={{ allowExternal: false }}
        onAction={onAction}
      />,
    );
    action.getByRole("button", { name: "Open docs" }).click();
    expect(onAction).not.toHaveBeenCalled();
  });

  it("renders an allowed link from SSR markup", () => {
    const html = renderToString(
      <KamodOpenUIRenderer content={'root = Link("Settings", "/settings")'} />,
    );
    expect(html).toContain('href="/settings"');
    expect(html).not.toContain("javascript:");
  });
});
