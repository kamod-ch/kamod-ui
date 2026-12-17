import { StarIcon } from "@kamod-ch/icons/lucide";
import { Button } from "@kamod-ch/ui/button";
import { formatStarCount, REPO_URL, useGithubStars } from "../../layout/github-stars";

/**
 * Closing invitation for guides: placed where the reader has just finished
 * something that works, the moment a star is most likely to feel deserved.
 */
export function GithubStarInvite() {
  const stars = useGithubStars();

  return (
    <aside class="github-star-invite" aria-labelledby="github-star-invite-title">
      <span class="github-star-invite-icon" aria-hidden="true">
        <StarIcon size={20} />
      </span>
      <div class="github-star-invite-copy">
        <p id="github-star-invite-title" class="github-star-invite-title">
          Kamod UI Working for You?
        </p>
        <p class="github-star-invite-text">
          A star on GitHub costs one click and helps other Preact developers find the library. It
          also tells us which direction to keep building in.
        </p>
      </div>
      <Button
        class="github-star-invite-action"
        variant="outline"
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        <StarIcon size={16} aria-hidden="true" />
        Star on GitHub
        {stars !== null && (
          <span class="github-star-invite-count">
            <span class="sr-only">, currently </span>
            {formatStarCount(stars)}
            <span class="sr-only"> stars</span>
          </span>
        )}
      </Button>
    </aside>
  );
}
