/**
 * Static OpenUI Lang fixtures for demos and tests.
 * Positional args follow Zod key order in component definitions.
 *
 * STATUS_CARD_LANG, CONTACT_FORM_LANG, SETTINGS_UI_LANG, and SIMPLE_CARD_LANG are
 * handwritten compatibility examples. They are not generated from the schema, so a
 * swapped positional argument changes their rendered text, variant, or action.
 */

export const STATUS_CARD_LANG = `root = Stack([card], "md")
card = Card([badge, heading, text, progress, actions], "Deployment", "Production rollout")
badge = Badge("Healthy", "success")
heading = Heading("All systems go", "3")
text = Text("Latency is within budget and error rate is low.", "muted")
progress = Progress(82)
actions = Inline([refreshBtn], "sm")
refreshBtn = Button("Refresh", "outline", "sm", false, { type: "event", name: "refresh" })`;

export const CONTACT_FORM_LANG = `root = Form("contact", [nameField, emailField, messageField, consentField, submit])
nameField = Input("name", "Name", "text", "Jane Doe")
emailField = Input("email", "Email", "email", "jane@example.com")
messageField = Textarea("message", "Message", "How can we help?")
consentField = Checkbox("consent", "I agree to be contacted")
submit = SubmitButton("Send message")`;

export const SETTINGS_UI_LANG = `root = Tabs([
  { id: "general", label: "General", content: [alert, darkSwitch, saveBtn] },
  { id: "notifications", label: "Notifications", content: [emailSwitch, note] }
], "general")
alert = Alert("Workspace settings", "Changes apply to all members.", "info")
darkSwitch = Switch("darkMode", "Dark mode")
saveBtn = Button("Save", "default", "md", false, { type: "event", name: "save_settings" })
emailSwitch = Switch("emailAlerts", "Email alerts")
note = Text("You can change these preferences anytime.", "muted")`;

export const SIMPLE_CARD_LANG = `root = Card([heading, text], "Hello", "A simple card")
heading = Heading("Welcome", "2")
text = Text("Generated with @kamod-ch/openui.")`;

/** Stack root with a heading, a grid of cards, tabs, and a following form. */
export const OVERVIEW_LANG = `root = Stack([title, board, panels, form], "lg")
title = Heading("Overview", "2")
board = Grid([alpha, beta], 2, "md")
alpha = Card([alphaText, openBtn], "Alpha")
alphaText = Text("First card")
openBtn = Button("Open", "outline", "sm", false, { type: "event", name: "open_alpha" })
beta = Card([betaText], "Beta")
betaText = Text("Second card")
panels = Tabs([
  { id: "one", label: "One", content: [one] },
  { id: "two", label: "Two", content: [two] }
], "one")
one = Text("First panel")
two = Text("Second panel")
form = Form("contact", [email, submit])
email = Input("email", "Email", "email")
submit = SubmitButton("Send")`;

/** Fixtures a prompt may quote. Each one is valid only for its own root and components. */
export const PROMPT_EXAMPLES = [
  {
    lang: STATUS_CARD_LANG,
    root: "Stack",
    components: ["Stack", "Card", "Badge", "Heading", "Text", "Progress", "Inline", "Button"],
  },
  {
    lang: CONTACT_FORM_LANG,
    root: "Form",
    components: ["Form", "Input", "Textarea", "Checkbox", "SubmitButton"],
  },
  {
    lang: SETTINGS_UI_LANG,
    root: "Tabs",
    components: ["Tabs", "Alert", "Switch", "Button", "Text"],
  },
  {
    lang: SIMPLE_CARD_LANG,
    root: "Card",
    components: ["Card", "Heading", "Text"],
  },
] as const;
