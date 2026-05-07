import type { FunctionDeclaration } from '@google/generative-ai'
import { fetchGitHub } from '../github'

// ── Gemini function declarations ──────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FUNCTION_DECLARATIONS: FunctionDeclaration[] = ([
  {
    name: 'get_repo_info',
    description:
      'Gets metadata about a GitHub repo: description, language, stars, topics, open issues, license, default branch.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repo owner or organization' },
        repo:  { type: 'string', description: 'Repository name' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'get_file_tree',
    description:
      'Returns the full file and folder tree of a repository. Use this first to understand the project structure.',
    parameters: {
      type: 'object',
      properties: {
        owner:  { type: 'string' },
        repo:   { type: 'string' },
        branch: { type: 'string', description: 'Branch name (optional, defaults to HEAD)' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'read_file',
    description:
      'Reads the content of a specific file. Use for key files: package.json, README, main entry points, core logic.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' },
        repo:  { type: 'string' },
        path:  { type: 'string', description: 'File path relative to repo root' },
      },
      required: ['owner', 'repo', 'path'],
    },
  },
  {
    name: 'get_recent_commits',
    description:
      'Gets the last N commits: message, author, date. Reveals development velocity and areas of active change.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' },
        repo:  { type: 'string' },
        limit: { type: 'number', description: 'Number of commits to fetch, max 20' },
      },
      required: ['owner', 'repo'],
    },
  },
  {
    name: 'get_pull_requests',
    description:
      'Gets open and recently merged pull requests. Shows collaboration patterns and pending work.',
    parameters: {
      type: 'object',
      properties: {
        owner: { type: 'string' },
        repo:  { type: 'string' },
        state: { type: 'string', description: 'PR state: open | closed | all' },
      },
      required: ['owner', 'repo'],
    },
  },
// eslint-disable-next-line @typescript-eslint/no-explicit-any
] as any[]) as FunctionDeclaration[]

// ── Tool execution ────────────────────────────────────────────────────────────

type ToolInput = Record<string, unknown>

export async function executeTool(name: string, input: ToolInput): Promise<string> {
  const { owner, repo } = input as { owner: string; repo: string }

  switch (name) {
    case 'get_repo_info': {
      const data = await fetchGitHub<Record<string, unknown>>(`/repos/${owner}/${repo}`)
      return JSON.stringify({
        description:    data.description,
        language:       data.language,
        stars:          data.stargazers_count,
        forks:          data.forks_count,
        open_issues:    data.open_issues_count,
        topics:         data.topics,
        license:        (data.license as { name?: string } | null)?.name ?? null,
        default_branch: data.default_branch,
        created_at:     data.created_at,
        updated_at:     data.updated_at,
        size_kb:        data.size,
        visibility:     data.visibility,
      }, null, 2)
    }

    case 'get_file_tree': {
      const branch = (input.branch as string | undefined) ?? 'HEAD'
      const data = await fetchGitHub<{ tree: Array<{ path: string; type: string; size?: number }> }>(
        `/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`
      )
      const tree = data.tree
        .filter(f => f.type === 'blob')
        .map(f => `${f.path}${f.size ? ` (${f.size}b)` : ''}`)
        .join('\n')
      return tree.length > 6000 ? tree.slice(0, 6000) + '\n... (truncated)' : tree
    }

    case 'read_file': {
      const data = await fetchGitHub<{ content?: string }>(
        `/repos/${owner}/${repo}/contents/${input.path as string}`
      )
      if (!data.content) return '(empty file)'
      const content = Buffer.from(data.content, 'base64').toString('utf-8')
      return content.length > 8000 ? content.slice(0, 8000) + '\n... (truncated)' : content
    }

    case 'get_recent_commits': {
      const limit = Math.min((input.limit as number | undefined) ?? 10, 20)
      const commits = await fetchGitHub<Array<{
        sha: string
        commit: { message: string; author: { name: string; date: string } }
      }>>(`/repos/${owner}/${repo}/commits?per_page=${limit}`)
      return JSON.stringify(
        commits.map(c => ({
          sha:     c.sha.slice(0, 7),
          message: c.commit.message.split('\n')[0],
          author:  c.commit.author.name,
          date:    c.commit.author.date,
        })),
        null, 2
      )
    }

    case 'get_pull_requests': {
      const state = (input.state as string | undefined) ?? 'open'
      const prs = await fetchGitHub<Array<{
        number: number; title: string; state: string
        user: { login: string }; created_at: string
        labels: Array<{ name: string }>
      }>>(`/repos/${owner}/${repo}/pulls?state=${state}&per_page=10`)
      return JSON.stringify(
        prs.map(p => ({
          number:  p.number,
          title:   p.title,
          state:   p.state,
          author:  p.user.login,
          created: p.created_at,
          labels:  p.labels.map(l => l.name),
        })),
        null, 2
      )
    }

    default:
      return `Unknown tool: ${name}`
  }
}
