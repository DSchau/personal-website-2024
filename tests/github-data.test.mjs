import assert from "node:assert/strict";
import test from "node:test";

import { parsePinnedRepos, toRepository } from "../src/lib/get-repositories.ts";
import { statsFromAuthorDates } from "../src/lib/git-history.ts";

const pinnedCard = (name) =>
  `<a data-hydro-click="{&quot;payload&quot;:{&quot;target&quot;:&quot;PINNED_REPO&quot;}}" data-hydro-click-hmac="abc" id="1" href="/${name}" class="Link">`;

test("pinned repos are read from the profile page in order, without duplicates", () => {
  const html = [
    '<a href="/DSchau/not-pinned">',
    pinnedCard("gatsbyjs/gatsby"),
    pinnedCard("DSchau/dotfiles"),
    pinnedCard("gatsbyjs/gatsby"),
    pinnedCard("DSchau/css-in-js.playground"),
  ].join("\n");

  assert.deepEqual(parsePinnedRepos(html), ["gatsbyjs/gatsby", "DSchau/dotfiles", "DSchau/css-in-js.playground"]);
});

test("a REST repo maps to the shape the project card renders", () => {
  const repo = toRepository({
    id: 1,
    name: "gatsby",
    created_at: "2015-05-21T22:43:05Z",
    description: "React-based framework :rocket:",
    stargazers_count: 55000,
    forks_count: 10000,
    html_url: "https://github.com/gatsbyjs/gatsby",
    homepage: "",
    topics: ["a", "b", "c", "d", "e", "f"],
  });

  assert.equal(repo.createdAt, "2015-05-21T22:43:05Z");
  assert.equal(repo.stargazerCount, 55000);
  assert.equal(repo.forkCount, 10000);
  assert.equal(repo.url, "https://github.com/gatsbyjs/gatsby");
  assert.equal(repo.homepageUrl, null);
  assert.deepEqual(repo.repositoryTopics.nodes.map((n) => n.topic.name), ["a", "b", "c", "d", "e"]);
});

test("git stats count this year's commits by UTC author date", () => {
  const stats = statsFromAuthorDates(
    ["2026-12-16T20:33:34-08:00", "2026-01-01T00:00:00Z", "2025-12-31T23:59:59Z"],
    2026
  );

  assert.equal(stats.commitsThisYear, 2);
  assert.equal(stats.totalCommits, 3);
  assert.equal(stats.updated, "2026-12-17T04:33:34.000Z");
});

test("no history means no stats", () => {
  assert.deepEqual(statsFromAuthorDates([], 2026), { commitsThisYear: 0, totalCommits: 0, updated: undefined });
});
