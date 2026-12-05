import type { ThemePresetId } from "@kamod-ch/themes";
import { Button } from "@kamod-ch/ui";
import { useEffect, useState } from "preact/hooks";
import { ReleaseNoteCard } from "./ReleaseNoteCard";
import "./token-pilot.css";

const brands = [
  { id: "kamod", label: "Kamod" },
  { id: "watson", label: "Watson" },
] as const satisfies readonly { id: ThemePresetId; label: string }[];

const schemes = ["light", "dark"] as const;

/** Local Kamod/Watson preview. It does not write the page theme or its storage. */
export function TokenPilotPreview() {
  const [brand, setBrand] = useState<(typeof brands)[number]["id"]>("kamod");
  const [scheme, setScheme] = useState<(typeof schemes)[number]>("light");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  return (
    <div
      class={`token-pilot-scope ${scheme}`}
      data-theme-scope=""
      data-theme={brand}
      data-token-pilot-ready={ready ? "true" : undefined}
      style={{ colorScheme: scheme }}
      aria-label={`${brands.find((entry) => entry.id === brand)?.label} ${scheme} component preview`}
    >
      <div class="token-pilot-toolbar">
        <div class="token-pilot-modes" role="group" aria-label="Brand">
          {brands.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={brand === id}
              onClick={() => setBrand(id)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div class="token-pilot-modes" role="group" aria-label="Color scheme">
          {schemes.map((mode) => (
            <Button
              key={mode}
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={scheme === mode}
              onClick={() => setScheme(mode)}
            >
              {mode === "light" ? "Light" : "Dark"}
            </Button>
          ))}
        </div>
      </div>
      <ReleaseNoteCard />
      <p class="token-pilot-note">Tab to the title field. Its focus ring stays visible.</p>
    </div>
  );
}
