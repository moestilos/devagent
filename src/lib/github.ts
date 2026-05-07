const BASE = 'https://api.github.com'

const headers = (): HeadersInit => ({
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(process.env.GITHUB_TOKEN
    ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {}),
})

export function parseRepoUrl(url: string): { owner: string; repo: string } {
  const clean = url.replace(/\.git$/, '').replace(/\/$/, '')
  const match = clean.match(/github\.com[/:]([^/]+)\/([^/]+)/)
  if (!match) throw new Error(`Invalid GitHub URL: ${url}`)
  return { owner: match[1], repo: match[2] }
}

export async function fetchGitHub<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: headers() })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`GitHub API ${res.status}: ${(err as { message?: string }).message ?? path}`)
  }
  return res.json() as Promise<T>
}
