import { execFileSync } from "node:child_process";
import { isDateInUtcYear } from "./commit-date.ts";

// Commit stats for the header and footer, read from the local clone at build
// time (every page that shows them is prerendered in Node). The repo is the
// site itself, so no GitHub API or token is involved. `pnpm run build` first
// runs scripts/ensure-full-history.mjs to unshallow CI clones; if history is
// still shallow the counts would be wrong, so they come back empty and the
// header/footer leave them out.

export interface GitStats {
  /** commits authored this UTC year */
  commitsThisYear: number;
  /** lifetime commits reachable from HEAD */
  totalCommits: number;
  /** author date of HEAD (ISO 8601) */
  updated: string | undefined;
}

const EMPTY: GitStats = { commitsThisYear: 0, totalCommits: 0, updated: undefined };

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

/** Counts from a newest-first list of ISO author dates (`git log --format=%aI`). */
export function statsFromAuthorDates(dates: string[], year = new Date().getUTCFullYear()): GitStats {
  return {
    commitsThisYear: dates.filter((date) => isDateInUtcYear(new Date(date), year)).length,
    totalCommits: dates.length,
    updated: dates[0] ? new Date(dates[0]).toISOString() : undefined,
  };
}

function readGitStats(): GitStats {
  try {
    if (git("rev-parse", "--is-shallow-repository") === "true") {
      console.warn("[git-history] shallow clone; leaving commit stats out");
      return EMPTY;
    }
    const dates = git("log", "--format=%aI", "HEAD").split("\n").filter(Boolean);
    return statsFromAuthorDates(dates);
  } catch (error) {
    console.warn("[git-history] git unavailable; leaving commit stats out:", error instanceof Error ? error.message : error);
    return EMPTY;
  }
}

let cached: GitStats | undefined;

/** Read once per build (Layout renders on every page); fresh each call in dev. */
export function getGitStats(): GitStats {
  if (!import.meta.env.PROD) return readGitStats();
  return (cached ??= readGitStats());
}
