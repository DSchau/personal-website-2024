// CI clones (Cloudflare Workers Builds, actions/checkout) are shallow, so
// `git log` would date every post, and the footer's commit stats, to HEAD.
// Runs before `astro build`. The repo is public, so fetching the rest needs no
// credentials. Never fails the build: if history stays shallow,
// src/lib/git-history.ts leaves the commit stats out.
import { execFileSync } from "node:child_process";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

try {
  if (git("rev-parse", "--is-shallow-repository") === "true") {
    console.log("[git] shallow clone; fetching full history");
    execFileSync("git", ["fetch", "--unshallow", "--quiet"], { stdio: "inherit", timeout: 60_000 });
    console.log(`[git] ${git("rev-list", "--count", "HEAD")} commits`);
  }
} catch (error) {
  console.warn("[git] could not fetch full history:", error instanceof Error ? error.message : error);
}
