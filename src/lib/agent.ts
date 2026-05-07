import Anthropic from '@anthropic-ai/sdk'
import { TOOLS, executeTool } from './tools'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export type AgentEvent =
  | { type: 'tool_call';   tool: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool: string; preview: string }
  | { type: 'text';        content: string }
  | { type: 'error';       message: string }
  | { type: 'done' }

const SYSTEM_PROMPT = `You are an expert software architect and code reviewer.
Analyze the given GitHub repository thoroughly and produce a professional technical assessment.

Your report must cover:
1. **Architecture & Stack** — what the project is, its structure, key technologies
2. **Code Quality** — patterns used, consistency, readability
3. **Strengths** — what is done well
4. **Issues & Risks** — bugs, security concerns, technical debt, missing tests
5. **Recommendations** — specific, actionable improvements with file references

Use the available tools to explore the repository before writing. Suggested order:
1. get_repo_info → understand the project
2. get_file_tree → map the structure
3. read_file on key files (package.json, README, main entry points, core logic)
4. get_recent_commits → understand activity
5. get_pull_requests → see pending work (optional)

Be specific. Reference actual file names. Keep the tone professional but direct.`

export async function runAgent(
  owner: string,
  repo: string,
  onEvent: (event: AgentEvent) => void
): Promise<void> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `Analyze this GitHub repository: https://github.com/${owner}/${repo}`,
    },
  ]

  const MAX_TURNS = 12

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await anthropic.messages.create({
      model:      'claude-sonnet-4-6',
      max_tokens: 4096,
      system:     SYSTEM_PROMPT,
      tools:      TOOLS,
      messages,
    })

    // Emit text blocks
    for (const block of response.content) {
      if (block.type === 'text' && block.text.trim()) {
        onEvent({ type: 'text', content: block.text })
      }
    }

    if (response.stop_reason !== 'tool_use') break

    // Execute tool calls
    const toolResults: Anthropic.ToolResultBlockParam[] = []

    for (const block of response.content) {
      if (block.type !== 'tool_use') continue

      const input = block.input as Record<string, unknown>
      onEvent({ type: 'tool_call', tool: block.name, input })

      try {
        const result = await executeTool(block.name, input)
        const preview = result.length > 300 ? result.slice(0, 300) + '…' : result
        onEvent({ type: 'tool_result', tool: block.name, preview })
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result })
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        onEvent({ type: 'tool_result', tool: block.name, preview: `Error: ${message}` })
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: `Error: ${message}`, is_error: true })
      }
    }

    messages.push({ role: 'assistant', content: response.content })
    messages.push({ role: 'user',      content: toolResults })
  }
}
