/* Generated from textarea-note.instance.json by scripts/design-instance.mjs. Do not edit. */
import { Textarea } from "@kamod-ch/ui";
import { useId } from "preact/hooks";

export function TextareaNote() {
  const instanceId = useId();
  const noteId = `${instanceId}-note`;
  const errorId = `${instanceId}-error`;
  return (
    <div class="textarea-note">
      <label for={noteId}>Notes</label>
      <Textarea
        id={noteId}
        size="md"
        defaultValue={"First line\nSecond line"}
        aria-invalid="true"
        aria-describedby={errorId}
      />
      <p id={errorId} role="alert">
        Add a second line.
      </p>
    </div>
  );
}
