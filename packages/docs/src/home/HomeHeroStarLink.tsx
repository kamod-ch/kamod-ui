import { StarIcon } from "@kamod-ch/icons/lucide";
import { formatStarCount, REPO_URL, useGithubStars } from "../layout/github-stars";

/** Quiet star invitation inside the hero's open-source note line. */
export function HomeHeroStarLink() {
  const stars = useGithubStars();

  return (
    <a class="home-hero-star" href={REPO_URL} target="_blank" rel="noopener noreferrer">
      <StarIcon size={13} aria-hidden="true" />
      Star on GitHub
      {stars !== null && (
        <span class="home-hero-star-count">
          <span class="sr-only">, currently </span>
          {formatStarCount(stars)}
          <span class="sr-only"> stars</span>
        </span>
      )}
    </a>
  );
}
