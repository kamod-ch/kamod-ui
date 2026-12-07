import { About01 } from "./about-01";
import workspaceUrl from "./assets/team-workspace.svg?url";

/** Fictional studio copy for the docs and registry preview. */
export function About01Preview() {
  return (
    <About01
      heading="Work that stays close to the people doing it"
      intro="Fieldnote is a small product studio. We write, design, and ship in the same room, and we keep the story of the company as plain as the work."
      image={{
        src: workspaceUrl,
        alt: "Illustration of three teammates at a long table, each with a laptop, and a shared notebook in the middle.",
        width: 1600,
        height: 900,
      }}
      stories={[
        {
          id: "started",
          heading: "How the studio began",
          body: "Two designers and an engineer started Fieldnote after a year of borrowed conference rooms. The first client was a neighborhood archive that needed a catalog people could actually browse. We still keep that brief on the wall.",
        },
        {
          id: "practice",
          heading: "How the week actually runs",
          body: "Mondays are for the work in front of us, not a status tour. We pair on the hard parts, write decisions down the same day, and leave Friday afternoon for the things that did not fit the plan.",
        },
      ]}
    />
  );
}
