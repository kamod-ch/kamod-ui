import { fireEvent, render, waitFor } from "@testing-library/preact";
import { describe, expect, it } from "vitest";
import { SETTINGS_UI_LANG } from "../examples/fixtures";
import { KamodOpenUIRenderer } from "../renderer/KamodOpenUIRenderer";

describe("OpenUI Switch label", () => {
  it("names the settings switch and toggles it from the label", async () => {
    const view = render(<KamodOpenUIRenderer content={SETTINGS_UI_LANG} />);
    const control = await waitFor(() => view.getByRole("switch", { name: "Dark mode" }));

    expect(control).toHaveAttribute("aria-checked", "false");
    fireEvent.click(view.getByText("Dark mode"));
    expect(control).toHaveAttribute("aria-checked", "true");
  });
});
