import { isOnline } from './is-online.ts';

// Pinned repositories for the homepage, without a GitHub token. GraphQL's
// pinnedItems needs auth, so the pinned list is read from the public profile
// page, then each repo's details come from the unauthenticated REST API
// (60 requests/hour per IP; this is one profile fetch plus one call per repo,
// once per build, since the homepage is prerendered).

const USER_AGENT = 'dustinschau.com build (https://github.com/DSchau/personal-website-2024)';
const FETCH_TIMEOUT_MS = 8000;

export interface Repository {
  id: number;
  name: string;
  createdAt: string;
  description: string | null;
  stargazerCount: number;
  forkCount: number;
  url: string;
  homepageUrl: string | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
}

interface getRepositoriesArgs {
  owner?: string;
  limit: number;
}

/** `owner/repo` names of the pinned repositories on a GitHub profile page, in order. */
export function parsePinnedRepos(html: string): string[] {
  const names: string[] = [];
  // each pinned card's title link carries a hydro payload with target PINNED_REPO
  for (const [, name] of html.matchAll(/PINNED_REPO[^>]*?\shref="\/([\w.-]+\/[\w.-]+)"/g)) {
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** Map a REST `GET /repos/{owner}/{repo}` response to the shape the project card renders. */
export function toRepository(repo: any): Repository {
  return {
    id: repo.id,
    name: repo.name,
    createdAt: repo.created_at,
    description: repo.description,
    stargazerCount: repo.stargazers_count ?? 0,
    forkCount: repo.forks_count ?? 0,
    url: repo.html_url,
    homepageUrl: repo.homepage || null,
    repositoryTopics: {
      nodes: (repo.topics ?? []).slice(0, 5).map((name: string) => ({ topic: { name } })),
    },
  };
}

async function get(url: string, accept: string): Promise<Response> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

export async function getRepositories({
  owner = 'dschau',
  limit = 6
}: getRepositoriesArgs, fallbackValue: Repository[] = []): Promise<Repository[]> {
  if (!await isOnline()) {
    return fallbackValue
  }

  try {
    const profile = await get(`https://github.com/${owner}`, 'text/html').then((r) => r.text());
    const names = parsePinnedRepos(profile).slice(0, limit);
    if (names.length === 0) throw new Error('no pinned repositories found on the profile page');

    return await Promise.all(
      names.map((name) =>
        get(`https://api.github.com/repos/${name}`, 'application/vnd.github+json')
          .then((r) => r.json())
          .then(toRepository)
      )
    );
  } catch (e) {
    console.error('GitHub pinned repositories:', e instanceof Error ? e.message : String(e));
    return fallbackValue
  }
}
