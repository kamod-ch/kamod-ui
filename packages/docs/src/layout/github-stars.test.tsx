/** @vitest-environment jsdom */
import { act, cleanup, render, screen } from "@testing-library/preact";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GithubRepoLink } from "./GithubRepoLink";
import { formatStarCount, STARS_CACHE_KEY } from "./github-stars";

beforeEach(() => localStorage.clear());
afterEach(() => {
  act(() => cleanup());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const stubFetch = (body: unknown, ok = true) => {
  const fetchMock = vi.fn().mockResolvedValue({ ok, json: () => Promise.resolve(body) });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

it("formats counts compactly", () => {
  expect(formatStarCount(16)).toBe("16");
  expect(formatStarCount(1000)).toBe("1k");
  expect(formatStarCount(1234)).toBe("1.2k");
  expect(formatStarCount(12_500)).toBe("13k");
});

it("shows the live count and caches it", async () => {
  stubFetch({ stargazers_count: 42 });
  render(<GithubRepoLink showStars />);
  expect(await screen.findByText("42")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /42 stars/ })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(STARS_CACHE_KEY) ?? "{}").count).toBe(42);
});

it("uses a fresh cache without requesting the API", async () => {
  localStorage.setItem(STARS_CACHE_KEY, JSON.stringify({ count: 7, fetchedAt: Date.now() }));
  const fetchMock = stubFetch({ stargazers_count: 99 });
  render(<GithubRepoLink showStars />);
  expect(await screen.findByText("7")).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("keeps the plain Star label when the API fails", async () => {
  const fetchMock = stubFetch({ message: "rate limited" }, false);
  render(<GithubRepoLink showStars />);
  await act(async () => {
    await Promise.resolve();
  });
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(screen.getByRole("link", { name: "Star Kamod UI on GitHub" })).toBeInTheDocument();
});

it("does not request the API for the icon-only link", () => {
  const fetchMock = stubFetch({ stargazers_count: 1 });
  render(<GithubRepoLink />);
  expect(screen.getByRole("link", { name: "Kamod UI Repository on GitHub" })).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});
