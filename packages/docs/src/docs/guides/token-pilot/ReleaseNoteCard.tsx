/* Generated from release-note.instance.json by scripts/design-instance.mjs. Do not edit. */
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
} from "@kamod-ch/ui";
import { useId } from "preact/hooks";

export function ReleaseNoteCard() {
  const instanceId = useId();
  const inputId = `${instanceId}-input`;
  const errorId = `${instanceId}-error`;
  return (
    <Card>
      <CardHeader>
        <Badge>Draft</Badge>
        <CardTitle>Release note</CardTitle>
        <CardDescription>
          Button, field, badge, and card use the preset selected above.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div class="token-pilot-field">
          <label for={inputId}>Title</label>
          <Input
            id={inputId}
            size="md"
            defaultValue="Spring launch"
            aria-invalid="true"
            aria-describedby={errorId}
          />
          <p id={errorId} class="token-pilot-error" role="alert">
            This title is already used.
          </p>
        </div>
      </CardContent>
      <CardFooter>
        <Button type="button">Save</Button>
      </CardFooter>
    </Card>
  );
}
