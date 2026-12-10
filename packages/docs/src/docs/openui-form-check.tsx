import { KamodOpenUIRenderer } from "@kamod-ch/openui";
import { useState } from "preact/hooks";

const VALID_FORM = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send")`;

const REQUIRED_FORM = `root = Form("signup", [name, submit])
name = Input("name", "Name", "text", null, null, true)
submit = SubmitButton("Create")`;

const INVALID_EMAIL_FORM = `root = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send")`;

const TWO_FORMS = `root = Stack([alpha, beta], "md")
alpha = Form("alpha", [alphaEmail, alphaSend])
alphaEmail = Input("email", "Alpha email", "email")
alphaSend = SubmitButton("Save alpha")
beta = Form("beta", [betaEmail, betaSend])
betaEmail = Input("email", "Beta email", "email")
betaSend = SubmitButton("Save beta")`;

function FormCase({ id, content }: { id: string; content: string }) {
  const [submits, setSubmits] = useState<string[]>([]);
  return (
    <section data-testid={id}>
      <KamodOpenUIRenderer
        content={content}
        onSubmit={(submission) => {
          setSubmits((current) => [
            ...current,
            JSON.stringify({
              formName: submission.formName,
              formState: submission.formState,
            }),
          ]);
        }}
      />
      <ol data-testid={`${id}-submits`}>
        {submits.map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ol>
    </section>
  );
}

/** Isolated preview for native Enter and constraint validation. Not a public docs page. */
export function OpenUIFormCheck() {
  return (
    <>
      <FormCase id="valid-click" content={VALID_FORM} />
      <FormCase id="valid-enter" content={VALID_FORM} />
      <FormCase id="required-enter" content={REQUIRED_FORM} />
      <FormCase id="invalid-email-enter" content={INVALID_EMAIL_FORM} />
      <FormCase id="two-forms" content={TWO_FORMS} />
    </>
  );
}
