import { NextRequest } from 'next/server'
import { parseRepoUrl } from '@/lib/github'
import { runAgent, AgentEvent } from '@/lib/agent'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(req: NextRequest) {
  const { repoUrl } = await req.json() as { repoUrl: string }

  if (!repoUrl) {
    return new Response(JSON.stringify({ error: 'repoUrl is required' }), { status: 400 })
  }

  let owner: string, repo: string
  try {
    ;({ owner, repo } = parseRepoUrl(repoUrl))
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid GitHub URL' }), { status: 400 })
  }

  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AgentEvent) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      }

      try {
        await runAgent(owner, repo, send)
        send({ type: 'done' })
      } catch (err) {
        send({ type: 'error', message: err instanceof Error ? err.message : String(err) })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
