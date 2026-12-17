/**
 * Live GitHub star count for the Kamod UI repository.
 *
 * Fetched in the browser from the public GitHub API (no token, 60 requests per hour
 * per visitor IP) and cached in localStorage for six hours, so a visitor browsing the
 * docs triggers at most one request. Prerendered HTML never contains a number: the
 * count appears after hydration, and every failure path simply leaves it hidden.
 */
import { useEffect, useState } from "preact/hooks";

export const REPO_URL = "https://github.com/kamod-ch/kamod-ui";
const API_URL = "https://api.github.com/repos/kamod-ch/kamod-ui";
export const STARS_CACHE_KEY = "kamod:github-stars";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type CachedStars = { count: number; fetchedAt: number };

function readCache(now: number): number | null {
  try {
    const raw = localStorage.getItem(STARS_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Partial<CachedStars>;
    if (typeof cached.count !== "number" || typeof cached.fetchedAt !== "number") return null;
    return now - cached.fetchedAt < CACHE_TTL_MS ? cached.count : null;
  } catch {
    return null;
  }
}

function writeCache(count: number, now: number) {
  try {
    localStorage.setItem(STARS_CACHE_KEY, JSON.stringify({ count, fetchedAt: now }));
  } catch {
    // The count still shows for this page view when storage is unavailable.
  }
}

/** One request shared by every component that mounts during the same page view. */
let pending: Promise<number | null> | null = null;

function fetchStars(): Promise<number | null> {
  pending ??= fetch(API_URL, { headers: { Accept: "application/vnd.github+json" } })
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { stargazers_count?: unknown } | null) => {
      const count = data?.stargazers_count;
      if (typeof count !== "number") return null;
      writeCache(count, Date.now());
      return count;
    })
    .catch(() => null)
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Returns the star count, or null while loading and whenever it cannot be read. */
export function useGithubStars(): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof fetch !== "function") return;
    const cached = readCache(Date.now());
    if (cached !== null) {
      setCount(cached);
      return;
    }
    let active = true;
    void fetchStars().then((value) => {
      if (active && value !== null) setCount(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return count;
}

/** 950 → "950", 1234 → "1.2k", 12500 → "13k". */
export function formatStarCount(count: number): string {
  if (count < 1000) return String(count);
  const thousands = count / 1000;
  return `${thousands >= 10 ? thousands.toFixed(0) : thousands.toFixed(1).replace(/\.0$/, "")}k`;
}
