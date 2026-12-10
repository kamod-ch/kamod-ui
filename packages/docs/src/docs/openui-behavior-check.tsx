import { KamodOpenUIRenderer } from "@kamod-ch/openui";
import { SETTINGS_UI_LANG } from "@kamod-ch/openui/examples";
import { useEffect, useState } from "preact/hooks";

const BASE_FORM = `root = Form("contact", [email])
email = Input("email", "Email", "email")`;

const EXTENDED_FORM = `root = Form("contact", [email, note])
email = Input("email", "Email", "email")
note = Text("Added while streaming.", "muted")`;

export function OpenUIBehaviorCheck() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const onAppend = () => setStep((current) => Math.min(current + 1, 2));
    document.addEventListener("openui-append", onAppend);
    return () => document.removeEventListener("openui-append", onAppend);
  }, []);

  const content = step === 0 ? BASE_FORM : EXTENDED_FORM;
  const isStreaming = step === 1;

  return (
    <div>
      <section data-testid="stream-focus">
        <KamodOpenUIRenderer content={content} isStreaming={isStreaming} />
      </section>
      <section data-testid="settings-switch">
        <KamodOpenUIRenderer content={SETTINGS_UI_LANG} />
      </section>
    </div>
  );
}
